-- A participant can retrieve only their own recorded pilot result.
create or replace function ta_norway_private.participant_pilot_record(p_course text,p_lang text,p_participant uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 participant uuid:=p_participant; course_title text; holder text; attempt jsonb;
 stage_count integer; lesson_count integer; max_score integer; completed_at timestamptz;
begin
 if participant is null or p_lang is null or p_lang not in ('nb','en','pl') then raise exception 'record_unavailable' using errcode='42501'; end if;
 if p_course='no-sja-risikovurdering' then
  select p.exam,(select count(*) from jsonb_each(p.checkpoints) x where x.value->>'status'='accepted'),
   1+(select count(*) from jsonb_each(p.lessons) x where x.value->>'status'='accepted'),16
  into attempt,stage_count,lesson_count,max_score from ta_norway_private.sja_pilot_progress p
  where p.user_id=participant and p.next_lesson=31 and p.passed_stage=8 and p.capstone->>'status'='accepted'
   and (exists(select 1 from ta_norway_private.sja_pilot_learners s where s.user_id=participant and s.active)
    or exists(select 1 from public.ta_admins a where a.user_id=participant and a.role='owner'));
 else
  select w.exam,(select count(*) from jsonb_each(w.portfolio) x where x.value->>'kind'='checkpoint' and x.value->>'status'='accepted'),
   (select count(*) from jsonb_each(w.portfolio) x where x.value->>'kind'='lesson' and x.value->>'status'='submitted'),(w.exam->>'total')::integer
  into attempt,stage_count,lesson_count,max_score from ta_norway_private.study_work w
   join ta_norway_private.study_seats s using(user_id,course_slug)
  where w.user_id=participant and w.course_slug=p_course and s.active and w.position=39;
 end if;
 if attempt->>'status' is distinct from 'passed' or stage_count is distinct from 8 or lesson_count is distinct from 30
  or coalesce(max_score,0)<=0 or jsonb_typeof(attempt->'answers') is distinct from 'object'
  or (select count(*) from jsonb_object_keys(attempt->'answers'))<>16 or attempt->>'id' is null
  or coalesce((attempt->>'score')::integer,-1) not between ceil(max_score*0.8) and max_score then
   raise exception 'record_unavailable' using errcode='42501';
 end if;
 completed_at:=coalesce(attempt->>'reviewedAt',attempt->>'submittedAt')::timestamptz;
 select programme->'title'->>p_lang into strict course_title from ta_norway_private.course_drafts where slug=p_course;
 select email into strict holder from auth.users where id=participant and deleted_at is null;
 if completed_at is null or course_title is null or holder is null then raise exception 'record_unavailable'; end if;
 return jsonb_build_object('type','pilot_result','id',attempt->>'id','holder',holder,'title',course_title,'completedAt',completed_at,
   'lessons',lesson_count,'checkpoints',stage_count,'questions',16,'score',attempt->'score','total',max_score);
end;
$$;
revoke all on function ta_norway_private.participant_pilot_record(text,text,uuid) from public,anon,authenticated;
create or replace function ta_norway_private.pilot_record(p_course text,p_lang text)
returns jsonb language sql stable security definer set search_path=''
return ta_norway_private.participant_pilot_record(p_course,p_lang,auth.uid());

create table ta_norway_private.workplace_awards(
 reference uuid primary key references ta_norway_private.fall_practice(reference) on delete cascade,
 user_id uuid not null references auth.users on delete cascade, course_slug text not null,
 award_id uuid not null unique default gen_random_uuid(), issued_at timestamptz not null default now(),
 theory jsonb not null, practice jsonb not null, evidence_sha256 bytea not null,
 unique(user_id,course_slug)
);
create table ta_norway_private.practice_reviews(
 reference uuid not null references ta_norway_private.fall_practice(reference) on delete cascade,
 version uuid not null, state text not null default 'queued' check(state in('queued','processing','manual','revise','verified','superseded')),
 attempts integer not null default 0, due timestamptz not null default now(), lease uuid,
 reason text, primary key(reference,version)
);
alter table ta_norway_private.practice_reviews enable row level security;
alter table ta_norway_private.workplace_awards enable row level security;
revoke all on ta_norway_private.practice_reviews,ta_norway_private.workplace_awards from public,anon,authenticated;
create index practice_review_due on ta_norway_private.practice_reviews(due) where state in ('queued','processing');

create function ta_norway_private.issue_workplace(p_user uuid,p_course text) returns void
language plpgsql security definer set search_path='' as $$
declare f ta_norway_private.fall_practice%rowtype; t jsonb;
begin
 select * into f from ta_norway_private.fall_practice where user_id=p_user and course_slug=p_course and status='verified' and document is not null;
 if not found then return;end if;
 begin t:=ta_norway_private.participant_pilot_record(p_course,'nb',p_user);exception when insufficient_privilege then return;end;
 insert into ta_norway_private.workplace_awards(reference,user_id,course_slug,theory,practice,evidence_sha256)
 values(f.reference,p_user,p_course,t-'holder',f.details,sha256(f.document)) on conflict do nothing;
end $$;
revoke all on function ta_norway_private.issue_workplace(uuid,text) from public,anon,authenticated;
create function ta_norway_private.on_practice_change() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.status='pending' and new.document is not null then
  insert into ta_norway_private.practice_reviews(reference,version) values(new.reference,new.version) on conflict do nothing;
 elsif new.status='verified' then perform ta_norway_private.issue_workplace(new.user_id,new.course_slug);
 end if;
 return new;
end $$;
create trigger no_review_on_upload after insert or update of version,status on ta_norway_private.fall_practice
for each row execute function ta_norway_private.on_practice_change();
create function ta_norway_private.on_theory_completion() returns trigger
language plpgsql security definer set search_path='' as $$
begin perform ta_norway_private.issue_workplace(new.user_id,new.course_slug);return new;end $$;
create trigger no_award_after_theory after insert or update of exam,position on ta_norway_private.study_work
for each row when (new.position=39 and new.exam->>'status'='passed') execute function ta_norway_private.on_theory_completion();
revoke all on function ta_norway_private.on_practice_change(),ta_norway_private.on_theory_completion() from public,anon,authenticated;

create function public.ta_no_my_workplace_awards() returns jsonb language sql stable security definer set search_path='' as $$
select coalesce(jsonb_agg(jsonb_build_object('course',course_slug,'ref',reference,'id',award_id,'issuedAt',issued_at,'practice',practice,'theory',theory) order by issued_at desc),'[]'::jsonb)
from ta_norway_private.workplace_awards where user_id=auth.uid()
$$;
revoke all on function public.ta_no_my_workplace_awards() from public,anon;
grant execute on function public.ta_no_my_workplace_awards() to authenticated;

select vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'ta_no_practice_worker','Trenerki Norway practice worker')
where not exists(select 1 from vault.secrets where name='ta_no_practice_worker');
create function ta_norway_private.check_review_worker(p_worker text) returns void language plpgsql security definer set search_path='' as $$
begin
 if length(p_worker) is distinct from 64 or not exists(select 1 from vault.decrypted_secrets where name='ta_no_practice_worker' and decrypted_secret=p_worker) then
  raise exception 'worker_denied' using errcode='42501';end if;
