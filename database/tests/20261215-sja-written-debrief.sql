-- Read-only verification of the 2026-12-15 written debrief release.
-- A later intentional replacement requires a new version and chain check.
-- Expect 16 lessons, 52 tasks, 156 localizations, 0 faults and 8 offers.
begin read only;
with revisions as (
 select lesson_no, locale, material m, material_md5,
        split_part(revision,'-',5)::int as n,
        count(*) over(partition by lesson_no,revision) as languages
 from ta_norway_private.lesson_editorial_versions
 where course_slug='no-sja-risikovurdering' and revision ~ '^sja-feedback-20261215-v1-[0-9]+$'
), checked as (
 select r.*, p.labels->r.locale as current_label, encode(sha256(p.image_webp),'hex') as digest
 from revisions r left join ta_norway_private.lesson_photos p
 on p.course_slug='no-sja-risikovurdering' and p.lesson_no=r.lesson_no and p.photo_no=r.n
), offers as (
 select count(distinct d.slug) as matching
 from jsonb_array_elements(public.ta_no_sale_offers()) f
 join ta_norway_private.course_drafts d on d.slug=f->>'slug'
 where d.status='draft' and d.programme->>'published'='false'
 and f->>'currency'='NOK' and f->>'mode'='released'
 and (f->>'amount')::int=d.planned_price_ore
)
select count(distinct lesson_no) lessons,count(distinct (lesson_no,n)) tasks,
 count(*) localizations,(select matching from offers) as offers,
 count(*) filter(where (
   languages=3 and locale in ('pl','nb','en') and lesson_no between 1 and 30
   and n between 1 and 20 and m->>'photo'=n::text and m->>'image'=digest
   and material_md5=md5(m::text) and current_label=m->'after'
   and m#>>'{before,check,why}'<>m#>>'{after,check,why}'
   and length(trim(m#>>'{after,check,why}')) between 85 and 350
   and nullif(trim(m#>>'{after,check,answer}'),'') is not null
   and (m->'before' #- '{check,why}')=(m->'after' #- '{check,why}')
 ) is not true) faults
from checked;
rollback;
