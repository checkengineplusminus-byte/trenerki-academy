-- Privileged integration harness: synthetic QA work and reviewer decisions, always rolled back.
-- The optional private output contains paid learner material and test answer keys. Never commit it.
begin;
create temp table sja_path_capture(fixture jsonb) on commit drop;
-- Also verify 64 independent rejection conditions during the path. Return names and codes only for these checks.
create temp table rejection_cases(id int primary key,name text unique,expected text,actual text) on commit drop;
-- Compare the QA learner's entire row, including stored answers, not just
-- the next lesson. Refresh the baseline before each uninterrupted batch of
-- rejections. Never print a row, an answer key or an account identifier.
create temp table sja_baseline(actor uuid primary key, saved jsonb not null) on commit drop;
create function pg_temp.remember_progress(learner_id uuid) returns void language plpgsql as $capture$
begin
 insert into pg_temp.sja_baseline(actor,saved)
 select p.user_id,to_jsonb(p) from ta_norway_private.sja_pilot_progress p where p.user_id=learner_id
 on conflict(actor) do update set saved=excluded.saved;
 if not found then raise exception 'Missing learner state before rejection test'; end if;
end $capture$;
create function pg_temp.check_progress(label text) returns void language plpgsql as $compare$
declare unchanged boolean;
begin
 select b.saved=to_jsonb(p) into strict unchanged from pg_temp.sja_baseline b
 left join ta_norway_private.sja_pilot_progress p on p.user_id=b.actor;
 if unchanged is not true then raise exception 'Learner progress changed during %',label; end if;
end $compare$;
create function pg_temp.verify_case(i int,label text,r jsonb,expect text) returns void language plpgsql as $check$
begin
 if r->>'error' is distinct from expect then
  raise exception 'SJA case % failed (%) expected %',i,label,expect;
 end if;
 perform pg_temp.check_progress(label);
 insert into rejection_cases values(i,label,expect,r->>'error');
end $check$;
do $test$
declare
 learner uuid; reviewer uuid; lang text:=coalesce(nullif(current_setting('test.norway_locale',true),''),'pl');
 position int; stage int; number int; kind text; ends int[]:=array[3,5,8,11,15,20,25,30];
 state jsonb; task jsonb; material jsonb; send jsonb; reply jsonb; target jsonb; review jsonb;
 entry jsonb; steps jsonb:='[]'; book jsonb; grades jsonb; response jsonb; revised jsonb;
 first_draw jsonb; second_draw jsonb; failed jsonb; failed_read jsonb; passed jsonb; passed_read jsonb;
 answers jsonb; wrong jsonb; item jsonb; item_index int; record jsonb; pilot jsonb;
