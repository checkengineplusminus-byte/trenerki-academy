-- Signed employer records, kept private and tied to the learner's course seat.
create table ta_norway_private.fall_practice (
 user_id uuid primary key references auth.users(id) on delete cascade,
 reference uuid not null unique default gen_random_uuid(),
 version uuid not null default gen_random_uuid(),
 status text not null default 'form' check(status in ('form','pending','revise','verified')),
 document bytea, mime text, submitted_at timestamptz, reviewed_at timestamptz, reviewed_by uuid,
 feedback text, details jsonb
);
alter table ta_norway_private.fall_practice enable row level security;
revoke all on ta_norway_private.fall_practice from public,anon,authenticated;

create function ta_norway_private.fall_practice_api(p_action text,p_lang text,p_arg jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); r ta_norway_private.fall_practice%rowtype; course constant text:='no-fallsikring-teori';
 reviewer boolean; bin bytea; typ text; record jsonb; info jsonb; msg text; d date;
begin
 if actor is null or p_lang is null or p_lang not in ('nb','pl','en') or jsonb_typeof(p_arg) is distinct from 'object' then raise exception 'invalid_request'; end if;
 select exists(select 1 from public.ta_admins a join ta_norway_private.sja_pilot_reviewers v using(user_id)
   where a.user_id=actor and a.role='owner' and v.active) into reviewer;
 if p_action in ('queue','inspect','decide') then
  if not reviewer then raise exception 'access_denied' using errcode='42501'; end if;
  if p_action='queue' then return coalesce((select jsonb_agg(jsonb_build_object('ref',f.reference,'at',f.submitted_at) order by f.submitted_at) from ta_norway_private.fall_practice f
   join ta_norway_private.study_seats s on s.user_id=f.user_id and s.course_slug=course and s.active
   where f.status='pending' and f.user_id<>actor),'[]'::jsonb); end if;
  select f.* into r from ta_norway_private.fall_practice f join ta_norway_private.study_seats s on s.user_id=f.user_id and s.course_slug=course and s.active
   where f.reference=(p_arg->>'ref')::uuid and f.user_id<>actor and f.status='pending' for update of f;
  if not found then raise exception 'record_unavailable'; end if;
  if p_action='inspect' then return jsonb_build_object('ref',r.reference,'version',r.version,'mime',r.mime,'data',replace(encode(r.document,'base64'),chr(10),'')); end if;
  if r.version is distinct from (p_arg->>'version')::uuid then raise exception 'stale_record'; end if;
  if p_arg->>'decision'='revise' then
   msg:=trim(p_arg->>'feedback');if msg is null or length(msg) not between 5 and 1000 then raise exception 'feedback_required'; end if;
   update ta_norway_private.fall_practice set status='revise',feedback=msg,reviewed_by=actor,reviewed_at=now(),version=gen_random_uuid() where user_id=r.user_id;
  elsif p_arg->>'decision'='verified' then
   info:=p_arg->'details';
   if jsonb_typeof(info) is distinct from 'object' or exists(select 1 from unnest(array['name','company','trainer','scope','date']) k
      where length(trim(coalesce(info->>k,''))) not between 2 and 700)
      or p_arg->'checked' is distinct from 'true'::jsonb then raise exception 'details_required'; end if;
   d:=(info->>'date')::date;if d>(now() at time zone 'Europe/Oslo')::date then raise exception 'invalid_date';end if;
   update ta_norway_private.fall_practice set status='verified', feedback=null, details=jsonb_build_object('name',trim(info->>'name'),'company',trim(info->>'company'),'trainer',trim(info->>'trainer'),'scope',trim(info->>'scope'),'date',d),
    reviewed_by=actor,reviewed_at=now(),version=gen_random_uuid() where user_id=r.user_id;
  else raise exception 'invalid_decision';end if;
  return jsonb_build_object('ok',true);
 end if;
 if not exists(select 1 from ta_norway_private.study_seats s where s.user_id=actor and s.course_slug=course and s.active) then raise exception 'access_denied' using errcode='42501';end if;
 if p_action='form' then insert into ta_norway_private.fall_practice(user_id) values(actor) on conflict(user_id) do nothing;end if;
 select * into r from ta_norway_private.fall_practice where user_id=actor;
 if p_action='upload' then
  select * into r from ta_norway_private.fall_practice where user_id=actor for update;
  if not found or r.reference is distinct from (p_arg->>'ref')::uuid then raise exception 'record_unavailable';end if;
  if length(coalesce(p_arg->>'data','')) not between 16 and 5592408 then raise exception 'invalid_file'; end if;
  bin:=decode(p_arg->>'data','base64');typ:=p_arg->>'mime';
  if octet_length(bin) not between 12 and 4194304 or not coalesce((typ='application/pdf' and substring(bin from 1 for 5)=decode('255044462d','hex'))
    or (typ='image/jpeg' and substring(bin from 1 for 3)=decode('ffd8ff','hex'))
    or (typ='image/png' and substring(bin from 1 for 8)=decode('89504e470d0a1a0a','hex')),false) then raise exception 'invalid_file';end if;
  if r.status='pending' and r.document=bin then return jsonb_build_object('ok',true);end if;
  if r.status not in ('form','revise') or r.version is distinct from (p_arg->>'version')::uuid then raise exception 'stale_record';end if;
  update ta_norway_private.fall_practice set document=bin,mime=typ,status='pending',version=gen_random_uuid(),submitted_at=now(),reviewed_at=null,reviewed_by=null,feedback=null,details=null where user_id=actor;
  return jsonb_build_object('ok',true);
 end if;
 if p_action='file' and r.document is not null then return jsonb_build_object('mime',r.mime,'data',replace(encode(r.document,'base64'),chr(10),''),'ref',r.reference);end if;
 if p_action not in ('state','form','combined') or p_action is null then raise exception 'invalid_action';end if;
 begin record:=ta_norway_private.pilot_record(course,p_lang);exception when insufficient_privilege then record:=null;end;
 if p_action='combined' then
  if r.status is distinct from 'verified' or record is null then raise exception 'incomplete' using errcode='42501';end if;
  return jsonb_build_object('theory',record,'ref',r.reference,'practice',r.details,'reviewedAt',r.reviewed_at);
 end if;
 return jsonb_build_object('ref',r.reference,'version',r.version,'status',coalesce(r.status,'form'),'feedback',r.feedback,'theory',record is not null,'complete',coalesce(r.status='verified' and record is not null,false));
end $$;
revoke all on function ta_norway_private.fall_practice_api(text,text,jsonb) from public,anon;
grant execute on function ta_norway_private.fall_practice_api(text,text,jsonb) to authenticated;
create function public.ta_no_fall_practice(p_action text,p_lang text default 'nb',p_arg jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path='' return ta_norway_private.fall_practice_api(p_action,p_lang,p_arg);
revoke all on function public.ta_no_fall_practice(text,text,jsonb) from public,anon;
grant execute on function public.ta_no_fall_practice(text,text,jsonb) to authenticated;
notify pgrst,'reload schema';