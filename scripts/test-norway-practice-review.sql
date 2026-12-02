-- Synthetic records exist only inside this transaction. Never issue a real person's certificate.
begin;
do $test$
declare learner uuid; course text; slot jsonb; job jsonb; decision text; input jsonb; diploma jsonb;
 secret text; answer jsonb; portfolio jsonb; exam jsonb; wrong jsonb;
 content text :=encode(convert_to('%PDF-1.4 Quality assurance fixture only.','UTF8'),'base64');
begin
 select id into strict learner from auth.users where split_part(email,'@',1)='qa-preflight-1795788651405-b'
 and split_part(email,'@',2) in ('example.test','example.invalid') and deleted_at is null;
 if exists(select 1 from ta_norway_private.fall_practice where user_id=learner) or exists(select 1 from ta_norway_private.study_work where user_id=learner)
 or exists(select 1 from ta_norway_private.practice_reviews where state in ('queued','processing')) then raise exception 'fixture requires an isolated idle queue';end if;
 update auth.users set raw_user_meta_data=coalesce(raw_user_meta_data,'{}')||'{"full_name":"QA Example"}' where id=learner;
 perform set_config('request.jwt.claim.sub',learner::text,true);
 select decrypted_secret into strict secret from vault.decrypted_secrets where name='ta_no_practice_worker';
 if has_function_privilege('authenticated','public.ta_no_claim_practice_review(text)','execute') or has_function_privilege('anon','public.ta_no_my_workplace_awards()','execute')
 then raise exception 'worker or learner privacy';end if;
 begin perform public.ta_no_claim_practice_review('incorrect');raise exception 'missing worker authentication';exception when insufficient_privilege then null;end;
 select jsonb_object_agg(i::text,'submitted'::text) into answer from generate_series(1,16)i;
 select jsonb_object_agg(i::text,case when i<=30 then '{"kind":"lesson","status":"submitted"}'::jsonb else '{"kind":"checkpoint","status":"accepted"}'::jsonb end) into portfolio from generate_series(1,38)i;
 exam:=jsonb_build_object('id',gen_random_uuid(),'status','passed','reviewedAt',now(),'score',16,'total',16,'answers',answer);
 foreach course in array array['no-lift-teori','no-stillas-stiger-bruker','no-fallsikring-teori'] loop
  insert into ta_norway_private.study_seats(user_id,course_slug) values(learner,course) on conflict do nothing;
  if course<>'no-lift-teori' then insert into ta_norway_private.study_work(user_id,course_slug,position,portfolio,exam) values(learner,course,39,portfolio,exam);end if;
  slot:=public.ta_no_fall_practice('form','pl',jsonb_build_object('course',course));
  input:=jsonb_build_object('ref',slot->'ref','version',slot->'version','course',course,'mime','application/pdf','data',content);
  perform public.ta_no_fall_practice('upload','pl',input);
  job:=public.ta_no_claim_practice_review(secret);
  if job->>'ref' is distinct from slot->>'ref' or job->>'data' is distinct from content then raise exception 'worker file mismatch';end if;
  decision:=public.ta_no_finish_practice_review(secret,(job->>'ref')::uuid,(job->>'version')::uuid,(job->>'lease')::uuid,'{"legibility":"clear","signature":"absent"}');
  if decision is distinct from 'revise' then raise exception 'missing signature approved';end if;
  slot:=public.ta_no_fall_practice('state','pl',jsonb_build_object('course',course));
  if slot->>'feedback' is distinct from 'form.signature' then raise exception 'feedback missing';end if;
  perform public.ta_no_fall_practice('upload','nb',input||jsonb_build_object('version',slot->'version'));
  job:=public.ta_no_claim_practice_review(secret);
  answer:=jsonb_build_object('ref',job->'ref','legibility','clear','course',course,'signature','present','outcome','passed','complete',true,
  'fields','{"name":"QA Example","company":"Fixture employer","site":"Fixture site","date":"2025-10-21","duration":"60 min","trainer":"QA Trainer","role":"Designated instructor","basis":"Relevant instructor training and employer designation","equipment":"Fixture equipment A","exercises":"Fixture tasks B","observation":"Observed scope C","emergency":"Local procedure D","signed_date":"2025-10-22"}'::jsonb);
  if course='no-lift-teori' then
  for mask in 0..63 loop
   wrong:=answer;
   if (mask & 1)>0 then wrong:=jsonb_set(wrong,'{fields,name}','"Someone Else"');end if;
   if (mask & 2)>0 then wrong:=jsonb_set(wrong,'{course}','"no-fallsikring-teori"');end if;
   if (mask & 4)>0 then wrong:=jsonb_set(wrong,'{ref}',to_jsonb(gen_random_uuid()));end if;
   if (mask & 8)>0 then wrong:=jsonb_set(wrong,'{fields,observation}','""');end if;
   if (mask & 16)>0 then wrong:=jsonb_set(wrong,'{fields,signed_date}','"2999-01-01"');end if;
   if (mask & 32)>0 then wrong:=jsonb_set(wrong,'{fields,trainer}','"QA Example"');end if;
   begin
    decision:=public.ta_no_finish_practice_review(secret,(job->>'ref')::uuid,(job->>'version')::uuid,(job->>'lease')::uuid,wrong);
    if decision is distinct from (case when mask=0 then 'verified' else 'manual' end) then raise exception 'Unexpected decision for combination %',mask;end if;
    raise exception 'restore QA lease' using errcode='ZQ001';
   exception when sqlstate 'ZQ001' then null;end;
  end loop;
  end if;
  if course='no-fallsikring-teori' then
   wrong:=jsonb_set(answer,'{fields,name}','"Wrong Participant"');
   decision:=public.ta_no_finish_practice_review(secret,(job->>'ref')::uuid,(job->>'version')::uuid,(job->>'lease')::uuid,wrong);
   if decision is distinct from 'manual' or exists(select 1 from jsonb_array_elements(public.ta_no_my_workplace_awards()) a where a->>'course'=course) then raise exception 'incorrect name accepted';end if;
   continue;
  end if;
  decision:=public.ta_no_finish_practice_review(secret,(job->>'ref')::uuid,(job->>'version')::uuid,(job->>'lease')::uuid,answer);
  if decision is distinct from 'verified' then raise exception 'valid synthetic extraction rejected: %',decision;end if;
  if course='no-lift-teori' then
   if exists(select 1 from jsonb_array_elements(public.ta_no_my_workplace_awards()) a where a->>'course'=course) then raise exception 'premature award';end if;
   insert into ta_norway_private.study_work(user_id,course_slug,position,portfolio,exam) values(learner,course,39,portfolio,exam);
  end if;
  perform ta_norway_private.issue_workplace(learner,course);
  select a into strict diploma from jsonb_array_elements(public.ta_no_my_workplace_awards()) a where a->>'course'=course;
  if diploma->>'id' is null or diploma->'practice'->>'name' is distinct from 'QA Example' or diploma->'theory'->>'score' is distinct from '16' then raise exception 'award missing';end if;
  if public.ta_no_finish_practice_review(secret,(job->>'ref')::uuid,(job->>'version')::uuid,(job->>'lease')::uuid,answer)<>'stale' then raise exception 'replayed decision';end if;
 end loop;
 perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 if public.ta_no_my_workplace_awards()<>'[]'::jsonb then raise exception 'another participant saw awards';end if;
end $test$;
rollback;
select 'PASS: upload, correction, identity, replay, signature, both completion orders, issuance, privacy' result;
