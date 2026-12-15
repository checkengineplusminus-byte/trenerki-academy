-- Test a previously inspected private batch. Keep this file rollback-only.
-- The release operator may commit the identical transaction after checking the test digest.
begin;
-- Use 20 through 30. Each lesson pins its own reviewed private revision.
set local test.sja_lesson = '20';
set local search_path = pg_catalog, ta_norway_private, pg_temp;
do $test$
declare
 c constant text := 'no-sja-risikovurdering';
 l constant int := current_setting('test.sja_lesson')::int;
 rev constant text := case l
  when 20 then 'sja20-photos-2-20-20261214-v1'
  when 21 then 'sja21-photos-2-20-20261215-v1'
  when 22 then 'sja22-photos-2-20-20261215-v1'
  when 23 then 'sja23-photos-2-20-20261215-v1'
  when 24 then 'sja24-photos-2-20-20261215-v1'
  when 25 then 'sja25-photos-2-20-20261215-v1'
  when 26 then 'sja26-photos-2-20-20261215-v1'
  when 27 then 'sja27-photos-2-20-20261215-v1'
  when 28 then 'sja28-photos-2-20-20261215-v1'
  when 29 then 'sja29-photos-2-20-20261215-v1'
  when 30 then 'sja30-photos-2-20-20261215-v1'
 end;
 first_check jsonb; manifest jsonb; data jsonb; input_ref text; n int; delta int; added int := 0;
 lc text; b jsonb; ls jsonb; x jsonb; p record;
