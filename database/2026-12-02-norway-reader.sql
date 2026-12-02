-- A private editorial reader. No enrollment, grade or certificate writes.
create or replace function ta_norway_private.reader(p_locale text, p_course text, p_lesson int)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  curriculum jsonb;
  lesson jsonb;
  result jsonb;
begin
  if not exists(select 1 from public.ta_admins where user_id = auth.uid() and role = 'owner') then
    raise exception 'owner_required' using errcode = '42501';
  end if;
  if p_locale is null or p_locale not in ('nb', 'pl', 'en') then
    raise exception 'invalid_language' using errcode = '22023';
  end if;
  if p_course is null and p_lesson is null then
    select coalesce(jsonb_agg(jsonb_build_object('slug', c.slug, 'title', c.programme->'title'->p_locale,
      'count', (select count(*) from ta_norway_private.lesson_drafts l
                where l.course_slug = c.slug and l.locale = p_locale and l.status = 'draft')) order by c.slug), '[]'::jsonb)
    into result from ta_norway_private.course_drafts c where c.status = 'draft';
    return result;
  end if;
  select programme into curriculum from ta_norway_private.course_drafts where slug = p_course and status = 'draft';
  if not found then raise exception 'unknown_course' using errcode = '22023'; end if;
  if p_lesson is null then
    select jsonb_agg(jsonb_build_object('number', lesson_no, 'title', material->'title', 'stage', material->'stage') order by lesson_no)
    into result from ta_norway_private.lesson_drafts where course_slug = p_course and locale = p_locale and status = 'draft';
    return jsonb_build_object('stages', curriculum->'stages'->p_locale, 'lessons', result);
  end if;
  select material into lesson from ta_norway_private.lesson_drafts
  where (course_slug, locale, lesson_no) = (p_course, p_locale, p_lesson) and status = 'draft';
  if not found then raise exception 'unknown_lesson' using errcode = '22023'; end if;
  select jsonb_object_agg(key, value) into result from jsonb_each(lesson)
  where key in ('title','stage','goal','body','scenario','steps','tips','curiosity','commonMistakes',
                'exercise','homework','illustration','source','relatedSource','estimatedMinutes');
  return result || jsonb_build_object('question',lesson->'assessment'->'question',
    'cases',(select jsonb_agg(jsonb_build_object('title',v->'title','brief',coalesce(v->'brief',v->'description')) order by n)
      from jsonb_array_elements(lesson->'capstone'->'scenarios') with ordinality x(v,n)),
    'fields',lesson->'capstone'->'fields','options',lesson->'assessment'->'options','modelAnswer',lesson->'assessment'->'answer',
    'feedback',lesson->'assessment'->'feedback');
end;
$$;
revoke all on function ta_norway_private.reader(text,text,int) from public, anon, authenticated;
grant execute on function ta_norway_private.reader(text,text,int) to authenticated;

-- SQL-standard body resolves the private dependency at definition time.
-- Web roles retain no USAGE on the private schema or SELECT on its tables.
create or replace function public.ta_no_reader(p_locale text, p_course text default null, p_lesson int default null)
returns jsonb language sql stable security invoker set search_path = ''
return ta_norway_private.reader(p_locale, p_course, p_lesson);
revoke all on function public.ta_no_reader(text,text,int) from public, anon, authenticated;
grant execute on function public.ta_no_reader(text,text,int) to authenticated;
