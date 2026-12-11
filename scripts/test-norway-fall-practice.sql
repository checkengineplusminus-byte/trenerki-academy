-- Application integration test using two roles. All seats, work and evaluations roll back.
begin;
do $test$
declare
 student uuid; owner_id uuid; title text; state jsonb; result jsonb; review jsonb; q jsonb; ans jsonb; marks jsonb;
 form_id jsonb; obj jsonb; args jsonb; sample text := encode(convert_to('%PDF-1.4 QA fixture only','UTF8'),'base64'); caseargs jsonb; stage_lesson int; passed_courses int:=0; attempts int:=0; expected int; is_choice boolean;
begin
 select id into strict student from auth.users where split_part(email,'@',1)='qa-preflight-1795788651405-b'
  and split_part(email,'@',2) in ('example.test','example.invalid') and deleted_at is null;
 select user_id into strict owner_id from public.ta_admins where role='owner';
 if exists(select 1 from ta_norway_private.study_work where user_id=student) then raise exception 'QA fixture already has progress; use an isolated project.'; end if;
 insert into ta_norway_private.study_seats(user_id,course_slug)
  select student,slug from ta_norway_private.course_drafts where slug='no-fallsikring-teori' and status='draft' on conflict do nothing;
 for title in select course_slug from ta_norway_private.study_seats where user_id=student and active and course_slug='no-fallsikring-teori' loop
  perform set_config('request.jwt.claim.sub',student::text,true);
 perform set_config('request.jwt.claim.sub',student::text,true);
 begin
  perform public.ta_no_pilot_record(title,'pl'); raise exception 'An unfinished course produced a result record';
 exception when insufficient_privilege then null; end;
  form_id:=public.ta_no_fall_practice('form','nb');
  args:=jsonb_build_object('ref',form_id->'ref','version',form_id->'version','mime','application/pdf','data',sample);
  perform public.ta_no_fall_practice('upload','pl',args);
  perform public.ta_no_fall_practice('upload','pl',args);
  obj:=public.ta_no_fall_practice('state','en');if obj->>'status'<>'pending' or (obj->>'complete')::boolean then raise exception 'upload incorrectly completed course';end if;
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  obj:=public.ta_no_fall_practice('inspect','nb',jsonb_build_object('ref',form_id->'ref'));
  if obj->>'data'<>sample then raise exception 'file round trip';end if;
  perform public.ta_no_fall_practice('decide','nb',jsonb_build_object('ref',obj->'ref','version',obj->'version','decision','revise','feedback','QA only missing signature'));
  perform set_config('request.jwt.claim.sub',student::text,true);
  obj:=public.ta_no_fall_practice('state','pl');if obj->>'status'<>'revise' then raise exception 'review feedback';end if;
  perform public.ta_no_fall_practice('upload','pl',args||jsonb_build_object('version',obj->'version'));
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  obj:=public.ta_no_fall_practice('inspect','nb',jsonb_build_object('ref',form_id->'ref'));
  perform public.ta_no_fall_practice('decide','nb',jsonb_build_object('ref',obj->'ref','version',obj->'version','decision','verified','checked',true,'details',jsonb_build_object('name','Synthetic participant','company','QA / isolated','trainer','Synthetic instructor','scope','Fixture, no actual practical work','date','2026-01-10')));
  perform set_config('request.jwt.claim.sub',student::text,true);
  obj:=public.ta_no_fall_practice('state','en');if obj->>'status'<>'verified' or (obj->>'complete')::boolean then raise exception 'missing theory gate';end if;
  begin perform public.ta_no_fall_practice('combined','en');raise exception 'missing theory record allowed';exception when insufficient_privilege then null;end;
  for stage_lesson in 1..38 loop
   state:=public.ta_no_study('read',title,'pl');
   if (state->>'position')::int<>stage_lesson or state->'material' is null then raise exception 'position mismatch'; end if;
   if state->>'kind'='lesson' and state->>'question' is null then raise exception 'missing lesson question'; end if;
   caseargs:='{}';
   if state->'caseForm'->'fields' is not null then
    begin
     perform public.ta_no_study('submit',title,'pl',null,jsonb_build_object('revision',state->'revision','answer','An incomplete capstone must be rejected.'));
     raise exception 'missing capstone was accepted';
    exception when others then if sqlerrm<>'incomplete_case' then raise; end if; end;
    caseargs:=jsonb_build_object('decision','hold','sections',(select jsonb_agg('Test response for capstone section '||n) from generate_series(1,6) n),
    'risks',(select jsonb_agg('Distinct synthetic hazard response '||n) from generate_series(1,6) n));
   end if;
   if state->'caseForm'->'fields' is not null then
    result:=public.ta_no_study('submit',title,'pl',null,jsonb_build_object('revision',state->'revision','answer','Written justification to accompany the independently assessed case.')||caseargs);
   if result->>'status' is distinct from 'pending' then raise exception 'case submission'; end if;
   perform set_config('request.jwt.claim.sub',owner_id::text,true);
   review:=public.ta_no_study('review',title,'pl',student);
   if coalesce(jsonb_array_length(review->'stageWork'),0)<2 then raise exception 'stage portfolio missing'; end if;
   marks:=(select jsonb_object_agg(v->>'id',2) from jsonb_array_elements(review->'capstone'->'criteria') v);
   result:=public.ta_no_study('decide',title,'pl',student,jsonb_build_object('revision',review->'revision','caseMarks',marks,'decision','accepted','feedback','Simulated reviewer decision for rollback integration test only.'));
   if result->>'status' is distinct from 'accepted' then raise exception 'review failed'; end if;
   perform set_config('request.jwt.claim.sub',student::text,true);
    state:=public.ta_no_study('read',title,'pl');
    if state->>'kind'<>'checkpoint' or state->>'status'<>'open' or state->'caseForm'->'fields' is not null then raise exception 'Stage eight exam unavailable after case approval';end if;
    caseargs:='{}';
   end if;
   if state->>'kind'='checkpoint' then
    if coalesce(jsonb_array_length(state->'stageQuestions'),0)<3 then raise exception 'Missing stage questions';end if;
    result:=public.ta_no_study('submit',title,'pl',null,jsonb_build_object('revision',state->'revision','answer','Written stage work without scenario choices.')||caseargs);
    if result#>>'{stageResult,passed}' is distinct from 'false' then raise exception 'Stage advanced with unanswered questions';end if;
    caseargs:=caseargs||jsonb_build_object('stageAnswers',(select jsonb_object_agg(l.lesson_no::text||'.'||item.i::text,md5(item.v->>'yes')) from ta_norway_private.lesson_drafts l
     cross join lateral jsonb_array_elements(coalesce(l.material->'studyChecks','[]')) with ordinality item(v,i)
     where l.course_slug=title and l.locale='pl' and exists(select 1 from jsonb_array_elements(state->'stageQuestions') shown where shown->>'id'=l.lesson_no::text||'.'||item.i::text)));
   end if;
   result:=public.ta_no_study('submit',title,'pl',null,jsonb_build_object('revision',state->'revision',
      'answer','Synthetic per-item answer for a rollback application integration test.',
      'exercise','Synthetic exercise text for an isolated state transition.',
      'homework','A distinct written homework response for the transaction test.')||caseargs);
   if state->>'kind'='lesson' then
    if result->>'status' is distinct from 'submitted' then raise exception 'lesson submission'; end if;
    continue;
   end if;
   if result->>'status' is distinct from 'passed' or result#>>'{stageResult,passed}' is distinct from 'true' then raise exception 'Passed stage did not advance'; end if;
  end loop;
  state:=public.ta_no_study('exam_start',title,'nb');
  if jsonb_array_length(state->'questions') is distinct from 16 then raise exception 'draw'; end if;
  result:=public.ta_no_study('read',title,'en');
  if state->>'id' is distinct from result->>'id' then raise exception 'translation changed attempt'; end if;
  ans:='{}';marks:='{}';is_choice:=false;
  for q in select value from jsonb_array_elements(state->'questions') loop
   if coalesce(q->>'question','')='' then raise exception 'absent text'; end if;
   if jsonb_typeof(q->'options')='array' then
    is_choice:=true;
    select jsonb_set(ans,array[q->>'id'],v->'localized'->'nb'->'correctOptionId') into ans from ta_norway_private.course_drafts c
      cross join lateral jsonb_array_elements(c.programme->'protectedAssessmentDraft'->'questions') v where c.slug=title and v->>'id'=q->>'id';
   else
    ans:=jsonb_set(ans,array[q->>'id'],to_jsonb('Synthetic written final response for integration test only.'::text));
    marks:=jsonb_set(marks,array[q->>'id'],'{"recognition":2,"decision":2,"verification":2}');
   end if;
  end loop;
  result:=public.ta_no_study('exam_submit',title,'nb',null,jsonb_build_object('revision',state->'revision','id',state->'id','answers',ans));
  if not is_choice then
    if result->>'status' is distinct from 'pending' then raise exception 'missing independent final review'; end if;
    perform set_config('request.jwt.claim.sub',owner_id::text,true);
    review:=public.ta_no_study('review',title,'en',student);
    result:=public.ta_no_study('decide',title,'nb',student,jsonb_build_object('revision',review->'revision','marks',marks,'feedback','Synthetic final evaluation, transaction will roll back.'));
  end if;
  if result->>'status' is distinct from 'passed' or result->>'certificateEligible' is distinct from 'false' then raise exception 'wrong final result: %',result; end if;
 perform set_config('request.jwt.claim.sub',student::text,true);
 state:=public.ta_no_pilot_record(title,'pl');
 if state->>'type' is distinct from 'pilot_result' or (state->>'lessons')::int<>30 or (state->>'checkpoints')::int<>8 or (state->>'questions')::int<>16 then raise exception 'Missing or invalid pilot record'; end if;
   obj:=public.ta_no_fall_practice('combined','en'); if obj->'practice'->>'trainer' is distinct from 'Synthetic instructor' or obj->'theory'->>'type' is distinct from 'pilot_result' then raise exception 'combined record is incomplete';end if;
   attempts:=attempts+16; passed_courses:=passed_courses+1;
 end loop;
 if passed_courses<>1 or attempts<>16 then raise exception 'pilot coverage'; end if;
end;
$test$;
rollback;
select 'Simulated fall protection: private signed-file flow, return, resubmission, two-part completion and combined record. Rolled back.' result;
