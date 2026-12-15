-- Private, read-only. Returns one content digest, no student records or answer keys.
-- Use with check-sja-observation.mjs and the deployed web revision.
-- Exclude editorial approval flags and timestamps so a sign-off does not invalidate itself.
begin read only;
with course as (
 select slug,programme->'protectedAssessmentDraft' assessment,
        programme->'title' title,programme->'stages' stages
 from ta_norway_private.course_drafts
 where slug='no-sja-risikovurdering'
), lessons as (
 select lesson_no,locale,encode(sha256(convert_to(
   (material-array['humanExpertApproved','reviewStatus','editorialVersion'])::text,'UTF8')),'hex') digest
 from ta_norway_private.lesson_drafts join course on course_slug=slug
 where lesson_no between 1 and 30 and locale in ('pl','nb','en')
), gallery as (
 select lesson_no,photo_no,source_sha256,encode(sha256(image_webp),'hex') webp,
        width_px,height_px,encode(sha256(convert_to(labels::text,'UTF8')),'hex') captions
 from ta_norway_private.lesson_photos join course on course_slug=slug
 where lesson_no between 1 and 30 and photo_no between 1 and 20
   and octet_length(image_webp)>0 and labels ?& array['pl','nb','en']
), manifest as (
 select 'sja-course-v1' as format,slug,title,stages,
        assessment-array['certificateEligible','humanExpertApproved','reviewStatus'] as assessment,
        (select jsonb_agg(to_jsonb(l) order by lesson_no,locale) from lessons l) lessons,
        (select jsonb_agg(to_jsonb(p) order by lesson_no,photo_no) from gallery p) photos
 from course
 where jsonb_array_length(assessment->'questions')=24
   and jsonb_array_length(assessment->'checkpoints')=8
   and (select count(*)=90 and count(distinct (lesson_no,locale))=90 from lessons)
   and (select count(*)=600 and count(distinct (lesson_no,photo_no))=600
        and count(distinct webp)=600 and count(distinct source_sha256)=600 from gallery)
)
select encode(sha256(convert_to(to_jsonb(m)::text,'UTF8')),'hex') as content_sha256
from manifest m;
rollback;
