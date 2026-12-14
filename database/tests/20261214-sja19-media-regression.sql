-- Private media regression. Set test.norway_course and test.norway_lesson
-- in the same transaction to reuse this for another completed photo set.
-- Run with editorial database privileges. Does not write participant state.
begin;
select set_config('test.norway_course','no-sja-risikovurdering',true);
select set_config('test.norway_lesson','19',true);
do $test$
declare
 c text:=current_setting('test.norway_course');
 l int:=current_setting('test.norway_lesson')::int;
 n int; lang text; p record; b jsonb; list jsonb; payload jsonb;
begin
 select count(*) into n from ta_norway_private.lesson_photos where course_slug=c and lesson_no=l;
 if n<>20 then raise exception 'Expected 20 photographs, got %',n;end if;
 select count(distinct source_sha256) into n from ta_norway_private.lesson_photos where course_slug=c and lesson_no=l;
 if n<>20 then raise exception 'Source images duplicated';end if;
 select count(distinct encode(digest(image_webp,'sha256'),'hex')) into n from ta_norway_private.lesson_photos where course_slug=c and lesson_no=l;
 if n<>20 then raise exception 'Served images duplicated';end if;
 if exists(select 1 from ta_norway_private.lesson_photos where course_slug=c and lesson_no=l and motion_mp4 is not null) then raise exception 'Animation enabled';end if;
 perform set_config('request.jwt.claims','{"sub":"8e8f5f96-93a2-4737-8758-53fef466677d","role":"authenticated"}',true);
 foreach lang in array array['pl','nb','en'] loop
  b:=public.ta_no_course_library(c,lang);
  if jsonb_array_length(b->'lessons')<>30 or jsonb_array_length(b->'stages')<>8 then raise exception 'Library structure invalid for %',lang;end if;
  list:=public.ta_no_lesson_photos(c,l,lang,null);
  if jsonb_array_length(list)<>20 then raise exception 'Gallery metadata incomplete for %',lang;end if;
  for p in select * from ta_norway_private.lesson_photos where course_slug=c and lesson_no=l loop
   if length(coalesce(p.labels->lang->>'title',''))=0 or length(coalesce(p.labels->lang->>'alt',''))=0 or length(coalesce(p.labels->lang->'check'->>'q',''))=0 or length(coalesce(p.labels->lang->'check'->>'why',''))=0 then raise exception 'Missing localized content at %/%',lang,p.photo_no;end if;
   payload:=public.ta_no_lesson_photos(c,l,lang,p.photo_no);
   if payload is null or digest(decode(payload#>>'{}','base64'),'sha256')<>digest(p.image_webp,'sha256') then raise exception 'Protected media mismatch at %/%',lang,p.photo_no;end if;
  end loop;
 end loop;
 if has_function_privilege('anon','public.ta_no_lesson_photos(text,integer,text,integer)','execute') or has_function_privilege('anon','public.ta_no_course_library(text,text)','execute') then raise exception 'Anonymous course access enabled';end if;
end $test$;
rollback;
