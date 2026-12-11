-- Content checks do not establish human expert approval or measured training duration.
begin;
do $audit$
declare item record; a jsonb; n int;
begin
 select count(*) into n from ta_norway_private.lesson_drafts
 where course_slug='no-stillas-stiger-bruker' and material->>'editorialVersion'='stillas-depth-20261211-v1';
 if n<>90 then raise exception 'Expected 30 expanded lessons in three languages';end if;
 for item in select * from ta_norway_private.lesson_drafts where course_slug='no-stillas-stiger-bruker' loop
  if length(item.material->>'body')<1000 or jsonb_array_length(item.material->'studyChecks')<1
   or item.material ? 'relatedReading' or item.material ? 'relatedSource'
   or jsonb_array_length(item.material->'sources')<3 then raise exception 'Incomplete expanded material';end if;
  if item.material->>'humanExpertApproved'<>'false' then raise exception 'Unverified human approval';end if;
  for a in select value from jsonb_array_elements(item.material->'activities') loop
   if a->>'kind' not in('choice','order','explore','table') then raise exception 'Unknown exercise kind';end if;
   if a->>'kind' in('choice','order') and (
    jsonb_array_length(a->'correct')<1 or length(a->>'explanation')<20 or
    exists(select 1 from jsonb_array_elements_text(a->'correct') c where not exists(select 1 from jsonb_array_elements(a->'options') o where o->>'id'=c)))
    then raise exception 'Missing answer or feedback';end if;
   if a->>'kind'='explore' and (jsonb_array_length(a->'points')<>8 or not(a#>>'{illustration,svg}' like '<svg%')) then raise exception 'Incomplete component diagram';end if;
  end loop;
 end loop;
 if (select count(*) from ta_norway_private.lesson_drafts l cross join lateral jsonb_array_elements(l.material->'activities') existing where l.course_slug='no-stillas-stiger-bruker' and existing->>'id' not like 'site-decision-%')<>24 then raise exception 'Missing interactive exercise translations';end if;
end $audit$;
do $new_cases$
begin
 if (select count(*) from ta_norway_private.lesson_drafts l cross join lateral jsonb_array_elements(l.material->'activities') a
     where l.lesson_no=1 and a->>'id'='site-decision-'||l.course_slug and a->>'kind'='choice'
       and jsonb_array_length(a->'correct')=2 and jsonb_array_length(a->'options')=3)<>24
 then raise exception 'Expected eight course-specific first-lesson decisions in three languages';end if;
end $new_cases$;
do $fixture$
declare student uuid;
begin
 select id into strict student from auth.users where split_part(email,'@',1)='qa-preflight-1795788651405-b' and split_part(email,'@',2) in('example.test','example.invalid') and deleted_at is null;
 insert into ta_norway_private.study_seats(user_id,course_slug) values(student,'no-stillas-stiger-bruker') on conflict do nothing;
 perform set_config('request.jwt.claim.sub',student::text,true);
end $fixture$;
create temp table expected_activities on commit drop as select lesson_no,locale,material->'activities' activities from ta_norway_private.lesson_drafts where course_slug='no-stillas-stiger-bruker';
grant select on expected_activities to authenticated;
set local role authenticated;
do $reader$
declare lang text; lesson record; book jsonb; shown jsonb;
begin
 foreach lang in array array['pl','nb','en'] loop
  book:=public.ta_no_course_library('no-stillas-stiger-bruker',lang);
  for lesson in select * from expected_activities where locale=lang loop
   select l into strict shown from jsonb_array_elements(book->'lessons') l where (l->>'n')::int=lesson.lesson_no;
   if shown->'activities' is distinct from lesson.activities then raise exception 'Exercise not served to enrolled learner';end if;
  end loop;
 end loop;
end $reader$;
select 90 expanded_lesson_translations,24 original_stillas_exercise_translations,24 new_site_decision_translations;
rollback;
