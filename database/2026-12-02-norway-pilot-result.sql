-- A participant can retrieve only their own recorded pilot result.
create or replace function ta_norway_private.pilot_record(p_course text,p_lang text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 participant uuid:=auth.uid(); course_title text; holder text; attempt jsonb;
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
revoke all on function ta_norway_private.pilot_record(text,text) from public,anon,authenticated;
grant execute on function ta_norway_private.pilot_record(text,text) to authenticated;
create or replace function public.ta_no_pilot_record(p_course text,p_lang text)
returns jsonb language sql stable security invoker set search_path=''
return ta_norway_private.pilot_record(p_course,p_lang);
revoke all on function public.ta_no_pilot_record(text,text) from public,anon,authenticated;
grant execute on function public.ta_no_pilot_record(text,text) to authenticated;
