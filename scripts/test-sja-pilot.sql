-- Privileged rollback-only integration test. Run in an empty pilot or isolated staging project.
begin;
do $test$
declare u uuid; v jsonb; w jsonb; a jsonb; sc text;
begin
 select user_id into strict u from public.ta_admins where role='owner';
 if exists(select 1 from ta_norway_private.sja_pilot_progress where user_id=u) then raise exception 'Owner has existing pilot progress: use staging'; end if;
 if has_function_privilege('anon','public.ta_sja_pilot_v1(uuid,text,text,jsonb)','EXECUTE') or has_function_privilege('authenticated','public.ta_sja_pilot_v1(uuid,text,text,jsonb)','EXECUTE') or not has_function_privilege('service_role','public.ta_sja_pilot_v1(uuid,text,text,jsonb)','EXECUTE') then raise exception 'RPC grants'; end if;
 v:=public.ta_sja_pilot_v1(gen_random_uuid(),'state','nb','{}'); if v->>'error' is distinct from 'preview_only' then raise exception 'nonowner'; end if;
 v:=public.ta_sja_pilot_v1(u,'bogus','nb','{}'); if v->>'error' is distinct from 'invalid_action' then raise exception 'unknown action'; end if;
 v:=public.ta_sja_pilot_v1(u,'state','xx','{}'); if v->>'error' is distinct from 'invalid_input' then raise exception 'locale'; end if;
 v:=public.ta_sja_pilot_v1(u,'state','nb','{}'); w:=public.ta_sja_pilot_v1(u,'state','pl','{}');
 if v->>'nextLesson' is distinct from '1' or v is distinct from w then raise exception 'initial state or locale'; end if;
 v:=public.ta_sja_pilot_v1(u,'lesson','nb','{"lesson":1}'); if v->>'ok' is distinct from 'true' or v::text ~ '"(correctOption|answer|criteria|capstone|correctOptionId)"\s*:' then raise exception 'lesson privacy'; end if;
 v:=public.ta_sja_pilot_v1(u,'lesson','en','{"lesson":2}'); if v->>'error' is distinct from 'lesson_locked' then raise exception 'skip'; end if;
 v:=public.ta_sja_pilot_v1(u,'submit_lesson','pl','{"lesson":1,"exercise":"x","homework":"x"}'); if v->>'error' is distinct from 'written_work_required' then raise exception 'missing work'; end if;
 v:=public.ta_sja_pilot_v1(u,'submit_lesson','pl','{"lesson":1,"exercise":{"x":"Malformed object must not pass string validation."},"homework":"Synthetic independent homework test only."}'); if v->>'error' is distinct from 'written_work_required' then raise exception 'wrong type'; end if;
 v:=public.ta_sja_pilot_v1(u,'checkpoint','en','{"stage":1}'); if v->>'error' is distinct from 'checkpoint_locked' then raise exception 'early checkpoint'; end if;
 v:=public.ta_sja_pilot_v1(u,'submit_capstone','pl','{}'); if v->>'error' is distinct from 'capstone_locked' then raise exception 'early capstone'; end if;
 v:=public.ta_sja_pilot_v1(u,'exam_start','nb','{}'); if v->>'error' is distinct from 'exam_locked' then raise exception 'early exam'; end if;
 v:=public.ta_sja_pilot_v1(gen_random_uuid(),'review_queue','nb','{}'); if v->>'error' is distinct from 'reviewer_required' then raise exception 'reviewer role'; end if;
 select material->'assessment'->'correctOption' into a from ta_norway_private.lesson_drafts where course_slug='no-sja-risikovurdering' and lesson_no=1 and locale='nb';
 v:=public.ta_sja_pilot_v1(u,'submit_lesson','nb',jsonb_build_object('lesson',1,'exercise','Synthetic written practice for rollback test only.','homework','Separate synthetic written homework for rollback test only.','answer',a));
 if v->>'status' is distinct from 'submitted' or v->>'nextLesson' is distinct from '2' then raise exception 'pending submission'; end if;
 if (select lessons->'1'->>'submissionId' from ta_norway_private.sja_pilot_progress where user_id=u) is null then raise exception 'submission ID'; end if;
 v:=public.ta_sja_pilot_v1(u,'submit_lesson','nb','{"lesson":1}'); if v->>'error' is distinct from 'lesson_locked' then raise exception 'duplicate'; end if;
 insert into ta_norway_private.sja_pilot_reviewers(user_id) values(u) on conflict(user_id) do update set active=true;
 v:=public.ta_sja_pilot_v1(u,'review_read','nb',jsonb_build_object('user_id',u,'kind','lesson','number',1)); if v->>'error' is distinct from 'self_review_forbidden' then raise exception 'self review'; end if;
 -- Simulated prior approvals only inside rollback, not expert approval.
 update ta_norway_private.sja_pilot_progress set next_lesson=4,passed_stage=0 where user_id=u;
 v:=public.ta_sja_pilot_v1(u,'lesson','pl','{"lesson":4}'); if v->>'error' is distinct from 'checkpoint_required' then raise exception 'checkpoint skip'; end if;
 v:=public.ta_sja_pilot_v1(u,'checkpoint','pl','{"stage":1}'); if v->>'ok' is distinct from 'true' or v?'rubric' then raise exception 'checkpoint privacy'; end if;
 v:=public.ta_sja_pilot_v1(u,'submit_checkpoint','pl',jsonb_build_object('stage',1,'answer','Synthetic written checkpoint only for a rollback integration test.','stageAnswers',(select jsonb_object_agg(l.lesson_no::text||'.'||item.i::text,md5(item.v->>'yes')) from ta_norway_private.lesson_drafts l
     cross join lateral jsonb_array_elements(coalesce(l.material->'studyChecks','[]')) with ordinality item(v,i)
     where l.course_slug='no-sja-risikovurdering' and l.locale='pl' and (l.material->>'stage')::int=1))); if v->>'status' is distinct from 'passed' then raise exception 'checkpoint submission'; end if;
 update ta_norway_private.sja_pilot_progress set next_lesson=30,passed_stage=7 where user_id=u;
 v:=public.ta_sja_pilot_v1(u,'lesson','nb','{"lesson":30}'); w:=public.ta_sja_pilot_v1(u,'lesson','pl','{"lesson":30}');
 sc:=v->'lesson'->'assignedScenario'->>'id'; if sc is null or sc is distinct from w->'lesson'->'assignedScenario'->>'id' then raise exception 'scenario stability'; end if;
 if v::text ~ '"(criteria|correctOptionId|answer)"\s*:' then raise exception 'capstone leak'; end if;
 v:=public.ta_sja_pilot_v1(u,'submit_capstone','pl',jsonb_build_object('scenario',sc,'decision','start')); if v->>'error' is distinct from 'scenario_or_decision_invalid' then raise exception 'unsafe start'; end if;
 v:=public.ta_sja_pilot_v1(u,'submit_capstone','pl',jsonb_build_object('scenario',sc,'decision','hold','rows','[]'::jsonb,'general','{}'::jsonb)); if v->>'error' is distinct from 'five_rows' then raise exception 'missing rows'; end if;
 update ta_norway_private.sja_pilot_progress set next_lesson=31,passed_stage=8,capstone='{"status":"accepted"}'::jsonb where user_id=u;
 v:=public.ta_sja_pilot_v1(u,'exam_start','nb','{}'); if v->>'status' is distinct from 'open' or jsonb_array_length(v->'questions')<>16 then raise exception 'exam creation'; end if;
 if v::text ~ '"(correctOptionId|feedback|localized|optionOrder|answers)"\s*:' then raise exception 'exam leak'; end if;
 w:=public.ta_sja_pilot_v1(u,'exam_read','pl','{}'); if w->>'attempt' is distinct from v->>'attempt' then raise exception 'attempt stability'; end if;
 if (select array_agg(j->>'id' order by ord) from jsonb_array_elements(v->'questions') with ordinality x(j,ord)) is distinct from (select array_agg(j->>'id' order by ord) from jsonb_array_elements(w->'questions') with ordinality x(j,ord)) then raise exception 'question stability'; end if;
 if (select count(distinct j->>'stage') from jsonb_array_elements(v->'questions') j)<>8 then raise exception 'stratification'; end if;
 v:=public.ta_sja_pilot_v1(u,'exam_submit','pl',jsonb_build_object('attempt',w->>'attempt','answers','{}'::jsonb)); if v->>'error' is distinct from 'all_answers_required' then raise exception 'incomplete exam'; end if;
 select jsonb_object_agg(j->>'id',j->'localized'->'nb'->>'correctOptionId') into a from ta_norway_private.sja_pilot_progress p cross join lateral jsonb_array_elements(p.exam->'items') j where p.user_id=u;
 v:=public.ta_sja_pilot_v1(u,'exam_submit','en',jsonb_build_object('attempt',w->>'attempt','answers',a)); if v->>'status' is distinct from 'passed' or v->>'score' is distinct from '16' or v->>'certificateEligible' is distinct from 'false' then raise exception 'exam score'; end if;
 v:=public.ta_sja_pilot_v1(u,'exam_submit','en',jsonb_build_object('attempt',w->>'attempt','answers',a)); if v->>'error' is distinct from 'attempt_closed' then raise exception 'replay'; end if;
end $test$;
rollback;
select 'Pilot integration transaction passed' as result,(select count(*) from ta_norway_private.sja_pilot_progress) as persistent_pilot_rows,(select count(*) from ta_norway_private.sja_pilot_reviewers) as persistent_reviewers;
