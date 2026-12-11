-- Formative decisions from the actual stage; the final-exam bank remains separate.
create or replace function ta_norway_private.stage_quiz(p_course text,p_stage int,p_lang text,p_answers jsonb default null)
returns jsonb language sql stable set search_path='' as $$
 with available as (
  select l.lesson_no::text||'.'||c.i::text id,c.v->>'q' question,c.v->>'yes' correct,c.v->>'no' distractor,c.v->>'why' reason,l.lesson_no,c.i,(l.material->>'stage')::int origin_stage
  from ta_norway_private.lesson_drafts l cross join lateral jsonb_array_elements(coalesce(l.material->'studyChecks','[]')) with ordinality c(v,i)
  where l.course_slug=p_course and l.locale=p_lang and (l.material->>'stage')::int<=p_stage
 ), current_stage as (
  select * from available where origin_stage=p_stage
 ), earlier as (
  select * from available where origin_stage<p_stage
  order by md5(p_course||':'||p_stage::text||':'||id)
  limit (select greatest(3-count(*),0) from current_stage)
 ), items as (
  select * from current_stage union all select * from earlier
 ), assessed as (
  select *,md5(correct)=coalesce(p_answers->>id,'') as matched from items
 )
 select case when p_answers is null then coalesce(jsonb_agg(jsonb_build_object('id',id,'question',question,'sourceStage',origin_stage,'options',
   (select jsonb_agg(jsonb_build_object('id',md5(label),'text',label) order by md5(id||label)) from unnest(array[correct,distractor]) label))
   order by (origin_stage=p_stage) desc,lesson_no,i),'[]'::jsonb)
 else jsonb_build_object('passed',count(*)>=3 and count(*)=count(*) filter(where matched)
   and count(*)=(select count(*) from jsonb_object_keys(case when jsonb_typeof(p_answers)='object' then p_answers else '{}' end)),
   'score',count(*) filter(where matched),'total',count(*),'feedback',coalesce(jsonb_agg(jsonb_build_object('id',id,'why',reason)
   order by lesson_no,i) filter(where not matched),'[]'::jsonb)) end from assessed;
$$;
revoke all on function ta_norway_private.stage_quiz(text,int,text,jsonb) from public,anon,authenticated;

