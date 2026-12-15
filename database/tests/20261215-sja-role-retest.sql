-- Model reviews only. No human sign-off or access to participant records.
-- A review is stale if lesson content, a photo, its task or locale changes.
-- Return counts only. Do not publish the underlying evidence.
begin read only;
with reviews as (
 select d.lesson_no,d.locale,v.material as proof,d.material as lesson
 from ta_norway_private.lesson_drafts d
 join ta_norway_private.lesson_editorial_versions v using (course_slug,lesson_no,locale)
 where d.course_slug='no-sja-risikovurdering' and v.revision like 'sja-role-audit-v2-%'
 and v.material_md5=md5(v.material::text)
 and v.material->>'version'=encode(sha256(convert_to(d.material::text,'UTF8')),'hex')
 and v.material->>'k'=d.locale and v.material->'human'='false'::jsonb
 and d.locale in ('pl','nb','en')
 and v.material->'labelCheck'=d.material#>'{assessment,question}'
 and jsonb_array_length(v.material->'rounds')=5
 and jsonb_array_length(v.material->'photos')=20
), gallery as (
 select lesson_no,jsonb_agg(jsonb_build_object('n',photo_no,'sha',encode(sha256(image_webp),'hex'),
 'v',md5(labels::text)) order by photo_no) as photos
 from ta_norway_private.lesson_photos where course_slug='no-sja-risikovurdering'
 and lesson_no in (select lesson_no from reviews) group by lesson_no
), current_reviews as (
 select r.lesson_no,r.locale from reviews r join gallery g using(lesson_no)
 where proof->'photos'=g.photos
 and coalesce(proof->>'reader','') ~ '^[a-f0-9]{40}$'
 and (select count(distinct x->>'id') filter(where x->>'id'<>'0')=4
       and count(distinct trim(x->>'learner'))=5 and count(distinct trim(x->>'retry'))=5
      from jsonb_array_elements(proof->'rounds') x)
 and not exists (
 select 1 from jsonb_array_elements(proof->'rounds') with ordinality as a(item,pos)
 left join ta_norway_private.lesson_photos p on p.course_slug='no-sja-risikovurdering'
 and p.lesson_no=r.lesson_no and p.photo_no=(item->>'id')::int
 where (item->>'r')::int is distinct from pos or item->>'result' is distinct from 'model-recheck'
 or item->>'task' is distinct from case when pos=5 then lesson->>'homework'
 else p.labels->r.locale->'check'->>'q' end
 or (pos<5 and p.photo_no is null)
 or (pos=5 and item->>'id' is distinct from '0')
 or item#>>'{teacher,reference}' is distinct from case when pos=5 then lesson->>'homework'
 else coalesce(p.labels->r.locale->'check'->>'answer',p.labels->r.locale->'check'->>'yes') end
 or (pos<5 and item#>>'{teacher,why}' is distinct from p.labels->r.locale->'check'->>'why')
 or nullif(trim(item#>>'{teacher,result}'),'') is null
 or nullif(trim(item->>'task'),'') is null
 or nullif(trim(item->>'learner'),'') is null
 or nullif(trim(item#>>'{teacher,assessment}'),'') is null
 or nullif(trim(item#>>'{critic,observation}'),'') is null
 or nullif(trim(item#>>'{critic,localeNote}'),'') is null
 or nullif(trim(item->>'retry'),'') is null or item->>'retry'=item->>'learner'
 or (pos=3 and item#>>'{teacher,result}' is distinct from 'incorrect')
 )
)
select n as lesson, count(distinct locale) as current_languages,
 count(distinct locale)*5 as model_rounds
from generate_series(1,30) n left join current_reviews on n=lesson_no
group by n order by n;
rollback;
