-- Read-only catalogue audit. Run with the existing editorial database role.
-- Return only totals and the locations of defects, without exporting protected material.
with photos as (
 select course_slug,lesson_no,count(*) actual,count(distinct review_sha256) distinct_images,
  bool_and(octet_length(image_webp)>10000 and review_sha256=encode(extensions.digest(image_webp,'sha256'),'hex')
    and visual_review->>'faces_visible'='false' and length(trim(alt))>12 and length(trim(learning_goal))>12) valid
 from ta_private.lesson_photographs group by 1,2
), lessons as (
 select l.course_slug,l.lesson_no,l.material,
 case when l.material->>'photos_count' ~ '^[0-9]{1,3}$' then (l.material->>'photos_count')::int
      when not l.material?'photos_count' then 0 else -1 end declared,
 coalesce(p.actual,0) actual,coalesce(p.distinct_images,0) distinct_images,coalesce(p.valid,true) valid
 from public.ta_lessons l join public.ta_courses c on c.slug=l.course_slug and c.published
 left join photos p using(course_slug,lesson_no)
), summaries as (
 select course_slug,count(*) lessons,
  count(*) filter(where nullif(trim(material->>'illustration'),'') is null) missing_illustrations,
  array_agg(lesson_no order by lesson_no) filter(where declared<0 or declared>0 and (declared<>actual or distinct_images<>actual or not valid)) gallery_errors,
  count(*) filter(where actual>0 and declared=0) editorial_galleries,
  sum(greatest(declared,0)) learner_photos,
  count(*) filter(where declared>=20 and actual=distinct_images and actual=declared and valid) lessons_with_20_photos,
  count(*) filter(where nullif(trim(material->>'homework'),'') is null) missing_homework
 from lessons group by 1
)
select c.slug,c.published,c.currency,c.price_grosze,s.lessons,s.missing_illustrations,s.gallery_errors,s.editorial_galleries,s.learner_photos,s.lessons_with_20_photos,s.missing_homework
from public.ta_courses c left join summaries s on s.course_slug=c.slug
where c.published order by c.slug;
