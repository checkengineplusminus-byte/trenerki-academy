alter table ta_norway_private.fall_practice
 add column invite_hash bytea unique,
 add column invite_until timestamptz,
 add column invite_version uuid;

-- The learner chooses when to share a single document slot. Reissuing a link
-- invalidates its predecessor. The reference printed on a form is never a secret.
create function public.ta_no_practice_invite() returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); ticket text; f ta_norway_private.fall_practice%rowtype;
begin
 if actor is null or not exists(select 1 from ta_norway_private.study_seats
   where user_id=actor and active and course_slug='no-fallsikring-teori') then
   raise exception 'access_denied' using errcode='42501'; end if;
 insert into ta_norway_private.fall_practice(user_id) values(actor) on conflict(user_id) do nothing;
 ticket:=encode(extensions.gen_random_bytes(32),'hex');
 update ta_norway_private.fall_practice set invite_hash=sha256(convert_to(ticket,'UTF8')),
  invite_until=now()+interval '7 days', invite_version=version
  where user_id=actor and status in ('form','revise') returning * into f;
 if not found then raise exception 'unavailable';end if;
 return jsonb_build_object('token',ticket,'ref',f.reference,'expires',f.invite_until);
end $$;
revoke all on function public.ta_no_practice_invite() from public,anon;
grant execute on function public.ta_no_practice_invite() to authenticated;

-- Possession permits submitting one signed form, never reading an existing file,
-- a person's name, other course data or the reviewer's assessment.
create function public.ta_no_instructor_upload(p_token text,p_mime text default null,p_data text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare f ta_norway_private.fall_practice%rowtype; bin bytea; next_version uuid;
begin
 if p_token is null or length(p_token)<>64 or p_token!~'^[0-9a-f]{64}$' then raise exception 'link_unavailable'; end if;
 select r.* into f from ta_norway_private.fall_practice r
  join ta_norway_private.study_seats s on s.user_id=r.user_id and s.course_slug='no-fallsikring-teori' and s.active
  where r.invite_hash=sha256(convert_to(p_token,'UTF8')) and r.invite_until>now() and r.invite_version=r.version
  and r.status in ('form','revise','pending') for update of r;
 if not found then raise exception 'link_unavailable';end if;
 if f.status='pending' then return jsonb_build_object('status','received');end if;
 if p_data is null and p_mime is null then return jsonb_build_object('status','open','ref',f.reference);end if;
 if length(coalesce(p_data,'')) not between 16 and 5592408 then raise exception 'invalid_file';end if;
 bin:=decode(p_data,'base64');
 if octet_length(bin) not between 12 and 4194304 or not coalesce(
    (p_mime='application/pdf' and substring(bin from 1 for 5)=decode('255044462d','hex'))
    or (p_mime='image/jpeg' and substring(bin from 1 for 3)=decode('ffd8ff','hex'))
    or (p_mime='image/png' and substring(bin from 1 for 8)=decode('89504e470d0a1a0a','hex')),false)
 then raise exception 'invalid_file'; end if;
 next_version:=gen_random_uuid();
 update ta_norway_private.fall_practice set document=bin,mime=p_mime,status='pending',
  version=next_version,invite_version=next_version,submitted_at=now(),reviewed_at=null,reviewed_by=null,
  feedback=null,details=null where user_id=f.user_id;
 return jsonb_build_object('status','received');
end $$;
revoke all on function public.ta_no_instructor_upload(text,text,text) from public;
grant execute on function public.ta_no_instructor_upload(text,text,text) to anon,authenticated;
notify pgrst,'reload schema';
