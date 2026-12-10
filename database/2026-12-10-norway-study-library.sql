-- Read-only course reference for enrolled learners. Graded submissions use their original endpoints.
create or replace function ta_norway_private.can_read_course_library(p_course text)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (
 exists(select 1 from public.ta_admins where user_id=auth.uid() and role='owner')
 or exists(select 1 from ta_norway_private.sale_orders where user_id=auth.uid() and course_slug=p_course and state='paid' and access_until>now())
 or exists(select 1 from ta_norway_private.study_seats where user_id=auth.uid() and course_slug=p_course and active and not sale_managed)
 or (p_course='no-sja-risikovurdering' and exists(select 1 from ta_norway_private.sja_pilot_learners where user_id=auth.uid() and active and not sale_managed)))
$$;
revoke all on function ta_norway_private.can_read_course_library(text) from public,anon,authenticated;

create or replace function ta_norway_private.course_library(p_course text,p_lang text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if p_lang is null or p_lang not in ('pl','nb','en') or not ta_norway_private.can_read_course_library(p_course) then
  raise exception 'course_unavailable' using errcode='42501';
 end if;
 select jsonb_build_object('title',d.programme->'title'->p_lang,'stages',d.programme->'stages'->p_lang,'lessons',
  (select jsonb_agg(jsonb_build_object('n',l.lesson_no,'stage',l.material->'stage','title',l.material->'title','body',l.material->'body','goal',l.material->'goal',
   'scenario',l.material->'scenario','steps',l.material->'steps','tips',l.material->'tips','facts',l.material->'curiosity','mistakes',l.material->'commonMistakes',
   'exercise',l.material->'exercise','homework',l.material->'homework','checks',coalesce(l.material->'studyChecks','[]'::jsonb),
   'selfCheck',case when not exists(select 1 from jsonb_array_elements(d.programme->'protectedAssessmentDraft'->'questions') f where lower(trim(f->'localized'->p_lang->>'question'))=lower(trim(l.material->'assessment'->>'question'))) then jsonb_build_object('q',l.material->'assessment'->>'question','answer',l.material->'assessment'->>'answer','why',l.material->'assessment'->>'feedback') end,
   'source',l.material->>'source','photoCount',(select count(*) from ta_norway_private.lesson_photos p where p.course_slug=p_course and p.lesson_no=l.lesson_no)) order by l.lesson_no)
   from ta_norway_private.lesson_drafts l where l.course_slug=d.slug and l.locale=p_lang))
 into result from ta_norway_private.course_drafts d where d.slug=p_course;
 if result is null then raise exception 'course_unavailable';end if;
 return result;
end $$;
revoke all on function ta_norway_private.course_library(text,text) from public,anon;
grant execute on function ta_norway_private.course_library(text,text) to authenticated;
create or replace function public.ta_no_course_library(p_course text,p_lang text)
returns jsonb language sql stable security invoker set search_path='' return ta_norway_private.course_library(p_course,p_lang);
revoke all on function public.ta_no_course_library(text,text) from public,anon;
grant execute on function public.ta_no_course_library(text,text) to authenticated;

-- Gallery in the library is readable across the enrolled course, independently of marked work.
create or replace function ta_norway_private.library_photos(p_course text,p_lesson integer,p_lang text,p_photo integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if p_lang is null or p_lang not in ('pl','nb','en') or not ta_norway_private.can_read_course_library(p_course) then raise exception 'course_unavailable' using errcode='42501';end if;
 if p_photo is null then
 return (select coalesce(jsonb_agg(jsonb_build_object('n',photo_no,'width',width_px,'height',height_px,'alt',labels->p_lang->>'alt','title',labels->p_lang->>'title') order by photo_no),'[]'::jsonb)
 from ta_norway_private.lesson_photos where course_slug=p_course and lesson_no=p_lesson);
 end if;
 return (select to_jsonb(replace(encode(image_webp,'base64'),chr(10),'')) from ta_norway_private.lesson_photos where course_slug=p_course and lesson_no=p_lesson and photo_no=p_photo);
end $$;
revoke all on function ta_norway_private.library_photos(text,integer,text,integer) from public,anon;
grant execute on function ta_norway_private.library_photos(text,integer,text,integer) to authenticated;
create or replace function public.ta_no_library_photos(p_course text,p_lesson integer,p_lang text,p_photo integer default null)
returns jsonb language sql stable security invoker set search_path='' return ta_norway_private.library_photos(p_course,p_lesson,p_lang,p_photo);
revoke all on function public.ta_no_library_photos(text,integer,text,integer) from public,anon;
grant execute on function public.ta_no_library_photos(text,integer,text,integer) to authenticated;
notify pgrst,'reload schema';
