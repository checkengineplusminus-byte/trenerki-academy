-- Existing records and previously issued UUIDs and upload links belong to fallsikring.
alter table ta_norway_private.fall_practice
 add column course_slug text not null default 'no-fallsikring-teori'
 references ta_norway_private.course_drafts(slug),
 add constraint workplace_practice_course check(course_slug in ('no-fallsikring-teori','no-lift-teori','no-stillas-stiger-bruker'));
alter table ta_norway_private.fall_practice drop constraint fall_practice_pkey,
 add primary key(user_id,course_slug);

create or replace function ta_norway_private.fall_practice_api(p_action text,p_lang text,p_arg jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); r ta_norway_private.fall_practice%rowtype; course constant text:=coalesce(p_arg->>'course','no-fallsikring-teori');
 reviewer boolean; bin bytea; typ text; record jsonb; info jsonb; msg text; d date;
begin
 if course not in ('no-fallsikring-teori','no-lift-teori','no-stillas-stiger-bruker') or actor is null or p_lang is null or p_lang not in ('nb','pl','en') or jsonb_typeof(p_arg) is distinct from 'object' then raise exception 'invalid_request'; end if;
 select exists(select 1 from public.ta_admins a join ta_norway_private.sja_pilot_reviewers v using(user_id)
   where a.user_id=actor and a.role='owner' and v.active) into reviewer;
 if p_action in ('queue','inspect','decide') then
  if not reviewer then raise exception 'access_denied' using errcode='42501'; end if;
  if p_action='queue' then return coalesce((select jsonb_agg(jsonb_build_object('ref',f.reference,'at',f.submitted_at) order by f.submitted_at) from ta_norway_private.fall_practice f
   join ta_norway_private.study_seats s on s.user_id=f.user_id and s.course_slug=f.course_slug and f.course_slug=course and s.active
   where f.status='pending' and f.user_id<>actor),'[]'::jsonb); end if;
  select f.* into r from ta_norway_private.fall_practice f join ta_norway_private.study_seats s on s.user_id=f.user_id and s.course_slug=f.course_slug and f.course_slug=course and s.active
   where f.reference=(p_arg->>'ref')::uuid and f.user_id<>actor and f.status='pending' for update of f;
  if not found then raise exception 'record_unavailable'; end if;
  if p_action='inspect' then return jsonb_build_object('ref',r.reference,'version',r.version,'mime',r.mime,'data',replace(encode(r.document,'base64'),chr(10),'')); end if;
  if r.version is distinct from (p_arg->>'version')::uuid then raise exception 'stale_record'; end if;
  if p_arg->>'decision'='revise' then
   msg:=trim(p_arg->>'feedback');if msg is null or length(msg) not between 5 and 1000 then raise exception 'feedback_required'; end if;
   update ta_norway_private.fall_practice set status='revise',feedback=msg,reviewed_by=actor,reviewed_at=now(),version=gen_random_uuid() where reference=r.reference;
  elsif p_arg->>'decision'='verified' then
   info:=p_arg->'details';
   if jsonb_typeof(info) is distinct from 'object' or exists(select 1 from unnest(array['name','company','trainer','scope','date']) k
      where length(trim(coalesce(info->>k,''))) not between 2 and 700)
      or p_arg->'checked' is distinct from 'true'::jsonb then raise exception 'details_required'; end if;
   d:=(info->>'date')::date;if d>(now() at time zone 'Europe/Oslo')::date then raise exception 'invalid_date';end if;
   update ta_norway_private.fall_practice set status='verified', feedback=null, details=jsonb_build_object('name',trim(info->>'name'),'company',trim(info->>'company'),'trainer',trim(info->>'trainer'),'scope',trim(info->>'scope'),'date',d),
    reviewed_by=actor,reviewed_at=now(),version=gen_random_uuid() where reference=r.reference;
  else raise exception 'invalid_decision';end if;
  return jsonb_build_object('ok',true);
 end if;
 if not exists(select 1 from ta_norway_private.study_seats s where s.user_id=actor and s.course_slug=course and s.active) then raise exception 'access_denied' using errcode='42501';end if;
 if p_action='form' then insert into ta_norway_private.fall_practice(user_id,course_slug) values(actor,course) on conflict(user_id,course_slug) do nothing;end if;
 select * into r from ta_norway_private.fall_practice where user_id=actor and course_slug=course;
 if p_action='upload' then
  select * into r from ta_norway_private.fall_practice where user_id=actor and course_slug=course for update;
  if not found or r.reference is distinct from (p_arg->>'ref')::uuid then raise exception 'record_unavailable';end if;
  if length(coalesce(p_arg->>'data','')) not between 16 and 5592408 then raise exception 'invalid_file'; end if;
  bin:=decode(p_arg->>'data','base64');typ:=p_arg->>'mime';
  if octet_length(bin) not between 12 and 4194304 or not coalesce((typ='application/pdf' and substring(bin from 1 for 5)=decode('255044462d','hex'))
    or (typ='image/jpeg' and substring(bin from 1 for 3)=decode('ffd8ff','hex'))
    or (typ='image/png' and substring(bin from 1 for 8)=decode('89504e470d0a1a0a','hex')),false) then raise exception 'invalid_file';end if;
  if r.status='pending' and r.document=bin then return jsonb_build_object('ok',true);end if;
  if r.status not in ('form','revise') or r.version is distinct from (p_arg->>'version')::uuid then raise exception 'stale_record';end if;
  update ta_norway_private.fall_practice set document=bin,mime=typ,status='pending',version=gen_random_uuid(),submitted_at=now(),reviewed_at=null,reviewed_by=null,feedback=null,details=null where user_id=actor and course_slug=course;
  return jsonb_build_object('ok',true);
 end if;
 if p_action='file' and r.document is not null then return jsonb_build_object('mime',r.mime,'data',replace(encode(r.document,'base64'),chr(10),''),'ref',r.reference);end if;
 if p_action not in ('state','form','combined') or p_action is null then raise exception 'invalid_action';end if;
 begin record:=ta_norway_private.pilot_record(course,p_lang);exception when insufficient_privilege then record:=null;end;
 if p_action='combined' then
  if r.status is distinct from 'verified' or record is null then raise exception 'incomplete' using errcode='42501';end if;
  return jsonb_build_object('course',course,'theory',record,'ref',r.reference,'practice',r.details,'reviewedAt',r.reviewed_at);
 end if;
 return jsonb_build_object('ref',r.reference,'version',r.version,'status',coalesce(r.status,'form'),'feedback',r.feedback,'theory',record is not null,'complete',coalesce(r.status='verified' and record is not null,false));
