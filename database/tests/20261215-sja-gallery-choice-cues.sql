-- SJA photo practice only. Run with editorial access. No answers leave the query.
-- This is a triage report. Six is a review threshold, not evidence of learning.
-- Ties remain ties. Missing rows, options and locales must never pass silently.
begin read only;
with expected as (
 select n,lang from generate_series(1,30) n cross join (values ('pl'),('nb'),('en')) t(lang)
), gallery as (
 select n,lang,photo_no,labels->lang->'check' as item
 from expected left join ta_norway_private.lesson_photos p
 on course_slug='no-sja-risikovurdering' and lesson_no=n
), normalized as (
 select *,lower(btrim(regexp_replace(item->>'yes','[[:space:]]+',' ','g'))) as a,
 lower(btrim(regexp_replace(item->>'no','[[:space:]]+',' ','g'))) as b
 from gallery
), summary as (
 select n,lang,count(distinct photo_no) filter(where photo_no between 1 and 20) as photos,
 count(*) filter(where nullif(btrim(item->>'answer'),'') is not null) as written,
 count(*) filter(where not item?'answer' and a<>b and a<>'' and b<>'') as choices,
 count(distinct b) filter(where not item?'answer') as unique_wrong,
 count(*) filter(where not item?'answer' and length(a)>length(b)) as longer,
 count(*) filter(where not item?'answer' and length(a)<length(b)) as shorter,
 count(*) filter(where not item?'answer' and length(a)=length(b)) as tied
 from normalized group by n,lang
)
select *,case when photos<>20 or written<>10 or choices<>10 or longer+shorter+tied<>10 then 'incomplete'
 when unique_wrong<>10 then 'repeated'
 when greatest(longer,shorter)>6 then 'length'
 else 'inspect wording' end as review
from summary order by n,lang;
rollback;
