-- Application integration test using two roles. All seats, work and evaluations roll back.
-- Run once per language using test.norway_locale ('pl', 'nb', 'en'), as for the SJA path.
-- With test.norway_paid = '1' also verify the theory record and refund using synthetic orders.
begin;
do $test$
<<pilot_test>>
declare
 lang text:=coalesce(nullif(current_setting('test.norway_locale',true),''),'pl');
 other_lang text;
 student uuid; owner_id uuid; title text; state jsonb; result jsonb; review jsonb; q jsonb; ans jsonb; marks jsonb;
 caseargs jsonb; stage_lesson int; passed_courses int:=0; attempts int:=0; expected int; is_choice boolean; wrong_answers jsonb; item_index int;
begin
 if lang not in ('pl','nb','en') then raise exception 'Unsupported QA locale'; end if;
 other_lang:=case when lang='nb' then 'en' else 'nb' end;
 select id into strict student from auth.users where split_part(email,'@',1)='qa-preflight-1795788651405-b'
  and split_part(email,'@',2) in ('example.test','example.invalid') and deleted_at is null;
 select user_id into strict owner_id from public.ta_admins where role='owner';
 if exists(select 1 from public.ta_admins where user_id=student)
 or exists(select 1 from ta_norway_private.sale_orders where user_id=student)
 or exists(select 1 from ta_norway_private.study_work where user_id=student) then raise exception 'QA fixture already has progress; use an isolated project.'; end if;
 insert into ta_norway_private.study_seats(user_id,course_slug)
  select student,slug from ta_norway_private.course_drafts where slug<>'no-sja-risikovurdering' and status='draft' on conflict do nothing;
 for title in select course_slug from ta_norway_private.study_seats where user_id=student and active loop
  perform set_config('request.jwt.claim.sub',student::text,true);
 begin
  perform public.ta_no_pilot_record(title,lang); raise exception 'An unfinished course produced a result record';
 exception when insufficient_privilege then null; end;

 if current_setting('test.norway_paid',true)='1' then
  insert into ta_norway_private.sale_orders(user_id,course_slug,locale,amount_ore,title,sale_mode,terms_version,state,paid_at,access_until)
  select student,d.slug,lang,d.planned_price_ore,d.programme->'title'->>lang,'released','rollback-test','paid',now()-interval '1 minute',now()+interval '1 year'
  from ta_norway_private.course_drafts d where d.slug=title;
 end if;
  for stage_lesson in 1..38 loop
   state:=public.ta_no_study('read',title,lang);
   if (state->>'position')::int<>stage_lesson or state->'material' is null then raise exception 'position mismatch'; end if;
   if state->>'kind'='lesson' and state->>'question' is null then raise exception 'missing lesson question'; end if;
   caseargs:='{}';
   if state->'caseForm'->'fields' is not null then
    begin
     perform public.ta_no_study('submit',title,lang,null,jsonb_build_object('revision',state->'revision','answer','An incomplete capstone must be rejected.'));
     raise exception 'missing capstone was accepted';
    exception when others then if sqlerrm<>'incomplete_case' then raise; end if; end;
    caseargs:=jsonb_build_object('decision','hold','sections',(select jsonb_agg('Test response for capstone section '||n) from generate_series(1,6) n),
    'risks',(select jsonb_agg('Distinct synthetic hazard response '||n) from generate_series(1,6) n));
   end if;
   if state->'caseForm'->'fields' is not null then
    result:=public.ta_no_study('submit',title,lang,null,jsonb_build_object('revision',state->'revision','answer','Written justification to accompany the independently assessed case.')||caseargs);
   if result->>'status' is distinct from 'pending' then raise exception 'case submission'; end if;
   perform set_config('request.jwt.claim.sub',owner_id::text,true);
   review:=public.ta_no_study('review',title,lang,student);
   if coalesce(jsonb_array_length(review->'stageWork'),0)<2 then raise exception 'stage portfolio missing'; end if;
   marks:=(select jsonb_object_agg(v->>'id',2) from jsonb_array_elements(review->'capstone'->'criteria') v);
   result:=public.ta_no_study('decide',title,lang,student,jsonb_build_object('revision',review->'revision','caseMarks',marks,'decision','accepted','feedback','Simulated reviewer decision for rollback integration test only.'));
   if result->>'status' is distinct from 'accepted' then raise exception 'review failed'; end if;
   perform set_config('request.jwt.claim.sub',student::text,true);
    state:=public.ta_no_study('read',title,lang);
    if state->>'kind'<>'checkpoint' or state->>'status'<>'open' or state->'caseForm'->'fields' is not null then raise exception 'Stage eight exam unavailable after case approval';end if;
    caseargs:='{}';
   end if;
   if state->>'kind'='checkpoint' then
    if coalesce(jsonb_array_length(state->'stageQuestions'),0)<3 then raise exception 'Missing stage questions';end if;
    result:=public.ta_no_study('submit',title,lang,null,jsonb_build_object('revision',state->'revision','answer','Written stage work without scenario choices.')||caseargs);
    if result#>>'{stageResult,passed}' is distinct from 'false' then raise exception 'Stage advanced with unanswered questions';end if;
    caseargs:=caseargs||jsonb_build_object('stageAnswers',(select jsonb_object_agg(l.lesson_no::text||'.'||item.i::text,md5(item.v->>'yes')) from ta_norway_private.lesson_drafts l
     cross join lateral jsonb_array_elements(coalesce(l.material->'studyChecks','[]')) with ordinality item(v,i)
     where l.course_slug=title and l.locale=lang and exists(select 1 from jsonb_array_elements(state->'stageQuestions') shown where shown->>'id'=l.lesson_no::text||'.'||item.i::text)));
   end if;
   result:=public.ta_no_study('submit',title,lang,null,jsonb_build_object('revision',state->'revision',
      'answer','Synthetic per-item answer for a rollback application integration test.',
      'exercise','Synthetic exercise text for an isolated state transition.',
      'homework','A distinct written homework response for the transaction test.')||caseargs);
   if state->>'kind'='lesson' then
    if result->>'status' is distinct from 'submitted' then raise exception 'lesson submission'; end if;
    if result->>'selfCheckFeedback' is distinct from (select l.material#>>'{assessment,feedback}' from ta_norway_private.lesson_drafts l where l.course_slug=title and l.locale=lang and l.lesson_no=(state->>'number')::int)
     or coalesce(length(result->>'selfCheckFeedback'),0)=0 then raise exception 'Missing post-submission feedback'; end if;
    continue;
   end if;
   if result->>'status' is distinct from 'passed' or result#>>'{stageResult,passed}' is distinct from 'true' then raise exception 'Passed stage did not advance'; end if;
  end loop;
  state:=public.ta_no_study('exam_start',title,lang);
  if jsonb_array_length(state->'questions') is distinct from 16
     or (select count(distinct item->>'id') from jsonb_array_elements(state->'questions') item)<>16
     then raise exception 'Invalid draw'; end if;
  result:=public.ta_no_study('read',title,other_lang);
  if state->>'id' is null or state->>'id' is distinct from result->>'id'
     or (select jsonb_agg(item->'id' order by ord) from jsonb_array_elements(state->'questions') with ordinality x(item,ord))
        is distinct from (select jsonb_agg(item->'id' order by ord) from jsonb_array_elements(result->'questions') with ordinality x(item,ord))
     then raise exception 'Translation changed attempt or draw'; end if;
  if state::text ~ 'correctOptionId|technicalReference|rubric' or state ? 'review' then raise exception 'Premature exam answers';end if;
  begin
   perform public.ta_no_study('exam_submit',title,lang,null,jsonb_build_object('revision',state->'revision','id',state->'id','answers','{}'::jsonb));
   raise exception 'Incomplete final accepted';
  exception when others then if sqlerrm<>'incomplete_exam' then raise;end if;end;
  ans:='{}';wrong_answers:='{}';item_index:=0;
  for q in select value from jsonb_array_elements(state->'questions') loop
   item_index:=item_index+1;
   if coalesce(q->>'question','')='' or jsonb_typeof(q->'options')<>'array' then raise exception 'Final must have choices';end if;
   select jsonb_set(ans,array[q->>'id'],v->'localized'->lang->'correctOptionId') into ans from ta_norway_private.course_drafts c
    cross join lateral jsonb_array_elements(c.programme->'protectedAssessmentDraft'->'questions') v where c.slug=title and v->>'id'=q->>'id';
   wrong_answers:=jsonb_set(wrong_answers,array[q->>'id'],case when item_index<=4 then
    (select o->'id' from jsonb_array_elements(q->'options') o where o->>'id'<>ans->>(q->>'id') limit 1) else ans->(q->>'id') end);
  end loop;
  result:=public.ta_no_study('exam_submit',title,lang,null,jsonb_build_object('revision',state->'revision','id',state->'id','answers',wrong_answers));
  if result->>'status' is distinct from 'failed' or (result->>'score')::int is distinct from 12 then raise exception 'Final 12/16 threshold';end if;
  review:=public.ta_no_study('read',title,lang);
  if jsonb_array_length(review->'review')<>16 or (select count(*) from jsonb_array_elements(review->'review') r where (r->>'passed')::boolean)<>12 then raise exception 'Closed final feedback';end if;
  begin
   perform public.ta_no_pilot_record(title,lang);raise exception 'Failed exam issued a record';
  exception when insufficient_privilege then null;end;
  state:=public.ta_no_study('exam_start',title,lang);ans:='{}';item_index:=0;
  for q in select value from jsonb_array_elements(state->'questions') loop
   item_index:=item_index+1;
   select jsonb_set(ans,array[q->>'id'],v->'localized'->lang->'correctOptionId') into ans from ta_norway_private.course_drafts c
    cross join lateral jsonb_array_elements(c.programme->'protectedAssessmentDraft'->'questions') v where c.slug=title and v->>'id'=q->>'id';
   if item_index<=3 then ans:=jsonb_set(ans,array[q->>'id'],(select o->'id' from jsonb_array_elements(q->'options') o where o->>'id'<>ans->>(q->>'id') limit 1));end if;
  end loop;
  result:=public.ta_no_study('exam_submit',title,lang,null,jsonb_build_object('revision',state->'revision','id',state->'id','answers',ans));
  if (result->>'score')::int is distinct from 13 then raise exception 'Final 13/16 score';end if;
  if result->>'status' is distinct from 'passed' or result->>'certificateEligible' is distinct from 'false' then raise exception 'wrong final result: %',result; end if;
 perform set_config('request.jwt.claim.sub',student::text,true);
 state:=public.ta_no_pilot_record(title,lang);
 if state->>'type' is distinct from 'pilot_result' or (state->>'lessons')::int<>30 or (state->>'checkpoints')::int<>8 or (state->>'questions')::int<>16 then raise exception 'Missing or invalid pilot record'; end if;

 state:=public.ta_no_study_result(title,lang);
 if state->>'type' is distinct from (case when current_setting('test.norway_paid',true)='1' then 'theory_completion' else 'pilot_result' end)
  or (state->>'questions')::integer<>16 then raise exception 'Incorrect study result';end if;
 if current_setting('test.norway_paid',true)='1' then
  update ta_norway_private.sale_orders set state='refunded' where user_id=student and course_slug=pilot_test.title;
  if public.ta_no_study_result(title,lang)->>'type'='theory_completion' then raise exception 'Refunded purchase returned a paid document';end if;
 end if;
   attempts:=attempts+16; passed_courses:=passed_courses+1;
 end loop;
 if passed_courses<>7 or attempts<>112 then raise exception 'pilot coverage'; end if;
end;
$test$;
rollback;
select '7 simulated pilot completions: 210 lessons, 56 checkpoints, 112 final responses. No achievements persisted.' result;
