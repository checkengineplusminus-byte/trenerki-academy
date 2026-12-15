-- Read-only editorial audit. Run with private QA access. Never export question text.
-- Zero findings is necessary but cannot certify teaching quality or visual accuracy.
-- The reader renders a written task when "answer" is present, even on mixed legacy rows.
begin read only;
with slots as (
 select l, n, lang
 from generate_series(1,30) l cross join generate_series(1,20) n
 cross join unnest(array['pl','nb','en']) lang
), items as (
 select l, n, lang, p.photo_no is not null present, p.labels->lang as caption,
        p.labels->lang->'check' as task
 from slots left join ta_norway_private.lesson_photos p
 on p.course_slug='no-sja-risikovurdering' and p.lesson_no=l and p.photo_no=n
), normalized as (
 select *, nullif(lower(btrim(task->>'q')),'') question,
   nullif(lower(btrim(task->>'why')),'') explanation,
   nullif(lower(btrim(task->>(case when task ? 'answer' then 'answer' else 'yes' end))),'') expected,
   nullif(lower(btrim(task->>'no')),'') distractor
 from items
), checks as (
 select *, count(*) over(partition by lang,question) copies,
   coalesce(jsonb_typeof(task)='object' and question is not null
    and explanation is not null and expected is not null
    and (task ? 'answer' or (distractor is not null and distractor<>expected))
    and not exists (
      select from jsonb_each(case when jsonb_typeof(task)='object' then task else '{}'::jsonb end) e
      where e.key in ('q','why','answer','yes','no') and jsonb_typeof(e.value)<>'string'
    ),false) usable
 from normalized
)
select lang, count(*) planned, count(*) filter(where present) photos,
 count(*) filter(where not present) absent,
 count(*) filter(where present and (nullif(btrim(caption->>'title'),'') is null
                                   or nullif(btrim(caption->>'alt'),'') is null)) missing_caption,
 count(*) filter(where present and not usable) missing_or_invalid_task,
 count(*) filter(where usable and explanation=expected) explanation_repeats_answer,
 count(*) filter(where usable and copies>1) duplicate_prompt_slots,
 array_agg(l::text||'.'||n order by l,n) filter(where present and not usable) repair,
 array_agg(l::text||'.'||n order by l,n) filter(where usable and copies>1) compare,
 bool_and(present and usable and explanation is distinct from expected and copies=1
  and coalesce(length(btrim(caption->>'title')),0)>0
  and coalesce(length(btrim(caption->>'alt')),0)>0) all_slots_clear
from checks group by lang order by lang;
rollback;
