-- Run in one transaction as an editorial tester against a disposable QA identity.
-- The user interface reads these metadata and bytes via the authenticated RPC.
begin;
create temporary table verified_media on commit drop as
 select p.course_slug,p.lesson_no,p.photo_no,p.review_sha256,p.title,p.alt,p.learning_goal,p.width_px,p.height_px,
 (l.material->>'photos_count')::int as expected
 from ta_private.lesson_photographs p join public.ta_lessons l using(course_slug,lesson_no)
 join public.ta_courses c on c.slug=p.course_slug and c.published
 where l.material->>'photos_count' ~ '^[1-9][0-9]*$';
grant select on verified_media to authenticated;
do $test$
declare tester uuid;
begin
 select id into tester from auth.users
 where email like 'qa-preflight-%' and split_part(email,'@',2) in ('example.test','example.invalid')
 order by email limit 1;
 if tester is null then raise exception 'No disposable QA identity available'; end if;
 if not exists(select 1 from verified_media) then raise exception 'No enrolled media to test'; end if;
 perform set_config('request.jwt.claim.sub',tester::text,true);
 insert into public.ta_enrollments(user_id,course_slug,stripe_checkout_session_id,amount_grosze,status,expires_at)
 select tester,s.course_slug,'qa-media-rollback-'||gen_random_uuid()::text,0,'active',now()+interval '1 hour'
 from (select distinct course_slug from verified_media) s where not exists
 (select 1 from public.ta_enrollments e where e.user_id=tester and e.course_slug=s.course_slug
  and e.status='active' and e.expires_at>now());
end $test$;
set local role authenticated;
do $test$
declare lesson record; photo record; metadata jsonb; item jsonb; payload jsonb;
begin
 for lesson in select distinct course_slug,lesson_no,expected from verified_media loop
  metadata:=public.ta_lesson_photographs(lesson.course_slug,lesson.lesson_no);
  if jsonb_array_length(metadata) is distinct from lesson.expected then raise exception 'Gallery size mismatch: %/%',lesson.course_slug,lesson.lesson_no; end if;
  for photo in select * from verified_media v where v.course_slug=lesson.course_slug and v.lesson_no=lesson.lesson_no loop
   select x into item from jsonb_array_elements(metadata) x where x->>'n'=photo.photo_no::text;
   if item is distinct from jsonb_build_object('n',photo.photo_no,'title',photo.title,'alt',photo.alt,'goal',photo.learning_goal,'width',photo.width_px,'height',photo.height_px) then
    raise exception 'Caption or dimensions mismatch: %/%/%',photo.course_slug,photo.lesson_no,photo.photo_no; end if;
   payload:=public.ta_lesson_photographs(photo.course_slug,photo.lesson_no,photo.photo_no);
   if payload->>'n' is distinct from photo.photo_no::text or encode(sha256(decode(payload->>'image','base64')),'hex') is distinct from photo.review_sha256 then
    raise exception 'Image bytes mismatch: %/%/%',photo.course_slug,photo.lesson_no,photo.photo_no; end if;
  end loop;
 end loop;
end $test$;
select count(*) as verified_photographs,count(distinct (course_slug,lesson_no)) as verified_lessons,
 count(distinct course_slug) as verified_courses from verified_media;
rollback;
