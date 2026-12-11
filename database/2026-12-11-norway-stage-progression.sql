-- Preserve participant submissions. Written work is reviewed together at each stage.
do $migration$
declare
 definition text;
 edits text[][] := array[
  array[$a$submission:=jsonb_build_object('status','pending','submissionId',gen_random_uuid(),'locale',p_locale,'exercise'$a$,
        $b$submission:=jsonb_build_object('status','submitted','submissionId',gen_random_uuid(),'locale',p_locale,'exercise'$b$],
  array[$a$set lessons=jsonb_set(lessons,array[n::text],submission,true),updated_at=now()$a$,
        $b$set lessons=jsonb_set(lessons,array[n::text],submission,true),next_lesson=n+1,updated_at=now()$b$],
  array[$a$'status','pending','nextLesson',p.next_lesson,'selfCheckFeedback'$a$,
        $b$'status','submitted','nextLesson',n+1,'selfCheckFeedback'$b$],
  array[$a$into item from jsonb_array_elements(bank->'checkpoints') j where (j->>'stage')::int=stage_no;$a$,
        $b$into item from jsonb_array_elements(bank->'checkpoints') j where (j->>'stage')::int=stage_no;
       item:=item||jsonb_build_object('stageWork',(select coalesce(jsonb_agg(jsonb_build_object(
        'number',l.lesson_no,'title',l.material->>'title','exercise',w.value->>'exercise','homework',w.value->>'homework',
        'question',l.material#>>'{assessment,question}','answer',case when jsonb_typeof(w.value->'answer')='number'
          then l.material->'assessment'->'options'->>((w.value->>'answer')::int) else w.value->>'answer' end)
        order by l.lesson_no),'[]'::jsonb)
        from jsonb_each(p.lessons) w join ta_norway_private.lesson_drafts l on l.course_slug='no-sja-risikovurdering'
          and l.locale=w.value->>'locale' and l.lesson_no=w.key::int where (l.material->>'stage')::int=stage_no));$b$]
 ];
 edit text[];
begin
 definition:=pg_get_functiondef('public.ta_sja_pilot_v1(uuid,text,text,jsonb)'::regprocedure);
 foreach edit slice 1 in array edits loop
  if strpos(definition,edit[1])=0 then raise exception 'Unexpected SJA definition'; end if;
  definition:=replace(definition,edit[1],edit[2]);
 end loop;
 execute definition;
 definition:=pg_get_functiondef('ta_norway_private.participant_pilot_record(text,text,uuid)'::regprocedure);
 if strpos(definition,$a$jsonb_each(p.lessons) x where x.value->>'status'='accepted'$a$)=0 then raise exception 'Unexpected participant record'; end if;
 execute replace(definition,$a$jsonb_each(p.lessons) x where x.value->>'status'='accepted'$a$,$b$jsonb_each(p.lessons) x where x.value->>'status' in ('accepted','submitted')$b$);
 definition:=pg_get_functiondef('ta_norway_private.course_library(text,text)'::regprocedure);
 if strpos(definition,$a$'source',l.material->>'source','photoCount'$a$)=0 then raise exception 'Unexpected course library'; end if;
 execute replace(definition,$a$'source',l.material->>'source','photoCount'$a$,$b$'source',l.material->>'source','illustration',l.material->'illustration','photoCount'$b$);
end $migration$;

-- Apply the new progression to previously validated, pending ordinary work only.
update ta_norway_private.sja_pilot_progress
set lessons=jsonb_set(lessons,array[next_lesson::text,'status'],'"submitted"'),next_lesson=next_lesson+1,updated_at=now()
where next_lesson between 1 and 29 and lessons->next_lesson::text->>'status'='pending'
 and lessons->next_lesson::text->>'submissionId' is not null;
