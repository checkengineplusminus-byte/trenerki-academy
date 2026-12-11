-- Editorial totals only. The accounting programme uses an independent curriculum and exam.
with lessons as (
 select l.course_slug,count(*) lessons,count(distinct l.lesson_no) distinct_lessons,
  min(lesson_no) first_lesson,max(lesson_no) last_lesson,
  count(*) filter(where nullif(trim(l.title_pl),'') is null or
    jsonb_typeof(material->'sections') is distinct from 'array' or
    material->'sections'='[]'::jsonb or nullif(trim(material->>'curiosity'),'') is null or
    nullif(trim(material#>>'{homework,instructions}'),'') is null) incomplete_lessons
 from public.ta_lessons l group by 1
), bank as (
 select q.course_slug,count(*) questions,count(distinct module_no) exam_modules,
  count(*) filter(where nullif(trim(question_text),'') is null or nullif(trim(explanation),'') is null or
    case when jsonb_typeof(options)='array' and correct_option ~ '^[0-9]{1,2}$'
    then jsonb_array_length(options)<2 or correct_option::int>=jsonb_array_length(options)
         or exists(select 1 from jsonb_array_elements_text(options) o where nullif(trim(o),'') is null)
    else true end) invalid_questions
 from ta_private.questions q where active group by 1
)
select c.slug,c.title_pl,c.price_grosze,c.currency,l.lessons,
 coalesce(l.first_lesson=0 and l.last_lesson+1=l.lessons and l.lessons=l.distinct_lessons,false) contiguous,
 l.incomplete_lessons,b.questions,b.exam_modules,b.invalid_questions,c.slug='ksiegowosc-od-podstaw' as dedicated_accounting
from public.ta_courses c left join lessons l on l.course_slug=c.slug left join bank b on b.course_slug=c.slug
where c.published order by c.slug;
