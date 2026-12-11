-- Complete the SJA participant workflow with isolated test data. Every change rolls back.
begin;
do $test$
declare
 learner uuid; reviewer uuid; position int; stage int; number int; kind text;
 state jsonb; task jsonb; reply jsonb; send jsonb; review jsonb; target jsonb;
 material jsonb; answers jsonb; grades jsonb; wrong_answers jsonb; item_index int;
 ends int[]:=array[3,5,8,11,15,20,25,30];
begin
 select id into strict learner from auth.users where split_part(email,'@',1)='qa-preflight-1795788651405-b'
 and split_part(email,'@',2) in ('example.test','example.invalid') and deleted_at is null;
 select a.user_id into strict reviewer from public.ta_admins a join ta_norway_private.sja_pilot_reviewers r using(user_id) where a.role='owner' and r.active;
 if learner=reviewer or exists(select 1 from ta_norway_private.sja_pilot_progress where user_id=learner) then raise exception 'Use an unused QA account'; end if;
 insert into ta_norway_private.sja_pilot_learners(user_id) values(learner) on conflict do nothing;
 perform set_config('request.jwt.claim.sub',learner::text,true);
 begin
  perform public.ta_no_pilot_record('no-sja-risikovurdering','pl'); raise exception 'An unfinished course produced a result record';
 exception when insufficient_privilege then null; end;

 if current_setting('test.norway_paid',true)='1' then
  insert into ta_norway_private.sale_orders(user_id,course_slug,locale,amount_ore,title,sale_mode,terms_version,state,paid_at,access_until)
  select learner,d.slug,'nb',d.planned_price_ore,d.programme->'title'->>'nb','released','rollback-test','paid',now()-interval '1 minute',now()+interval '1 year'
  from ta_norway_private.course_drafts d where d.slug='no-sja-risikovurdering';
 end if;
 for position in 1..38 loop
  state:=public.ta_sja_pilot_v1(learner,'state','pl','{}');
  stage:=(state->>'passedStage')::int+1;
  number:=(state->>'nextLesson')::int;
  if number>ends[stage] then
   kind:='checkpoint';number:=stage;
   task:=public.ta_sja_pilot_v1(learner,'checkpoint','pl',jsonb_build_object('stage',stage));
   if task->>'task' is null then raise exception 'Missing stage task';end if;
   send:=jsonb_build_object('stage',stage,'answer','Synthetic stage-specific review evidence for the isolated application test.');
  else
   task:=public.ta_sja_pilot_v1(learner,'lesson','pl',jsonb_build_object('lesson',number));
   select l.material into strict material from ta_norway_private.lesson_drafts l where l.course_slug='no-sja-risikovurdering' and l.lesson_no=number and l.locale='pl';
   if task->'lesson'->>'title' is null then raise exception 'Missing visible lesson';end if;
   if number=30 then
    kind:='capstone';
    send:=jsonb_build_object('scenario',task->'lesson'->'assignedScenario'->'id','decision','hold','general',
     (select jsonb_object_agg(k,'Synthetic response in the field '||k) from unnest(array['scope','participants','uncertainty','stop','emergency']) k),
     'rows',(select jsonb_agg((select jsonb_object_agg(k,'Synthetic entry '||i||' '||k) from unnest(array['step','hazard','people','before','control','owner','verify','after']) k)) from generate_series(1,5) i));
   else
    kind:='lesson';
    send:=jsonb_build_object('lesson',number,'exercise','A synthetic written exercise for this isolated lesson.','homework','A separate synthetic assignment for this rollback test.','answer',case when jsonb_typeof(material->'assessment'->'options')='array' then material->'assessment'->'correctOption' else to_jsonb('Synthetic written self-check response for this case.'::text) end);
   end if;
  end if;
  if kind='lesson' and jsonb_typeof(material#>'{assessment,options}')='array' then
   reply:=public.ta_sja_pilot_v1(learner,'submit_lesson','pl',jsonb_set(send,'{answer}',to_jsonb(mod((material#>>'{assessment,correctOption}')::int+1,jsonb_array_length(material#>'{assessment,options}')))));
   if reply->>'error' is distinct from 'self_check_incorrect' then raise exception 'Wrong option accepted';end if;
  end if;
  if kind='checkpoint' then
   if coalesce(jsonb_array_length(task->'stageQuestions'),0)<3 then raise exception 'Missing SJA stage questions';end if;
   reply:=public.ta_sja_pilot_v1(learner,'submit_checkpoint','pl',send);
   if reply#>>'{stageResult,passed}' is distinct from 'false' then raise exception 'SJA stage advanced without answers';end if;
   send:=send||jsonb_build_object('stageAnswers',(select jsonb_object_agg(l.lesson_no::text||'.'||item.i::text,md5(item.v->>'yes')) from ta_norway_private.lesson_drafts l
     cross join lateral jsonb_array_elements(coalesce(l.material->'studyChecks','[]')) with ordinality item(v,i)
     where l.course_slug='no-sja-risikovurdering' and l.locale='pl' and exists(select 1 from jsonb_array_elements(task->'stageQuestions') shown where shown->>'id'=l.lesson_no::text||'.'||item.i::text)));
  end if;
  reply:=public.ta_sja_pilot_v1(learner,'submit_'||kind,'pl',send);
  if kind in('lesson','capstone') and (reply->>'selfCheckFeedback' is distinct from material#>>'{assessment,feedback}' or coalesce(length(reply->>'selfCheckFeedback'),0)=0) then raise exception 'Missing post-submission feedback';end if;
  if kind='lesson' then
   if reply->>'status' is distinct from 'submitted' or (reply->>'nextLesson')::int is distinct from number+1 then raise exception 'Ordinary lesson did not advance %',number; end if;
   continue;
  end if;
  if kind='checkpoint' then
   if reply->>'status' is distinct from 'passed' or reply#>>'{stageResult,passed}' is distinct from 'true' then raise exception 'Passed SJA stage did not advance';end if;
   continue;
  end if;
  if reply->>'status' is distinct from 'pending' then raise exception 'Submission % % failed: %',kind,number,reply;end if;
  target:=jsonb_build_object('kind',kind,'number',number,'user_id',learner);
  review:=public.ta_sja_pilot_v1(reviewer,'review_read','pl',target);
  if review->'submission'->>'status' is distinct from 'pending' then raise exception 'No independent review';end if;
  grades:=(select jsonb_object_agg(v->>'id',2) from jsonb_array_elements(review->'reviewMaterial'->'criteria') v);
  reply:=public.ta_sja_pilot_v1(reviewer,'review_decide','pl',target||jsonb_build_object('submissionId',review->'submission'->'submissionId','levels',grades,'decision','accepted','feedback','Synthetic reviewer evaluation for rollback integration only.'));
  if reply->>'status' is distinct from 'accepted' then raise exception 'Test decision failed %',reply;end if;
 end loop;
 task:=public.ta_sja_pilot_v1(learner,'exam_start','en','{}');
 if jsonb_array_length(task->'questions') is distinct from 16 then raise exception 'Incomplete exam';end if;
 if task::text ~ 'correctOptionId|technicalReference|rubric' or task ? 'review' then raise exception 'Premature SJA final answers';end if;
 select jsonb_object_agg(q->>'id',q->'localized'->'nb'->'correctOptionId') into answers from ta_norway_private.sja_pilot_progress p cross join lateral jsonb_array_elements(p.exam->'items') q where p.user_id=learner;
 wrong_answers:=answers;item_index:=0;
 for material in select value from jsonb_array_elements(task->'questions') loop
  item_index:=item_index+1;
  if item_index<=4 then wrong_answers:=jsonb_set(wrong_answers,array[material->>'id'],(select o->'id' from jsonb_array_elements(material->'options') o where o->>'id'<>answers->>(material->>'id') limit 1));end if;
 end loop;
 reply:=public.ta_sja_pilot_v1(learner,'exam_submit','en',jsonb_build_object('attempt',task->'attempt','answers',wrong_answers));
 if reply->>'status'<>'failed' or (reply->>'score')::int<>12 then raise exception 'SJA 12/16 threshold';end if;
 state:=public.ta_sja_pilot_v1(learner,'exam_read','pl','{}');
 if jsonb_array_length(state->'review')<>16 or (select count(*) from jsonb_array_elements(state->'review') r where (r->>'passed')::boolean)<>12 then raise exception 'SJA final feedback';end if;
 task:=public.ta_sja_pilot_v1(learner,'exam_start','en','{}');
 select jsonb_object_agg(q->>'id',q->'localized'->'nb'->'correctOptionId') into answers from ta_norway_private.sja_pilot_progress p cross join lateral jsonb_array_elements(p.exam->'items') q where p.user_id=learner;
 item_index:=0;
 for material in select value from jsonb_array_elements(task->'questions') loop
  item_index:=item_index+1;
  if item_index<=3 then answers:=jsonb_set(answers,array[material->>'id'],(select o->'id' from jsonb_array_elements(material->'options') o where o->>'id'<>answers->>(material->>'id') limit 1));end if;
 end loop;
 reply:=public.ta_sja_pilot_v1(learner,'exam_submit','en',jsonb_build_object('attempt',task->'attempt','answers',answers));
 if reply->>'status' is distinct from 'passed' or (reply->>'score')::int<>13 or reply->>'certificateEligible' is distinct from 'false' then raise exception 'Final result %',reply;end if;
 perform set_config('request.jwt.claim.sub',learner::text,true);
 state:=public.ta_no_pilot_record('no-sja-risikovurdering','pl');
 if state->>'type' is distinct from 'pilot_result' or (state->>'lessons')::int<>30 or (state->>'checkpoints')::int<>8 or (state->>'questions')::int<>16 then raise exception 'Missing or invalid pilot record'; end if;

 state:=public.ta_no_study_result('no-sja-risikovurdering','en');
 if state->>'type' is distinct from (case when current_setting('test.norway_paid',true)='1' then 'theory_completion' else 'pilot_result' end)
  or (state->>'questions')::integer<>16 then raise exception 'Incorrect study result';end if;
 if current_setting('test.norway_paid',true)='1' then
  update ta_norway_private.sale_orders set state='refunded' where user_id=learner and course_slug='no-sja-risikovurdering';
  if public.ta_no_study_result('no-sja-risikovurdering','nb')->>'type'='theory_completion' then raise exception 'Refunded purchase returned a paid document';end if;
 end if;
 end $test$;
rollback;
select 'SJA simulated completion: 30 lessons including a capstone, 8 automatically scored stage exams and 16 final answers. All test grades rolled back.' as result;