do $migration$
declare definition text; edits text[][]; edit text[];
begin
 definition:=pg_get_functiondef('public.ta_sja_pilot_v1(uuid,text,text,jsonb)'::regprocedure);
 edits:=array[
  array[$a$'task',cp->'localized'->p_locale->'task','status'$a$,$b$'task',cp->'localized'->p_locale->'task','stageQuestions',ta_norway_private.stage_quiz('no-sja-risikovurdering',stage_no,p_locale),'stageResult',p.checkpoints->stage_no::text->'stageResult','response',jsonb_build_object('answer',p.checkpoints->stage_no::text->>'answer'),'status'$b$],
  array[$a$'status',p.checkpoints->stage_no::text->>'status','feedback'$a$,$b$'status',case when p.checkpoints->stage_no::text->>'status'='pending' then 'open' else p.checkpoints->stage_no::text->>'status' end,'feedback'$b$],
  array[$a$if p.checkpoints->stage_no::text->>'status' in ('pending','accepted')$a$,$b$if p.checkpoints->stage_no::text->>'status' in ('passed','accepted')$b$],
  array[$a$   update ta_norway_private.sja_pilot_progress set checkpoints=jsonb_set(checkpoints,array[stage_no::text],jsonb_build_object('status','pending'$a$,
        $b$   item:=ta_norway_private.stage_quiz('no-sja-risikovurdering',stage_no,p_locale,coalesce(p_payload->'stageAnswers','{}'));
   if (item->>'passed')::boolean is not true then return jsonb_build_object('ok',true,'stageResult',item);end if;
   update ta_norway_private.sja_pilot_progress set passed_stage=stage_no,checkpoints=jsonb_set(checkpoints,array[stage_no::text],jsonb_build_object('stageResult',item,'stageAnswers',p_payload->'stageAnswers','status','passed'$b$],
  array[$a$'bankVersion',bank->>'version'),true),updated_at=now() where user_id=target;
   return jsonb_build_object('ok',true,'status','pending');$a$,$b$'bankVersion',bank->>'version'),true),updated_at=now() where user_id=target;
   return jsonb_build_object('ok',true,'status','passed','stageResult',item);$b$]
 ];
 foreach edit slice 1 in array edits loop
  if strpos(definition,edit[1])=0 then raise exception 'Unexpected SJA checkpoint';end if;
  definition:=replace(definition,edit[1],edit[2]);
 end loop;
 execute definition;
 definition:=pg_get_functiondef('ta_norway_private.study(text,text,text,uuid,jsonb)'::regprocedure);
 edits:=array[
  array[$a$if kind='checkpoint' and s=8 and p_course='no-hms-for-ledere' then$a$,$b$if kind='checkpoint' and s=8 and p_course='no-hms-for-ledere' and work#>>'{caseAssessment,status}' is distinct from 'accepted' then$b$],
  array[$a$if cap is not null then work:=work||jsonb_build_object('caseMarks',p_arg->'caseMarks','caseScore',cumulative);end if;$a$,
   $b$if cap is not null then
      work:=work||jsonb_build_object('caseMarks',p_arg->'caseMarks','caseScore',cumulative);
      if p_arg->>'decision'='accepted' then
       work:=work||jsonb_build_object('caseAssessment',work,'status','case_reviewed');
       update ta_norway_private.study_work set portfolio=jsonb_set(portfolio,array[w.position::text],work),revision=gen_random_uuid() where user_id=target and course_slug=p_course;
       return jsonb_build_object('status','accepted');
      end if;
     end if;$b$],
  array[$a$if work->>'status'='pending' then raise exception 'awaiting_review';$a$,$b$if work->>'status'='pending' and (kind<>'checkpoint' or cap is not null) then raise exception 'awaiting_review';$b$],
  array[$a$if kind='checkpoint' then work:=work||jsonb_build_object('assignedCheckpoint',mat); end if;$a$,
        $b$if kind='checkpoint' then
      if cap is null then
      r:=ta_norway_private.stage_quiz(p_course,s,p_lang,coalesce(p_arg->'stageAnswers','{}'));
      if (r->>'passed')::boolean is not true then return jsonb_build_object('stageResult',r);end if;
      work:=work||jsonb_build_object('assignedCheckpoint',mat,'stageResult',r,'stageAnswers',p_arg->'stageAnswers','status','passed','caseAssessment',w.portfolio->w.position::text->'caseAssessment');
      else work:=work||jsonb_build_object('assignedCheckpoint',mat);end if;
     end if;$b$],
  array[$a$position=w.position+case when kind='lesson' then 1 else 0 end$a$,$b$position=w.position+case when kind='lesson' or work->>'status'='passed' then 1 else 0 end$b$],
  array[$a$return jsonb_build_object('status',work->'status','selfCheckFeedback'$a$,$b$return jsonb_build_object('status',work->'status','stageResult',work->'stageResult','selfCheckFeedback'$b$],
  array[$a$'status',coalesce(work->>'status','open'),'feedback'$a$,
        $b$'stageQuestions',case when kind='checkpoint' and cap is null then ta_norway_private.stage_quiz(p_course,s,p_lang) end,'stageResult',work->'stageResult',
     'status',case when kind='checkpoint' and cap is null and work->>'status' in ('pending','case_reviewed') then 'open' else coalesce(work->>'status','open') end,'feedback'$b$]
 ];
 foreach edit slice 1 in array edits loop
  if strpos(definition,edit[1])=0 then raise exception 'Unexpected course checkpoint';end if;
  definition:=replace(definition,edit[1],edit[2]);
 end loop;
 execute definition;
 definition:=pg_get_functiondef('ta_norway_private.participant_pilot_record(text,text,uuid)'::regprocedure);
 edits:=array[
  array[$a$jsonb_each(p.checkpoints) x where x.value->>'status'='accepted'$a$,
   $b$jsonb_each(p.checkpoints) x where x.value->>'status'='accepted' or (x.value->>'status'='passed' and x.value#>>'{stageResult,passed}'='true')$b$],
  array[$a$x.value->>'kind'='checkpoint' and x.value->>'status'='accepted'$a$,
   $b$x.value->>'kind'='checkpoint' and (x.value->>'status'='accepted' or (x.value->>'status'='passed' and x.value#>>'{stageResult,passed}'='true'
    and (p_course<>'no-hms-for-ledere' or x.value->>'number'<>'8' or x.value#>>'{caseAssessment,status}'='accepted')))$b$]
 ];
 foreach edit slice 1 in array edits loop
  if strpos(definition,edit[1])=0 then raise exception 'Unexpected completion counters';end if;
  definition:=replace(definition,edit[1],edit[2]);
 end loop;
 execute definition;
end $migration$;
