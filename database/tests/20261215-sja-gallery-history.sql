-- Editorial check for SJA question revisions from 15 December 2026.
-- Compare every language, including intermediate versions, against the current
-- gallery. Return counts only. No participant access. Require faults = 0,
-- three locales per revision and a nonempty result before accepting the check.
begin read only;
with revisions as (
 select lesson_no,locale,material as m,material_md5,
   split_part(revision,'-',5) as version,
   split_part(revision,'-',6)::integer as photo,
   split_part(revision,'-',3)::integer as expected_lesson
 from ta_norway_private.lesson_editorial_versions
 where course_slug='no-sja-risikovurdering'
   and revision ~ '^sja-choice-[0-9]+-20261215-v[23]-[0-9]+$'
), chain as (
 select *,lead(m) over (partition by lesson_no,photo,locale order by version) as successor,
   count(*) over (partition by lesson_no,photo,version) as languages
 from revisions
), checks as (
 select c.*,case when successor is null then p.labels->locale else successor->'before' end as target,
        encode(sha256(p.image_webp),'hex') as image
 from chain c left join ta_norway_private.lesson_photos p
 on p.course_slug='no-sja-risikovurdering' and p.lesson_no=c.lesson_no and p.photo_no=c.photo
)
select count(*) as translations,count(distinct (lesson_no,photo,version)) as changes,
 count(distinct (lesson_no,photo)) as tasks,count(successor) as intermediate,
 count(*) filter(where (
   lesson_no=expected_lesson and lesson_no between 1 and 30 and photo between 1 and 20
   and languages=3 and locale in ('pl','nb','en') and m->>'photo'=photo::text
   and material_md5=md5(m::text) and m->>'image'=image and m->'after'=target
   and m#>>'{before,check,q}'<>m#>>'{after,check,q}'
   and m#>>'{after,check,yes}'<>m#>>'{after,check,no}'
   and length(trim(m#>>'{after,check,why}'))>0
 ) is not true) as faults
from checks;
rollback;