begin
 if lang not in ('pl','nb','en') then raise exception 'Unsupported QA locale';end if;
 select id into strict learner from auth.users where split_part(email,'@',1)='qa-preflight-1795788651405-b'
 and split_part(email,'@',2) in ('example.test','example.invalid') and deleted_at is null;
 select a.user_id into strict reviewer from public.ta_admins a join ta_norway_private.sja_pilot_reviewers r using(user_id) where a.role='owner' and r.active;
 if learner=reviewer or exists(select from public.ta_admins where user_id=learner)
 or exists(select from ta_norway_private.sja_pilot_progress where user_id=learner)
 or exists(select from ta_norway_private.sale_orders where user_id=learner) then raise exception 'QA fixture is in use; no records changed';end if;
 insert into ta_norway_private.sja_pilot_learners(user_id) values(learner) on conflict do nothing;
 insert into ta_norway_private.sale_orders(user_id,course_slug,locale,amount_ore,title,sale_mode,terms_version,state,paid_at,access_until)
 select learner,d.slug,lang,d.planned_price_ore,d.programme->'title'->>lang,'released','rollback-test','paid',now()-interval '1 minute',now()+interval '1 year'
 from ta_norway_private.course_drafts d where d.slug='no-sja-risikovurdering';
 perform set_config('request.jwt.claim.sub',learner::text,true);
 book:=public.ta_no_course_library('no-sja-risikovurdering',lang);
 if jsonb_array_length(book->'lessons')<>30 or jsonb_array_length(book->'stages')<>8 then raise exception 'Course outline incomplete';end if;
 reply:=public.ta_sja_pilot_v1(learner,'exam_start',lang,'{}');
 if reply->>'error' is distinct from 'exam_locked' then raise exception 'Early final unlocked';end if;
  perform pg_temp.remember_progress(learner);
  perform pg_temp.verify_case(1,'unknown action',public.ta_sja_pilot_v1(learner,'invalid',lang,'{}'),'invalid_action');
  perform pg_temp.verify_case(2,'invalid language',public.ta_sja_pilot_v1(learner,'state','xx','{}'),'invalid_input');
  perform pg_temp.verify_case(3,'missing identity',public.ta_sja_pilot_v1(null,'state',lang,'{}'),'invalid_input');
  perform pg_temp.verify_case(4,'payload not object',public.ta_sja_pilot_v1(learner,'state',lang,'[]'),'invalid_input');
  perform pg_temp.verify_case(5,'impossible payload size',public.ta_sja_pilot_v1(learner,'state',lang,jsonb_build_object('text',repeat('x',60001))),'invalid_input');
  perform pg_temp.verify_case(6,'lesson with missing number',public.ta_sja_pilot_v1(learner,'lesson',lang,'{}'),'invalid_lesson');
  perform pg_temp.verify_case(7,'fractional lesson number',public.ta_sja_pilot_v1(learner,'lesson',lang,'{"lesson":1.5}'),'invalid_lesson');
  perform pg_temp.verify_case(8,'zero lesson',public.ta_sja_pilot_v1(learner,'lesson',lang,'{"lesson":0}'),'lesson_locked');
  perform pg_temp.verify_case(9,'skip first lesson',public.ta_sja_pilot_v1(learner,'lesson',lang,'{"lesson":2}'),'lesson_locked');
  perform pg_temp.verify_case(10,'jump to project',public.ta_sja_pilot_v1(learner,'lesson',lang,'{"lesson":30}'),'lesson_locked');
  perform pg_temp.verify_case(11,'past end',public.ta_sja_pilot_v1(learner,'lesson',lang,'{"lesson":31}'),'lesson_locked');
  perform pg_temp.verify_case(12,'skip written submission',public.ta_sja_pilot_v1(learner,'submit_lesson',lang,'{"lesson":2}'),'lesson_locked');
  perform pg_temp.verify_case(13,'checkpoint zero',public.ta_sja_pilot_v1(learner,'checkpoint',lang,'{"stage":0}'),'invalid_stage');
  perform pg_temp.verify_case(14,'checkpoint nine',public.ta_sja_pilot_v1(learner,'checkpoint',lang,'{"stage":9}'),'invalid_stage');
  perform pg_temp.verify_case(15,'attempt early checkpoint',public.ta_sja_pilot_v1(learner,'checkpoint',lang,'{"stage":1}'),'checkpoint_locked');
  perform pg_temp.verify_case(16,'submit last checkpoint early',public.ta_sja_pilot_v1(learner,'submit_checkpoint',lang,'{"stage":8}'),'checkpoint_locked');
  perform pg_temp.verify_case(17,'early capstone',public.ta_sja_pilot_v1(learner,'submit_capstone',lang,'{}'),'capstone_locked');
  perform pg_temp.verify_case(18,'early final read',public.ta_sja_pilot_v1(learner,'exam_read',lang,'{}'),'exam_locked');
  perform pg_temp.verify_case(19,'early final submit',public.ta_sja_pilot_v1(learner,'exam_submit',lang,'{}'),'exam_locked');
  perform pg_temp.verify_case(20,'early final start',public.ta_sja_pilot_v1(learner,'exam_start',lang,'{}'),'exam_locked');
  perform pg_temp.verify_case(21,'learner review queue',public.ta_sja_pilot_v1(learner,'review_queue',lang,'{}'),'reviewer_required');
  perform pg_temp.verify_case(22,'learner review read',public.ta_sja_pilot_v1(learner,'review_read',lang,'{}'),'reviewer_required');
  perform pg_temp.verify_case(23,'learner grade',public.ta_sja_pilot_v1(learner,'review_decide',lang,'{}'),'reviewer_required');
  perform pg_temp.verify_case(24,'review own work',public.ta_sja_pilot_v1(reviewer,'review_read',lang,jsonb_build_object('user_id',reviewer)),'self_review_forbidden');
  perform pg_temp.verify_case(25,'review target absent',public.ta_sja_pilot_v1(reviewer,'review_read',lang,'{}'),'invalid_input');
 for position in 1..38 loop
  state:=public.ta_sja_pilot_v1(learner,'state',lang,'{}');
  stage:=(state->>'passedStage')::int+1;number:=(state->>'nextLesson')::int;
  if number>ends[stage] then
   kind:='checkpoint';number:=stage;
   task:=public.ta_sja_pilot_v1(learner,'checkpoint',lang,jsonb_build_object('stage',stage));
   if coalesce(jsonb_array_length(task->'stageQuestions'),0)<3 then raise exception 'Stage questions missing';end if;
   send:=jsonb_build_object('stage',stage,'answer','Synthetic reasoning for isolated state-transition QA; not evidence of learner competence.');
  else
   task:=public.ta_sja_pilot_v1(learner,'lesson',lang,jsonb_build_object('lesson',number));
   select l.material into strict material from ta_norway_private.lesson_drafts l where l.course_slug='no-sja-risikovurdering' and l.lesson_no=number and l.locale=lang;
   if task->'lesson'->>'title' is null then raise exception 'Lesson missing';end if;
   if number=30 then
    kind:='capstone';
    send:=jsonb_build_object('scenario',task->'lesson'->'assignedScenario'->'id','decision','hold','general',
     (select jsonb_object_agg(k,'Synthetic saved response for '||k) from unnest(array['scope','participants','uncertainty','stop','emergency'])k),
     'rows',(select jsonb_agg((select jsonb_object_agg(k,'Synthetic risk '||i||' '||k) from unnest(array['step','hazard','people','before','control','owner','verify','after'])k)) from generate_series(1,7)i));
   else
    kind:='lesson';
    send:=jsonb_build_object('lesson',number,'exercise','Synthetic independent exercise for lesson '||number||' in '||lang,
     'homework','Separate synthetic homework for lesson '||number||' in '||lang,
     'answer',case when jsonb_typeof(material#>'{assessment,options}')='array' then material#>'{assessment,correctOption}' else to_jsonb('Synthetic written check; no human learning assessment is claimed.'::text) end);
   end if;
  end if;
  entry:=jsonb_build_object('position',position,'kind',kind,'number',number,'stage',stage,'state',state,'task',task);
  if kind='lesson' and jsonb_typeof(material#>'{assessment,options}')='array' then
   -- Exercise every distractor before the correct retry. Keep the first
   -- rejection as the existing browser fixture and expose only a count.
   if jsonb_array_length(material#>'{assessment,options}')<>3
     or (material#>>'{assessment,correctOption}')::int not between 0 and 2
     or material#>>'{assessment,correctOption}' is null then raise exception 'Invalid choice set';end if;
   perform pg_temp.remember_progress(learner);
   for offset_no in 1..2 loop
    wrong:=jsonb_set(send,'{answer}',to_jsonb(mod((material#>>'{assessment,correctOption}')::int+offset_no,3)));
    reply:=public.ta_sja_pilot_v1(learner,'submit_lesson',lang,wrong);
    if reply->>'error' is distinct from 'self_check_incorrect' then raise exception 'Wrong lesson choice accepted';end if;
    if public.ta_sja_pilot_v1(learner,'state',lang,'{}')->>'nextLesson' is distinct from state->>'nextLesson'
      then raise exception 'Wrong lesson choice advanced';end if;
    perform pg_temp.check_progress('incorrect self-check');
    if offset_no=1 then entry:=entry||jsonb_build_object('wrong',jsonb_build_object('payload',wrong,'reply',reply));end if;
   end loop;
   entry:=entry||jsonb_build_object('rejectedOptions',2);
  elsif kind='checkpoint' then
   reply:=public.ta_sja_pilot_v1(learner,'submit_checkpoint',lang,send||jsonb_build_object('stageAnswers','{}'::jsonb));
   if reply#>>'{stageResult,passed}' is distinct from 'false' then raise exception 'Stage advanced without choices';end if;
   if public.ta_sja_pilot_v1(learner,'state',lang,'{}')->>'passedStage' is distinct from state->>'passedStage' then raise exception 'Failed stage advanced';end if;
   entry:=entry||jsonb_build_object('wrong',jsonb_build_object('payload',send||jsonb_build_object('stageAnswers','{}'::jsonb),'reply',reply));
   send:=send||jsonb_build_object('stageAnswers',(select jsonb_object_agg(l.lesson_no::text||'.'||c.i::text,md5(c.v->>'yes')) from ta_norway_private.lesson_drafts l
    cross join lateral jsonb_array_elements(coalesce(l.material->'studyChecks','[]'))with ordinality c(v,i)
    where l.course_slug='no-sja-risikovurdering' and l.locale=lang and exists(select from jsonb_array_elements(task->'stageQuestions')shown where shown->>'id'=l.lesson_no::text||'.'||c.i::text)));
  end if;
 if kind='lesson' and number=1 then
  perform pg_temp.remember_progress(learner);
  perform pg_temp.verify_case(26,'blank exercise',public.ta_sja_pilot_v1(learner,'submit_lesson',lang,send-'exercise'),'written_work_required');
  perform pg_temp.verify_case(27,'blank homework',public.ta_sja_pilot_v1(learner,'submit_lesson',lang,send-'homework'),'written_work_required');
  perform pg_temp.verify_case(28,'object exercise',public.ta_sja_pilot_v1(learner,'submit_lesson',lang,send||'{"exercise":{}}'::jsonb),'written_work_required');
  perform pg_temp.verify_case(29,'29 characters homework',public.ta_sja_pilot_v1(learner,'submit_lesson',lang,send||jsonb_build_object('homework',repeat('h',29))),'written_work_required');
  perform pg_temp.verify_case(30,'5001 characters exercise',public.ta_sja_pilot_v1(learner,'submit_lesson',lang,send||jsonb_build_object('exercise',repeat('e',5001))),'written_work_required');
  perform pg_temp.verify_case(31,'copied trimmed homework',public.ta_sja_pilot_v1(learner,'submit_lesson',lang,send||jsonb_build_object('homework','   '||(send->>'exercise')||'   ')),'distinct_work_required');
  perform pg_temp.verify_case(32,'skipped choice',public.ta_sja_pilot_v1(learner,'submit_lesson',lang,send-'answer'),'answer_required');
  perform pg_temp.verify_case(33,'text instead of number',public.ta_sja_pilot_v1(learner,'submit_lesson',lang,send||jsonb_build_object('answer',send->>'answer')),'answer_required');
  perform pg_temp.verify_case(34,'choice out of range',public.ta_sja_pilot_v1(learner,'submit_lesson',lang,send||'{"answer":98}'::jsonb),'self_check_incorrect');
 end if;
 if kind='lesson' and number=2 then
  perform pg_temp.remember_progress(learner);
  perform pg_temp.verify_case(35,'skipped free text',public.ta_sja_pilot_v1(learner,'submit_lesson',lang,send-'answer'),'answer_required');
  perform pg_temp.verify_case(36,'short free text',public.ta_sja_pilot_v1(learner,'submit_lesson',lang,send||jsonb_build_object('answer',repeat('a',14))),'answer_required');
  perform pg_temp.verify_case(37,'long free text',public.ta_sja_pilot_v1(learner,'submit_lesson',lang,send||jsonb_build_object('answer',repeat('a',2501))),'answer_required');
  perform pg_temp.verify_case(38,'selected number for free text',public.ta_sja_pilot_v1(learner,'submit_lesson',lang,send||'{"answer":1}'::jsonb),'answer_required');
  perform pg_temp.verify_case(39,'resubmit lesson one',public.ta_sja_pilot_v1(learner,'submit_lesson',lang,send||'{"lesson":1}'::jsonb),'lesson_locked');
 end if;
 if kind='checkpoint' and stage=1 then
  perform pg_temp.remember_progress(learner);
  perform pg_temp.verify_case(40,'open next stage without exam',public.ta_sja_pilot_v1(learner,'lesson',lang,'{"lesson":4}'),'checkpoint_required');
  perform pg_temp.verify_case(41,'skip checkpoint text',public.ta_sja_pilot_v1(learner,'submit_checkpoint',lang,send-'answer'),'written_work_required');
  perform pg_temp.verify_case(42,'short checkpoint text',public.ta_sja_pilot_v1(learner,'submit_checkpoint',lang,send||jsonb_build_object('answer',repeat('x',39))),'written_work_required');
  perform pg_temp.verify_case(43,'very long checkpoint text',public.ta_sja_pilot_v1(learner,'submit_checkpoint',lang,send||jsonb_build_object('answer',repeat('x',10001))),'written_work_required');
  perform pg_temp.verify_case(44,'skip to checkpoint two',public.ta_sja_pilot_v1(learner,'submit_checkpoint',lang,send||'{"stage":2}'::jsonb),'checkpoint_locked');
 end if;
 if kind='capstone' then
  perform pg_temp.remember_progress(learner);
  perform pg_temp.verify_case(45,'ordinary homework instead of project',public.ta_sja_pilot_v1(learner,'submit_lesson',lang,'{"lesson":30}'),'capstone_required');
  perform pg_temp.verify_case(46,'different scenario',public.ta_sja_pilot_v1(learner,'submit_capstone',lang,send-'scenario'),'scenario_or_decision_invalid');
  perform pg_temp.verify_case(47,'premature start decision',public.ta_sja_pilot_v1(learner,'submit_capstone',lang,send||'{"decision":"start"}'::jsonb),'scenario_or_decision_invalid');
  perform pg_temp.verify_case(48,'missing rows',public.ta_sja_pilot_v1(learner,'submit_capstone',lang,send-'rows'),'invalid_capstone');
  perform pg_temp.verify_case(49,'missing general part',public.ta_sja_pilot_v1(learner,'submit_capstone',lang,send-'general'),'invalid_capstone');
  perform pg_temp.verify_case(50,'four rows only',public.ta_sja_pilot_v1(learner,'submit_capstone',lang,jsonb_set(send,'{rows}',(send->'rows')-6-5-4)),'five_rows');
  perform pg_temp.verify_case(51,'over twelve rows',public.ta_sja_pilot_v1(learner,'submit_capstone',lang,jsonb_set(send,'{rows}',(send->'rows')||(send->'rows'))),'five_rows');
  perform pg_temp.verify_case(52,'no stop criteria',public.ta_sja_pilot_v1(learner,'submit_capstone',lang,send#-'{general,stop}'),'incomplete');
  perform pg_temp.verify_case(53,'no verification',public.ta_sja_pilot_v1(learner,'submit_capstone',lang,send#-'{rows,4,verify}'),'incomplete');
  perform pg_temp.verify_case(54,'missing responsible person',public.ta_sja_pilot_v1(learner,'submit_capstone',lang,send#-'{rows,0,owner}'),'incomplete');
  perform pg_temp.verify_case(55,'duplicate hazard across rows',public.ta_sja_pilot_v1(learner,'submit_capstone',lang,jsonb_set(send,'{rows,2,hazard}',send#>'{rows,1,hazard}')),'duplicate_hazards');
 end if;
  reply:=public.ta_sja_pilot_v1(learner,'submit_'||kind,lang,send);
  entry:=entry||jsonb_build_object('payload',send,'reply',reply);
  if kind='capstone' then
   if reply->>'status' is distinct from 'pending' then raise exception 'Capstone submission failed';end if;
  perform pg_temp.remember_progress(learner);
  perform pg_temp.verify_case(56,'send twice while pending',public.ta_sja_pilot_v1(learner,'submit_capstone',lang,send),'already_submitted');
  perform pg_temp.verify_case(57,'exam while review pending',public.ta_sja_pilot_v1(learner,'exam_start',lang,'{}'),'exam_locked');
   entry:=entry||jsonb_build_object('pendingTask',public.ta_sja_pilot_v1(learner,'lesson',lang,'{"lesson":30}'));
   target:=jsonb_build_object('kind','capstone','number',30,'user_id',learner);
   review:=public.ta_sja_pilot_v1(reviewer,'review_read',lang,target);
   response:=public.ta_sja_pilot_v1(reviewer,'review_decide',lang,target||jsonb_build_object('submissionId',review#>>'{submission,submissionId}','decision','revise','feedback','Synthetic correction request for QA only. Retain the seven saved risk rows.'));
   if response->>'status' is distinct from 'revise' then raise exception 'Synthetic revision failed';end if;
   revised:=public.ta_sja_pilot_v1(learner,'lesson',lang,'{"lesson":30}');
   if revised#>'{lesson,response,general}' is distinct from send->'general'
    or revised#>'{lesson,response,rows}' is distinct from send->'rows'
    or revised#>>'{lesson,response,decision}' is distinct from 'hold' then raise exception 'Saved capstone response not restored';end if;
   if revised#>'{lesson,response}' ?| array['reviewer','levels','reviewScore','submissionId'] then raise exception 'Private reviewer metadata leaked';end if;
   entry:=entry||jsonb_build_object('revisedTask',revised);
   response:=public.ta_sja_pilot_v1(learner,'submit_capstone',lang,send);
   review:=public.ta_sja_pilot_v1(reviewer,'review_read',lang,target);
   grades:=(select jsonb_object_agg(v->>'id',2) from jsonb_array_elements(review->'reviewMaterial'->'criteria')v);
   response:=public.ta_sja_pilot_v1(reviewer,'review_decide',lang,target||jsonb_build_object('submissionId',review#>>'{submission,submissionId}','levels',grades,'decision','accepted','feedback','Synthetic acceptance for rollback integration QA only. This is not a human expert review.'));
   if response->>'status' is distinct from 'accepted' then raise exception 'Synthetic acceptance failed';end if;
  elsif kind='checkpoint' then
   if reply->>'status' is distinct from 'passed' or reply#>>'{stageResult,passed}' is distinct from 'true' then raise exception 'Stage failed to advance';end if;
  else
   if reply->>'status' is distinct from 'submitted' or (reply->>'nextLesson')::int<>number+1 then raise exception 'Lesson failed to advance';end if;
   response:=public.ta_sja_pilot_v1(learner,'lesson',lang,jsonb_build_object('lesson',number));
   if response#>'{lesson,response,answer}' is distinct from send->'answer' or response#>>'{lesson,response,exercise}' is distinct from send->>'exercise' then raise exception 'Submitted answer missing';end if;
  end if;
  entry:=entry||jsonb_build_object('afterState',public.ta_sja_pilot_v1(learner,'state',lang,'{}'));
  steps:=steps||jsonb_build_array(entry);
 end loop;
  perform pg_temp.remember_progress(learner);
  perform pg_temp.verify_case(58,'read unstarted exam',public.ta_sja_pilot_v1(learner,'exam_read',lang,'{}'),'exam_not_started');
 first_draw:=public.ta_sja_pilot_v1(learner,'exam_start',lang,'{}');
 if jsonb_array_length(first_draw->'questions')<>16 or first_draw::text ~ 'correctOptionId|technicalReference|rubric' or first_draw?'review' then raise exception 'Invalid final draw';end if;
 if public.ta_sja_pilot_v1(learner,'exam_read',lang,'{}')->>'attempt' is distinct from first_draw->>'attempt' then raise exception 'Open final draw changed';end if;
 select jsonb_object_agg(q->>'id',q->'localized'->lang->'correctOptionId') into answers from ta_norway_private.sja_pilot_progress p cross join lateral jsonb_array_elements(p.exam->'items')q where p.user_id=learner;
  perform pg_temp.remember_progress(learner);
  perform pg_temp.verify_case(59,'wrong attempt',public.ta_sja_pilot_v1(learner,'exam_submit',lang,jsonb_build_object('attempt','old','answers',answers)),'attempt_closed');
  perform pg_temp.verify_case(60,'blank exam',public.ta_sja_pilot_v1(learner,'exam_submit',lang,jsonb_build_object('attempt',first_draw->'attempt')),'all_answers_required');
  perform pg_temp.verify_case(61,'15 exam answers',public.ta_sja_pilot_v1(learner,'exam_submit',lang,jsonb_build_object('attempt',first_draw->'attempt','answers',answers-(first_draw#>>'{questions,0,id}'))),'all_answers_required');
  perform pg_temp.verify_case(62,'17 exam answers',public.ta_sja_pilot_v1(learner,'exam_submit',lang,jsonb_build_object('attempt',first_draw->'attempt','answers',answers||jsonb_build_object('undefined','opt'))),'all_answers_required');
  perform pg_temp.verify_case(63,'option outside question',public.ta_sja_pilot_v1(learner,'exam_submit',lang,jsonb_build_object('attempt',first_draw->'attempt','answers',jsonb_set(answers,array[first_draw#>>'{questions,0,id}'],to_jsonb('unknown'::text)))),'invalid_answer');
 wrong:=answers;item_index:=0;
 for item in select value from jsonb_array_elements(first_draw->'questions') loop
  item_index:=item_index+1;
  if item_index<=4 then wrong:=jsonb_set(wrong,array[item->>'id'],(select o->'id' from jsonb_array_elements(item->'options')o where o->>'id'<>answers->>(item->>'id')limit 1));end if;
 end loop;
 failed:=public.ta_sja_pilot_v1(learner,'exam_submit',lang,jsonb_build_object('attempt',first_draw->'attempt','answers',wrong));
 if failed->>'status' is distinct from 'failed' or (failed->>'score')::int<>12 then raise exception 'Final 12/16 threshold';end if;
 failed_read:=public.ta_sja_pilot_v1(learner,'exam_read',lang,'{}');
 second_draw:=public.ta_sja_pilot_v1(learner,'exam_start',lang,'{}');
 select jsonb_object_agg(q->>'id',q->'localized'->lang->'correctOptionId') into answers from ta_norway_private.sja_pilot_progress p cross join lateral jsonb_array_elements(p.exam->'items')q where p.user_id=learner;
 item_index:=0;
 for item in select value from jsonb_array_elements(second_draw->'questions') loop
  item_index:=item_index+1;
  if item_index<=3 then answers:=jsonb_set(answers,array[item->>'id'],(select o->'id' from jsonb_array_elements(item->'options')o where o->>'id'<>answers->>(item->>'id')limit 1));end if;
 end loop;
 passed:=public.ta_sja_pilot_v1(learner,'exam_submit',lang,jsonb_build_object('attempt',second_draw->'attempt','answers',answers));
 if passed->>'status' is distinct from 'passed' or (passed->>'score')::int<>13 then raise exception 'Final 13/16 threshold';end if;
  perform pg_temp.remember_progress(learner);
  perform pg_temp.verify_case(64,'replay successful exam',public.ta_sja_pilot_v1(learner,'exam_submit',lang,jsonb_build_object('attempt',second_draw->'attempt','answers',answers)),'attempt_closed');
 passed_read:=public.ta_sja_pilot_v1(learner,'exam_read',lang,'{}');
 record:=public.ta_no_study_result('no-sja-risikovurdering',lang);pilot:=public.ta_no_pilot_record('no-sja-risikovurdering',lang);
 if record->>'type' is distinct from 'theory_completion' or (record->>'lessons')::int<>30 or (record->>'checkpoints')::int<>8 or (record->>'score')::int<>13
 or pilot->>'type' is distinct from 'pilot_result' then raise exception 'Completion document mismatch';end if;
 if (select count(*) from rejection_cases)<>64 then raise exception 'Incomplete SJA checks'; end if;
 insert into sja_path_capture values(jsonb_build_object('lang',lang,
  'negativeChecks',(select jsonb_agg(jsonb_build_object('id',id,'case',name,'result',actual) order by id) from rejection_cases),
  'book',book,'steps',steps,'final',jsonb_build_object(
  'first',jsonb_build_object('task',first_draw,'answers',wrong,'result',failed,'read',failed_read),
  'second',jsonb_build_object('task',second_draw,'answers',answers,'result',passed,'read',passed_read)),
  'document',record,'evidence','Synthetic QA from live functions in a rolled-back transaction; not blind learning, a real purchase or human approval.'));
end $test$;
select fixture from sja_path_capture;
rollback;