end $$;
revoke all on function ta_norway_private.check_review_worker(text) from public,anon,authenticated;

create function public.ta_no_claim_practice_review(p_worker text) returns jsonb language plpgsql security definer set search_path='' as $$
declare j ta_norway_private.practice_reviews%rowtype; result jsonb;
begin
 perform ta_norway_private.check_review_worker(p_worker);
 update ta_norway_private.practice_reviews q set state='superseded',lease=null where q.state in ('queued','processing','manual')
 and not exists(select 1 from ta_norway_private.fall_practice f where f.reference=q.reference and f.version=q.version and f.status='pending');
 update ta_norway_private.practice_reviews set state='manual',reason='unavailable',lease=null where state='processing' and attempts>=4 and due<=now();
 select q.* into j from ta_norway_private.practice_reviews q where q.state in ('queued','processing') and q.due<=now()
 order by q.due limit 1 for update skip locked;
 if not found then return null;end if;
 update ta_norway_private.practice_reviews set state='processing',attempts=attempts+1,due=now()+interval '3 minutes',lease=gen_random_uuid()
 where reference=j.reference and version=j.version returning * into j;
 select jsonb_build_object('ref',f.reference,'lease',j.lease,'version',f.version,'mime',f.mime,'data',replace(encode(f.document,'base64'),chr(10),''))
 into result from ta_norway_private.fall_practice f where f.reference=j.reference and f.version=j.version and f.status='pending';
 return result;
end $$;
create function public.ta_no_finish_practice_review(p_worker text,p_ref uuid,p_version uuid,p_lease uuid,p_result jsonb) returns text
language plpgsql security definer set search_path='' as $$
declare f ta_norway_private.fall_practice%rowtype; j ta_norway_private.practice_reviews%rowtype;
 status_out text:='manual'; why text:='unclear'; name_on_account text; day date; sig_day date; fields jsonb;
