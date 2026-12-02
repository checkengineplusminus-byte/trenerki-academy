-- Test two independent roles and one anonymous instructor, without retaining any records.
begin;
do $test$
declare student uuid; owner_id uuid; invite jsonb; replacement jsonb;
 obj jsonb; f jsonb; sample text:=encode(convert_to('%PDF-1.4 synthetic file','UTF8'),'base64');
begin
 select id into strict student from auth.users where split_part(email,'@',1)='qa-preflight-1795788651405-b'
  and split_part(email,'@',2) in ('example.test','example.invalid') and deleted_at is null;
 select user_id into strict owner_id from public.ta_admins where role='owner';
 if exists(select 1 from ta_norway_private.fall_practice where user_id=student) then raise exception 'Fixture must have no practice document';end if;
 insert into ta_norway_private.study_seats(user_id,course_slug) values(student,'no-fallsikring-teori') on conflict do nothing;
 perform set_config('request.jwt.claim.sub',student::text,true);
 invite:=public.ta_no_practice_invite();
 replacement:=public.ta_no_practice_invite();
 if replacement->>'ref'<>invite->>'ref' or replacement->>'token'=invite->>'token' then raise exception 'replacement';end if;
 perform set_config('request.jwt.claim.sub','',true);
 begin perform public.ta_no_practice_invite();raise exception 'public invite creation';exception when insufficient_privilege then null;end;
 begin perform public.ta_no_instructor_upload(invite->>'token');raise exception 'old link';exception when others then if sqlerrm<>'link_unavailable' then raise;end if;end;
 obj:=public.ta_no_instructor_upload(replacement->>'token');
 if obj<>jsonb_build_object('status','open','ref',replacement->'ref') then raise exception 'unexpected instructor-visible data';end if;
 begin perform public.ta_no_instructor_upload(replacement->>'token','image/png',sample);raise exception 'mime';exception when others then if sqlerrm<>'invalid_file' then raise;end if;end;
 obj:=public.ta_no_instructor_upload(replacement->>'token','application/pdf',sample);
 if obj<>jsonb_build_object('status','received') then raise exception 'upload';end if;
 if public.ta_no_instructor_upload(replacement->>'token')<>obj then raise exception 'lost receipt';end if;
 perform public.ta_no_instructor_upload(replacement->>'token','image/png',sample);
 perform set_config('request.jwt.claim.sub',student::text,true);
 f:=public.ta_no_fall_practice('state','nb');
 if f->>'status'<>'pending' or (f->>'complete')::boolean then raise exception 'incorrect learner state';end if;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 obj:=public.ta_no_fall_practice('inspect','pl',jsonb_build_object('ref',f->'ref'));
 if obj->>'mime'<>'application/pdf' or obj->>'data'<>sample then raise exception 'changed original';end if;
 perform public.ta_no_fall_practice('decide','en',jsonb_build_object('ref',f->'ref','version',obj->'version','decision','revise','feedback','QA fixture requires a signature.'));
 begin perform public.ta_no_instructor_upload(replacement->>'token');raise exception 'reopened old link';exception when others then if sqlerrm<>'link_unavailable' then raise;end if;end;
 perform set_config('request.jwt.claim.sub',student::text,true);
 replacement:=public.ta_no_practice_invite();
 update ta_norway_private.fall_practice set invite_until=now()-interval '1 second' where user_id=student;
 begin perform public.ta_no_instructor_upload(replacement->>'token');raise exception 'expired link';exception when others then if sqlerrm<>'link_unavailable' then raise;end if;end;
end $test$;
rollback;