begin
 perform pg_advisory_xact_lock(hashtext(c), l);
 perform 1 from course_drafts where slug=c and status='draft' for share;
 if not found then raise exception 'Expected draft'; end if;
 perform 1 from sale_offers where slug=c and sale_mode='closed' for share;
 if not found then raise exception 'Expected closed sale'; end if;
 perform 1 from lesson_drafts where course_slug=c and lesson_no=l order by locale for share;
 perform 1 from lesson_photos where course_slug=c and lesson_no=l order by photo_no for update;
 select material into strict manifest from lesson_editorial_versions
 where course_slug=c and lesson_no=l and locale='pl' and revision='before-'||rev
 and material_md5=md5(material::text) for share;
 -- Lesson 25 lacked a task. Later corrections affect only repeated feedback.
 -- Compare both versions and leave all responses and original images untouched.
 if l=25 then
  select material into strict first_check from lesson_editorial_versions
   where course_slug=c and lesson_no=l and locale='pl'
   and revision='sja25-primary-check-20261215-v2'
   and material_md5='c560222feba1e1bc604549005f98f07d' and md5(material::text)=material_md5 for share;
  if md5((first_check->'before')::text) is distinct from manifest->>'primary_labels'
    or (first_check->'after' #- '{pl,check}' #- '{nb,check}' #- '{en,check}') is distinct from first_check->'before'
    or first_check->>'source' is distinct from manifest->>'primary'
    or first_check->>'webp' is distinct from manifest->>'primary_webp' then
   raise exception 'Unexpected change to first photo';
  end if;
 elsif l>=26 then
  select material into strict first_check from lesson_editorial_versions
   where course_slug=c and lesson_no=l and locale='pl'
   and revision='sja'||l||'-primary-feedback-20261215-v1'
   and material_md5=manifest->>'feedback' and md5(material::text)=material_md5 for share;
  if md5((first_check->'before')::text) is distinct from manifest->>'primary_labels'
    or first_check->>'source' is distinct from manifest->>'primary'
    or first_check->>'webp' is distinct from manifest->>'primary_webp'
    or (first_check->'after' #- '{pl,check,why}' #- '{nb,check,why}' #- '{en,check,why}')
     is distinct from (first_check->'before' #- '{pl,check,why}' #- '{nb,check,why}' #- '{en,check,why}') then
   raise exception 'Unexpected change outside feedback';
  end if;
  foreach lc in array array['pl','nb','en'] loop
   x:=first_check->'after'->lc->'check';
   if nullif(btrim(x->>'why'),'') is null or x->>'why'=x->>'answer' then
    raise exception 'Missing feedback %',lc;
   end if;
  end loop;
 end if;
 if first_check is not null then
  update lesson_photos set labels=first_check->'after'
   where course_slug=c and lesson_no=l and photo_no=1 and labels=first_check->'before';
 end if;
 if jsonb_array_length(manifest->'planned') is distinct from 19
 or not coalesce((manifest->'materials') ?& array['pl','nb','en'],false)
 or manifest->'materials' is distinct from (select jsonb_object_agg(locale,md5(material::text))
   from lesson_drafts where course_slug=c and lesson_no=l)
 or not exists(select from lesson_photos where course_slug=c and lesson_no=l and photo_no=1
   and source_sha256=manifest->>'primary' and encode(sha256(image_webp),'hex')=manifest->>'primary_webp'
   and md5(labels::text)=coalesce(md5((first_check->'after')::text),manifest->>'primary_labels')) then
  raise exception 'Stale material or primary photograph';
 end if;
 for n in 2..20 loop
  -- Newer manifests pin the complete reviewed input, including every translation.
  input_ref := rev||'-input-'||lpad(n::text,2,'0');
  if l >= 23 then
   if coalesce(manifest->'inputs'->n::text->>'revision','') not in (input_ref,input_ref||'-review2') then
    raise exception 'Unexpected editorial revision for photo %',n;
   end if;
   input_ref := manifest->'inputs'->n::text->>'revision';
  end if;
  select material into strict data from lesson_editorial_versions
   where course_slug=c and lesson_no=l and locale='pl' and revision=input_ref
   and (l < 23 or material_md5=manifest->'inputs'->n::text->>'md5')
   and md5(material::text)=material_md5 for share;
  if (data->>'n')::int is distinct from n or (data#>>'{labels,_editorial,lesson}')::int is distinct from l
   or not coalesce((data->'labels') ?& array['pl','nb','en','_editorial'],false)
   or encode(sha256(decode(data->>'image','base64')),'hex') is distinct from data->>'servedSha'
   or manifest->'planned'->(n-2) is distinct from jsonb_build_array(n,data->>'sourceSha',data->>'servedSha')
   then raise exception 'Invalid staged photo %',n; end if;
  insert into lesson_photos(course_slug,lesson_no,photo_no,source_sha256,labels,image_webp,width_px,height_px)
   values(c,l,n,data->>'sourceSha',data->'labels',decode(data->>'image','base64'),(data->>'width')::int,(data->>'height')::int)
   on conflict (course_slug,lesson_no,photo_no) do nothing;
  get diagnostics delta=row_count;
  added:=added+delta;
  if not exists(select from lesson_photos where course_slug=c and lesson_no=l and photo_no=n
    and labels=data->'labels' and source_sha256=data->>'sourceSha'
    and width_px=(data->>'width')::int and height_px=(data->>'height')::int
    and image_webp=decode(data->>'image','base64')) then
   raise exception 'Conflicting existing record %',n;
  end if;
 end loop;
 if not (select count(*)=20 and count(distinct source_sha256)=20 and count(distinct sha256(image_webp))=20
        and count(motion_mp4)=0 from lesson_photos where course_slug=c and lesson_no=l)
 or has_function_privilege('anon','public.ta_no_lesson_photos(text,integer,text,integer)','execute') then
  raise exception 'Uniqueness, motion or access violation';
 end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',(select a.user_id from public.ta_admins a
  join sja_pilot_reviewers r using(user_id) where a.role='owner' and r.active),'role','authenticated')::text,true);
 foreach lc in array array['pl','nb','en'] loop
  b:=public.ta_no_course_library(c,lc);
  ls:=public.ta_no_lesson_photos(c,l,lc,null);
  if jsonb_array_length(b->'lessons') is distinct from 30 or jsonb_array_length(b->'stages') is distinct from 8
   or (b->'lessons'->(l-1)->>'photoCount')::int is distinct from 20 or jsonb_array_length(ls) is distinct from 20
   then raise exception 'Library mismatch %',lc; end if;
  for p in select * from lesson_photos where course_slug=c and lesson_no=l loop
   x:=ls->(p.photo_no-1);
   -- Counts alone miss photos without an interactive exercise. Check the actual reader payload.
   if l>=25 and (
     nullif(btrim(x#>>'{check,q}'),'') is null
     or nullif(btrim(x#>>'{check,why}'),'') is null
     or lower(btrim(x#>>'{check,why}')) in (
        lower(btrim(x#>>'{check,answer}')),lower(btrim(x#>>'{check,yes}')))
     or case when (x->'check') ? 'answer' then nullif(btrim(x#>>'{check,answer}'),'') is null
        else nullif(btrim(x#>>'{check,yes}'),'') is null
          or nullif(btrim(x#>>'{check,no}'),'') is null
          or lower(btrim(x#>>'{check,yes}'))=lower(btrim(x#>>'{check,no}')) end
   ) then raise exception 'Missing task or feedback for % %',lc,p.photo_no; end if;
   if (x-'n'-'width'-'height'-'motion') is distinct from (p.labels->lc) or x->>'motion' is not null
    or x ? '_editorial' or (x->>'n')::int is distinct from p.photo_no
    or decode(public.ta_no_lesson_photos(c,l,lc,p.photo_no)#>>'{}','base64') is distinct from p.image_webp
    then raise exception 'Readback mismatch % %',lc,p.photo_no; end if;
  end loop;
 end loop;
 perform set_config('test.sja_added',added::text,true);
end $test$;
select current_setting('test.sja_added')::int as inserted, count(*) as photos,
 encode(sha256(convert_to(string_agg(photo_no||':'||source_sha256||':'||encode(sha256(image_webp),'hex'),'|' order by photo_no),'UTF8')),'hex') as digest
 from ta_norway_private.lesson_photos where course_slug='no-sja-risikovurdering' and lesson_no=current_setting('test.sja_lesson')::int;
rollback;
