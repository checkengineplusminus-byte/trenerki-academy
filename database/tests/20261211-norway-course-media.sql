-- Verify the actual enrolled reader in all three languages; only use the reserved QA identity.
begin;
create temp table expected_photos on commit drop as
 select course_slug,lesson_no,photo_no,encode(sha256(image_webp),'hex') file_sha,labels
 from ta_norway_private.lesson_photos;
create temp table expected_lessons on commit drop as
 select l.course_slug,l.lesson_no,l.locale,l.material->'illustration' illustration,coalesce(l.material->'studyChecks','[]') as checks,
 (select count(*) from expected_photos p where p.course_slug=l.course_slug and p.lesson_no=l.lesson_no) nphotos
 from ta_norway_private.lesson_drafts l;
grant select on expected_photos,expected_lessons to authenticated;
do $fixtures$
declare student uuid;
begin
 select id into strict student from auth.users where split_part(email,'@',1)='qa-preflight-1795788651405-b'
 and split_part(email,'@',2) in ('example.test','example.invalid') and deleted_at is null;
 insert into ta_norway_private.study_seats(user_id,course_slug)
 select student,slug from ta_norway_private.course_drafts where slug<>'no-sja-risikovurdering' on conflict do nothing;
 insert into ta_norway_private.sja_pilot_learners(user_id) values(student) on conflict do nothing;
 perform set_config('request.jwt.claim.sub',student::text,true);
end $fixtures$;
set local role authenticated;
do $reader$
declare c record; l record; p record; lang text; contents jsonb; row_data jsonb; gallery jsonb; payload jsonb;
begin
 for c in select distinct course_slug,locale from expected_lessons loop
  contents:=public.ta_no_course_library(c.course_slug,c.locale)->'lessons';
  if jsonb_array_length(contents) is distinct from 30 then raise exception 'Incomplete learner library: % %',c.course_slug,c.locale;end if;
  for l in select * from expected_lessons e where e.course_slug=c.course_slug and e.locale=c.locale loop
   select item into strict row_data from jsonb_array_elements(contents) item where (item->>'n')::int=l.lesson_no;
   if row_data->'illustration' is distinct from l.illustration or length(coalesce(row_data#>>'{illustration,alt}',''))<3
     or position('<svg' in coalesce(row_data#>>'{illustration,svg}',''))=0 then raise exception 'Missing learner diagram'; end if;
   if (row_data->>'photoCount')::integer is distinct from l.nphotos or row_data->'checks' is distinct from l.checks then
    raise exception 'Published media count or exercise does not match: %/%/%',l.course_slug,l.lesson_no,l.locale;
   end if;
  end loop;
 end loop;
 for p in select * from expected_photos loop
  foreach lang in array array['nb','pl','en'] loop
   gallery:=public.ta_no_library_photos(p.course_slug,p.lesson_no,lang);
   if not exists(select 1 from jsonb_array_elements(gallery) e where (e->>'n')::int=p.photo_no
     and coalesce(e->'check','null'::jsonb) is not distinct from coalesce(p.labels->lang->'check','null'::jsonb) and not (e ? '_editorial')
     and e->>'alt'=p.labels->lang->>'alt' and e->>'title'=p.labels->lang->>'title'
     and length(trim(e->>'alt'))>10 and length(trim(e->>'title'))>1) then
    raise exception 'Caption mismatch: %/%/%/%',p.course_slug,p.lesson_no,p.photo_no,lang;
   end if;
  end loop;
  payload:=public.ta_no_library_photos(p.course_slug,p.lesson_no,'pl',p.photo_no);
  if encode(sha256(decode(payload#>>'{}','base64')),'hex') is distinct from p.file_sha then
   raise exception 'Image mismatch: %/%/%',p.course_slug,p.lesson_no,p.photo_no;end if;
 end loop;
end $reader$;
select (select count(*) from expected_photos) verified_photos,(select count(*) from expected_lessons) verified_lesson_translations;
rollback;