end $$;

create function public.ta_no_course_practice_invite(p_course text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); ticket text; f ta_norway_private.fall_practice%rowtype;
begin
 if p_course is null or p_course not in ('no-fallsikring-teori','no-lift-teori','no-stillas-stiger-bruker') or actor is null or not exists(select 1 from ta_norway_private.study_seats
   where user_id=actor and active and course_slug=p_course) then
   raise exception 'access_denied' using errcode='42501'; end if;
 insert into ta_norway_private.fall_practice(user_id,course_slug) values(actor,p_course) on conflict(user_id,course_slug) do nothing;
 ticket:=encode(extensions.gen_random_bytes(32),'hex');
 update ta_norway_private.fall_practice set invite_hash=sha256(convert_to(ticket,'UTF8')),
  invite_until=now()+interval '7 days', invite_version=version
  where user_id=actor and course_slug=p_course and status in ('form','revise') returning * into f;
 if not found then raise exception 'unavailable';end if;
 return jsonb_build_object('token',ticket,'ref',f.reference,'expires',f.invite_until);
end $$;
revoke all on function public.ta_no_course_practice_invite(text) from public,anon;
grant execute on function public.ta_no_course_practice_invite(text) to authenticated;

-- Keep earlier versions of the learner client and their issued links working.
create or replace function public.ta_no_practice_invite() returns jsonb
language sql security invoker set search_path='' return public.ta_no_course_practice_invite('no-fallsikring-teori');

-- Possession permits submitting one signed form, never reading an existing file,
-- a person's name, other course data or the reviewer's assessment.
create or replace function public.ta_no_instructor_upload(p_token text,p_mime text default null,p_data text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare f ta_norway_private.fall_practice%rowtype; bin bytea; next_version uuid;
begin
 if p_token is null or length(p_token)<>64 or p_token!~'^[0-9a-f]{64}$' then raise exception 'link_unavailable'; end if;
 select r.* into f from ta_norway_private.fall_practice r
  join ta_norway_private.study_seats s on s.user_id=r.user_id and s.course_slug=r.course_slug and s.active
  where r.invite_hash=sha256(convert_to(p_token,'UTF8')) and r.invite_until>now() and r.invite_version=r.version
  and r.status in ('form','revise','pending') for update of r;
 if not found then raise exception 'link_unavailable';end if;
 if f.status='pending' then return jsonb_build_object('status','received');end if;
 if p_data is null and p_mime is null then return jsonb_build_object('status','open','ref',f.reference) || case when f.course_slug='no-fallsikring-teori' then '{}'::jsonb else jsonb_build_object('course',f.course_slug) end;end if;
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
  feedback=null,details=null where reference=f.reference;
 return jsonb_build_object('status','received');
end $$;
revoke all on function public.ta_no_instructor_upload(text,text,text) from public;
grant execute on function public.ta_no_instructor_upload(text,text,text) to anon,authenticated;
notify pgrst,'reload schema';

-- Owner-approved gross launch prices in NOK. Listing a programme is independent of taking orders.
do $$
declare changed int;
begin
 update ta_norway_private.course_drafts d
 set programme=d.programme||jsonb_build_object('publicProgramme',true,'approvedPriceNok',p.nok,'approvedPriceCurrency','NOK')
 from (values ('no-lift-teori',790),('no-fallsikring-teori',690),('no-stillas-stiger-bruker',690),
 ('no-sja-risikovurdering',490),('no-grunnleggende-hms',490),('no-internkontroll',790),
 ('no-hms-for-ledere',990),('no-verneombud-40',3990)) p(slug,nok)
 where d.slug=p.slug and d.planned_price_ore=p.nok*100;
 get diagnostics changed=row_count;
 if changed<>8 then raise exception 'Price register does not match the eight approved prices';end if;
end $$;
