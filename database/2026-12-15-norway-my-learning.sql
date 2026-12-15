-- Read saved progress without opening a lesson, reserving a scenario or creating a work row.
-- Past paid completions remain available after course access expires.
create or replace function ta_norway_private.my_learning()
returns jsonb language sql stable security definer set search_path = ''
as $learning$
with mine as materialized (
 select id,user_id,course_slug,locale,title,paid_at,access_until,sale_mode
 from ta_norway_private.sale_orders
 where user_id=(select auth.uid()) and state='paid'
), active as (
 select distinct on (course_slug) * from mine
 where access_until>now() order by course_slug,access_until desc,paid_at desc
), earned as (
 select distinct on (m.course_slug) m.course_slug,m.locale,
   coalesce(t.titles->>m.locale,m.title) as title,t.attempt_id,
   (t.result->>'completedAt')::timestamptz as completed
 from mine m join ta_norway_private.theory_completions t on t.order_id=m.id
 where m.sale_mode='released' and t.result->>'type'='theory_completion'
 order by m.course_slug,completed desc
), progress as (
 select a.*,
   case when a.course_slug='no-sja-risikovurdering' then coalesce(s.next_lesson-1,0)
        else tally.lessons end as lessons,
   case when a.course_slug='no-sja-risikovurdering' then coalesce(s.passed_stage,0)
        else tally.stages end as stages,
   e.attempt_id is not null as has_record
 from active a
 left join earned e using(course_slug)
 left join ta_norway_private.sja_pilot_progress s on s.user_id=a.user_id and a.course_slug='no-sja-risikovurdering'
 left join ta_norway_private.study_work w on w.user_id=a.user_id and w.course_slug=a.course_slug
 cross join lateral (
   select count(*) filter(where entry.value->>'kind'='lesson' and entry.value->>'status'='submitted') as lessons,
          count(*) filter(where entry.value->>'kind'='checkpoint' and entry.value->>'status' in ('accepted','passed')) as stages
   from jsonb_each(w.portfolio) entry where entry.key::integer<w.position
 ) tally
)
select jsonb_build_object(
 'courses',coalesce((select jsonb_agg(jsonb_build_object(
   'slug',course_slug,'title',title,'lang',locale,'until',access_until,
   'lessons',lessons,'stages',stages,'hasRecord',has_record
 ) order by paid_at desc) from progress),'[]'::jsonb),
 'records',coalesce((select jsonb_agg(jsonb_build_object(
   'slug',course_slug,'title',title,'lang',locale,'id',attempt_id,'completedAt',completed
 ) order by completed desc) from earned),'[]'::jsonb)
)
$learning$;
revoke all on function ta_norway_private.my_learning() from public,anon;
grant execute on function ta_norway_private.my_learning() to authenticated;

create or replace function public.ta_no_my_learning()
returns jsonb language sql stable security invoker set search_path=''
return ta_norway_private.my_learning();
revoke all on function public.ta_no_my_learning() from public,anon;
grant execute on function public.ta_no_my_learning() to authenticated;
