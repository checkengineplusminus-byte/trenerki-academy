-- Private SJA gallery check. Pin the digest from the reviewed, immutable
-- editorial version. Trial and replay always roll back in this file.
begin;
set local test.lesson = '1';
set local test.feedback_md5 = 'unconfigured';
set local search_path = pg_catalog, ta_norway_private, pg_temp;
do $review$
declare
 c constant text := 'no-sja-risikovurdering';
 l constant integer := current_setting('test.lesson')::int;
 plan jsonb; x jsonb; lang text; before_check jsonb; task jsonb;
 original jsonb; target jsonb; p record; api jsonb; cnt integer := 0; n integer;
begin
 if l not between 1 and 24 then raise exception 'Invalid lesson'; end if;
 perform pg_advisory_xact_lock(hashtext(c),l);
 perform 1 from course_drafts where slug=c and status='draft' for share;
 if not found then raise exception 'Expected draft'; end if;
 perform 1 from sale_offers where slug=c and sale_mode='closed' for share;
 if not found then raise exception 'Expected sale closed'; end if;
 perform 1 from lesson_drafts where course_slug=c and lesson_no=l order by locale for share;
 perform 1 from lesson_photos where course_slug=c and lesson_no=l order by photo_no for update;
 select material into strict plan from lesson_editorial_versions
 where course_slug=c and locale='pl' and lesson_no=l and revision='sja-gallery-review-'||l||'-20261215-v1'
 and material_md5=current_setting('test.feedback_md5') and material_md5=md5(material::text) for share;
 if (plan->>'lesson')::int is distinct from l
    or not coalesce((plan->'drafts') ?& array['pl','nb','en'],false)
    or plan->'drafts' is distinct from (select jsonb_object_agg(locale,md5(material::text))
      from lesson_drafts where course_slug=c and lesson_no=l)
    or jsonb_array_length(plan->'photos') is distinct from 20
    or not (select count(*)=20 and count(distinct source_sha256)=20 and count(distinct sha256(image_webp))=20
     from lesson_photos where course_slug=c and lesson_no=l) then
  raise exception 'Stale lesson or incomplete batch';
 end if;
 for n in 1..20 loop
  select * into strict p from lesson_photos where course_slug=c and lesson_no=l and photo_no=n;
  x:=plan->'photos'->(n-1);
  original:=x->'before';
  target:=original;
  if (x->>'n')::int is distinct from n or x->>'source' is distinct from p.source_sha256
   or x->>'webp' is distinct from encode(sha256(p.image_webp),'hex')
   or jsonb_typeof(original) is distinct from 'object' then
    raise exception 'Wrong source %',n;
  end if;
  foreach lang in array array['pl','nb','en'] loop
   before_check:=original->lang->'check';
   task:=x->'checks'->lang;
   if jsonb_typeof(original->lang) is distinct from 'object'
      or jsonb_typeof(task) is distinct from 'object' then raise exception 'Missing task % %',n,lang; end if;
   if before_check is null then
    if not (task ?& array['q','why']) or
     (case when task ? 'answer' then task-array['q','why','answer']
       else task-array['q','why','yes','no'] end) <> '{}'::jsonb then
     raise exception 'Unexpected task fields';
    end if;
   elsif before_check is distinct from task then
    if before_check->>'why'=before_check->>'answer' and before_check-'why'=task-'why' then
     null;
    elsif l=13 and ((lang='pl' and n=6) or (lang in ('nb','en') and n=14))
     and before_check-'q'=task-'q' then
     null;
    else raise exception 'Unexpected edit to an existing task % %',n,lang;
    end if;
   end if;
   if nullif(btrim(task->>'q'),'') is null or nullif(btrim(task->>'why'),'') is null
    or exists(select from jsonb_each(task) e where jsonb_typeof(e.value)<>'string')
    or (case when task ? 'answer' then nullif(btrim(task->>'answer'),'') is null
     else nullif(btrim(task->>'yes'),'') is null or nullif(btrim(task->>'no'),'') is null
      or lower(btrim(task->>'yes'))=lower(btrim(task->>'no')) end)
    or lower(btrim(task->>'why'))=lower(btrim(coalesce(task->>'answer',task->>'yes'))) then
    raise exception 'Invalid feedback % %',n,lang;
   end if;
   target:=jsonb_set(target,array[lang,'check'],task);
  end loop;
  if p.labels is distinct from target then
   if p.labels is distinct from original then raise exception 'Conflict %',n; end if;
   update lesson_photos set labels=target where course_slug=c and lesson_no=l and photo_no=n and labels=original;
   if not found then raise exception 'Stale %',n; end if;
   cnt:=cnt+1;
  end if;
 end loop;
 if has_function_privilege('anon','public.ta_no_lesson_photos(text,integer,text,integer)','execute')
  then raise exception 'Anonymous access'; end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',(select a.user_id from public.ta_admins a
  join sja_pilot_reviewers r using(user_id) where a.role='owner' and r.active),'role','authenticated')::text,true);
 foreach lang in array array['pl','nb','en'] loop
  api:=public.ta_no_lesson_photos(c,l,lang,null);
  if jsonb_array_length(api) is distinct from 20 or
    (select count(distinct lower(btrim(e#>>'{check,q}'))) from jsonb_array_elements(api) e)<>20 then
   raise exception 'Incomplete or duplicate tasks %',lang;
  end if;
  for p in select * from lesson_photos where course_slug=c and lesson_no=l loop
   x:=api->(p.photo_no-1);
   if (x-'n'-'width'-'height'-'motion') is distinct from p.labels->lang
    or x->>'motion' is not null or x ? '_editorial' or (x->>'n')::int is distinct from p.photo_no
    or decode(public.ta_no_lesson_photos(c,l,lang,p.photo_no)#>>'{}','base64') is distinct from p.image_webp then
    raise exception 'Readback mismatch % %',lang,p.photo_no;
   end if;
  end loop;
 end loop;
 perform set_config('test.updated',cnt::text,true);
end $review$;
select current_setting('test.updated')::int as changed, count(*) as photos,
 encode(sha256(convert_to(string_agg(photo_no||':'||md5(labels::text)||':'||encode(sha256(image_webp),'hex'),'|' order by photo_no),'UTF8')),'hex') digest
 from ta_norway_private.lesson_photos where course_slug='no-sja-risikovurdering' and lesson_no=current_setting('test.lesson')::int;
rollback;