begin
 perform ta_norway_private.check_review_worker(p_worker);
 -- Lock in the same order as the existing manual-review and upload paths.
 select * into f from ta_norway_private.fall_practice where reference=p_ref for update;
 select * into j from ta_norway_private.practice_reviews where reference=p_ref and version=p_version for update;
 if j.lease is null or j.lease is distinct from p_lease or j.state<>'processing' or j.due<now() then return 'stale';end if;
 if f.version is distinct from p_version or f.status<>'pending' then status_out:='superseded';
 elsif p_result->>'error'='unavailable' then
  status_out:=case when j.attempts<4 then 'queued' else 'manual' end; why:='unavailable';
 elsif p_result->>'legibility'='clear' and p_result->>'signature'='absent' then status_out:='revise';why:='signature';
 elsif p_result->>'legibility'='clear' and p_result->>'outcome'='blank' then status_out:='revise';why:='outcome';
 elsif p_result->>'legibility'='clear' and p_result->>'signature'='present' and p_result->>'outcome'='passed' and p_result->>'complete'='true'
 and lower(p_result->>'ref')=p_ref::text and p_result->>'course'=f.course_slug then
  fields:=p_result->'fields';
  select lower(regexp_replace(trim(raw_user_meta_data->>'full_name'),'[[:space:]]+',' ','g')) into name_on_account from auth.users where id=f.user_id and deleted_at is null;
  begin day:=(fields->>'date')::date;sig_day:=(fields->>'signed_date')::date;exception when invalid_datetime_format or datetime_field_overflow then day:=null;end;
  if (fields->>'date')=to_char(day,'YYYY-MM-DD') and (fields->>'signed_date')=to_char(sig_day,'YYYY-MM-DD') and day<=sig_day and sig_day<=(now() at time zone 'Europe/Oslo')::date
   and name_on_account like '% %' and lower(regexp_replace(trim(fields->>'name'),'[[:space:]]+',' ','g'))=name_on_account
   and lower(regexp_replace(trim(fields->>'trainer'),'[[:space:]]+',' ','g'))<>name_on_account
   and not exists(select 1 from unnest(array['name','company','site','duration','trainer','role','basis','equipment','exercises','observation','emergency']) k
    where length(trim(coalesce(fields->>k,''))) not between 2 and 500)
   and exists(select 1 from ta_norway_private.study_seats where user_id=f.user_id and course_slug=f.course_slug and active)
  then status_out:='verified';why:='matched';end if;
 end if;
 if status_out='verified' then
  update ta_norway_private.fall_practice set status='verified',details=jsonb_build_object('name',trim(fields->>'name'),'company',concat_ws(' · ',fields->>'company',fields->>'site'),
   'date',day,'trainer',concat_ws(' · ',fields->>'trainer',fields->>'role'),'scope',concat_ws(' · ',fields->>'equipment',fields->>'exercises',fields->>'observation')),
   feedback=null,reviewed_at=now(),reviewed_by=null,version=gen_random_uuid() where reference=p_ref;
 elsif status_out='revise' then
  update ta_norway_private.fall_practice set status='revise',feedback='form.'||why,reviewed_at=now(),reviewed_by=null,version=gen_random_uuid() where reference=p_ref;
 end if;
 update ta_norway_private.practice_reviews set state=status_out,reason=why,lease=null,due=now()+make_interval(mins=>greatest(1,j.attempts)*2)
 where reference=p_ref and version=p_version;
 return status_out;
end $$;
revoke all on function public.ta_no_claim_practice_review(text),public.ta_no_finish_practice_review(text,uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.ta_no_claim_practice_review(text),public.ta_no_finish_practice_review(text,uuid,uuid,uuid,jsonb) to service_role;
-- Historical pending files stay with their original reviewer. Reconcile both arrival orders, including simultaneous commits.
select cron.schedule('ta-norway-workplace-issuance','*/2 * * * *',$job$
 select ta_norway_private.issue_workplace(f.user_id,f.course_slug)
 from ta_norway_private.fall_practice f join ta_norway_private.study_work w using(user_id,course_slug)
 where f.status='verified' and w.position=39 and w.exam->>'status'='passed'
 and not exists(select 1 from ta_norway_private.workplace_awards a where a.reference=f.reference)
$job$);
select cron.schedule('ta-norway-practice-review','* * * * *',$job$
 select net.http_post(url:='https://kcvvixcjuwglfvdpypzs.supabase.co/functions/v1/ta-no-practice-review',
 headers:=jsonb_build_object('Content-Type','application/json','x-ta-practice-worker',(select decrypted_secret from vault.decrypted_secrets where name='ta_no_practice_worker')),
 body:='{}'::jsonb,timeout_milliseconds:=110000)
 where exists(select 1 from ta_norway_private.practice_reviews where state in ('queued','processing') and due<=now())
$job$);
notify pgrst,'reload schema';
