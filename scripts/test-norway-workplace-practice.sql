begin;
do $test$
declare
 student uuid; reviewer uuid; lift jsonb; scaffold jsonb; legacy jsonb; slot jsonb;
 record jsonb; data jsonb; course text; upload text:=encode(convert_to('%PDF-1.4 synthetic exercise only','UTF8'),'base64');
begin
 select id into strict student from auth.users where split_part(email,'@',1)='qa-preflight-1795788651405-b' and split_part(email,'@',2) in ('example.test','example.invalid') and deleted_at is null;
 select user_id into strict reviewer from public.ta_admins where role='owner';
 if exists(select 1 from ta_norway_private.fall_practice where user_id=student) then raise exception 'fixture already has a real record';end if;
 insert into ta_norway_private.study_seats(user_id,course_slug) select student,slug from ta_norway_private.course_drafts
 where slug in ('no-lift-teori','no-fallsikring-teori','no-stillas-stiger-bruker') on conflict do nothing;
 perform set_config('request.jwt.claim.sub',student::text,true);
 legacy:=public.ta_no_practice_invite();
 lift:=public.ta_no_course_practice_invite('no-lift-teori');
 scaffold:=public.ta_no_course_practice_invite('no-stillas-stiger-bruker');
 if lift->>'ref'=scaffold->>'ref' or legacy->>'ref'=lift->>'ref' then raise exception 'references overlap';end if;
 if public.ta_no_instructor_upload(lift->>'token')->>'course' is distinct from 'no-lift-teori'
 or public.ta_no_instructor_upload(scaffold->>'token')->>'course' is distinct from 'no-stillas-stiger-bruker' then raise exception 'wrong instructor form';end if;
 foreach course in array array['no-lift-teori','no-stillas-stiger-bruker'] loop
  data:=jsonb_build_object('course',course);
  slot:=public.ta_no_fall_practice('state','pl',data);
  if slot->>'status' is distinct from 'form' then raise exception 'wrong scope';end if;
  begin
   perform public.ta_no_fall_practice('upload','pl',data||jsonb_build_object('ref',legacy->'ref','version',slot->'version','mime','application/pdf','data',upload));raise exception 'cross-course upload accepted';
   exception when others then if sqlerrm<>'record_unavailable' then raise;end if;end;
  perform public.ta_no_instructor_upload((case when course='no-lift-teori' then lift else scaffold end)->>'token','application/pdf',upload);
  perform set_config('request.jwt.claim.sub',reviewer::text,true);
  if not exists(select 1 from jsonb_array_elements(public.ta_no_fall_practice('queue','pl',data)) e where e->>'ref'=slot->>'ref') then raise exception 'missing review';end if;
  record:=public.ta_no_fall_practice('inspect','pl',data||jsonb_build_object('ref',slot->'ref'));
  perform public.ta_no_fall_practice('decide','pl',data||jsonb_build_object('ref',slot->'ref','version',record->'version','decision','verified','checked',true,
   'details',jsonb_build_object('name','Fixture learner','company','QA site','trainer','QA instructor','date','2026-01-01','scope','Test equipment and scope')));
  perform set_config('request.jwt.claim.sub',student::text,true);
  record:=public.ta_no_fall_practice('state','pl',data);
  if record->>'status' is distinct from 'verified' or record->>'complete' is distinct from 'false' then raise exception 'theory gate';end if;
  if public.ta_no_fall_practice('state','pl','{}')->>'status' is distinct from 'form' then raise exception 'legacy course changed';end if;
 end loop;
end $test$;
rollback;
