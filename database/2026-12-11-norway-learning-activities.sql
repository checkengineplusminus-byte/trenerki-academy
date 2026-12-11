-- Serve course-owned interactive exercises only after the existing enrollment check.
CREATE OR REPLACE FUNCTION ta_norway_private.course_library(p_course text, p_lang text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
   'activities',coalesce(l.material->'activities','[]'::jsonb),'source',l.material->>'source','illustration',l.material->'illustration','photoCount',(select count(*) from ta_norway_private.lesson_photos p where p.course_slug=p_course and p.lesson_no=l.lesson_no)) order by l.lesson_no)
   from ta_norway_private.lesson_drafts l where l.course_slug=d.slug and l.locale=p_lang))
 into result from ta_norway_private.course_drafts d where d.slug=p_course;
 if result is null then raise exception 'course_unavailable';end if;
 return result;
end $function$
;
