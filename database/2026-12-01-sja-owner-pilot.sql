-- SJA owner-only pilot; mirror of deployed sja_owner_pilot_v1 and submission_integrity_v2.
-- Requires existing Norway private draft tables.
create table if not exists ta_norway_private.sja_pilot_progress (
 user_id uuid primary key references auth.users(id) on delete cascade,
 next_lesson integer not null default 1 check(next_lesson between 1 and 31),
 passed_stage integer not null default 0 check(passed_stage between 0 and 8),
 scenario_id text, lessons jsonb not null default '{}'::jsonb,
 checkpoints jsonb not null default '{}'::jsonb, capstone jsonb, exam jsonb,
 updated_at timestamptz not null default now()
);
create table if not exists ta_norway_private.sja_pilot_reviewers (
 user_id uuid primary key references auth.users(id) on delete cascade,
 appointed_at timestamptz not null default now(), active boolean not null default true
);
alter table ta_norway_private.sja_pilot_progress enable row level security;
alter table ta_norway_private.sja_pilot_reviewers enable row level security;
revoke all on ta_norway_private.sja_pilot_progress,ta_norway_private.sja_pilot_reviewers from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.ta_sja_pilot_v1(p_actor uuid, p_action text, p_locale text, p_payload jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 p ta_norway_private.sja_pilot_progress%rowtype;
 m jsonb; bank jsonb; cp jsonb; item jsonb; exam_items jsonb; visible_items jsonb;
 actor_owner boolean; actor_reviewer boolean; target uuid; n integer; stage_no integer;
 expected_stage integer; last_no integer; stage_ends integer[]:=array[3,5,8,11,15,20,25,30];
 submission jsonb; review_kind text; review_status text; comment_text text;
 q jsonb; row_item jsonb; idx integer; key text; score numeric; ok boolean;
 scenario jsonb; scenario_key text; answers jsonb; option_id text; count_items integer;
begin
 if p_action is null or p_action not in ('state','lesson','submit_lesson','checkpoint','submit_checkpoint','submit_capstone','review_queue','review_read','review_decide','exam_start','exam_read','exam_submit') then return jsonb_build_object('error','invalid_action'); end if;
 if p_actor is null or p_locale is null or p_locale not in ('nb','pl','en') or p_action is null or jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text)>60000 then return jsonb_build_object('error','invalid_input'); end if;
 select exists(select 1 from public.ta_admins where user_id=p_actor and role='owner') into actor_owner;
 select exists(select 1 from ta_norway_private.sja_pilot_reviewers where user_id=p_actor and active) into actor_reviewer;
 if p_action in ('review_queue','review_read','review_decide') then
   if not actor_reviewer then return jsonb_build_object('error','reviewer_required'); end if;
   if p_action='review_queue' then
     return jsonb_build_object('ok',true,'items',coalesce((select jsonb_agg(jsonb_build_object('user_id',v.user_id,'next_lesson',v.next_lesson,'passed_stage',v.passed_stage)) from (select user_id,next_lesson,passed_stage from ta_norway_private.sja_pilot_progress where user_id<>p_actor and (exists(select 1 from jsonb_each(lessons) a where a.value->>'status'='pending') or exists(select 1 from jsonb_each(checkpoints) a where a.value->>'status'='pending') or capstone->>'status'='pending') order by updated_at limit 50) v),'[]'::jsonb));
   end if;
   if coalesce(p_payload->>'user_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return jsonb_build_object('error','invalid_input'); end if;
   target:=(p_payload->>'user_id')::uuid;
   if target=p_actor then return jsonb_build_object('error','self_review_forbidden'); end if;
 else
   if not actor_owner then return jsonb_build_object('error','preview_only'); end if;
   target:=p_actor;
 end if;
 select programme->'protectedAssessmentDraft' into bank from ta_norway_private.course_drafts where slug='no-sja-risikovurdering' and status='draft' and programme->>'published'='false';
 if bank is null then return jsonb_build_object('error','pilot_unavailable'); end if;
 if p_action not in ('review_read','review_decide') then
   insert into ta_norway_private.sja_pilot_progress(user_id) values(target) on conflict do nothing;
 end if;
 select * into p from ta_norway_private.sja_pilot_progress where user_id=target for update;
 if not found then return jsonb_build_object('error','not_found'); end if;

 if p_action='state' then
   return jsonb_build_object('ok',true,'pilotOnly',true,'certificateEligible',false,'nextLesson',p.next_lesson,'passedStage',p.passed_stage,
    'lessonStatuses',coalesce((select jsonb_object_agg(a.key,a.value->>'status') from jsonb_each(p.lessons) a),'{}'::jsonb),
    'checkpointStatuses',coalesce((select jsonb_object_agg(a.key,a.value->>'status') from jsonb_each(p.checkpoints) a),'{}'::jsonb),
    'capstoneStatus',p.capstone->>'status','examStatus',p.exam->>'status','examScore',p.exam->'score');
 end if;

 if p_action in ('lesson','submit_lesson') then
   if coalesce(p_payload->>'lesson','') !~ '^[0-9]{1,2}$' then return jsonb_build_object('error','invalid_lesson'); end if;
   n:=(p_payload->>'lesson')::int;
   if n<1 or n>30 or n>p.next_lesson then return jsonb_build_object('error','lesson_locked'); end if;
   select material into m from ta_norway_private.lesson_drafts where course_slug='no-sja-risikovurdering' and lesson_no=n and locale=p_locale and status='draft';
   if m is null then return jsonb_build_object('error','lesson_unavailable'); end if;
   stage_no:=(m->>'stage')::int;
   if stage_no>p.passed_stage+1 then return jsonb_build_object('error','checkpoint_required'); end if;
   if p_action='lesson' then
     -- Whitelist learner-facing fields. Never return full material or private grading rubric/answer.
     item:=jsonb_build_object('number',n,'stage',stage_no,'title',m->'title','goal',m->'goal','body',m->'body','scenario',m->'scenario','exercise',m->'exercise','homework',m->'homework','tips',m->'tips','curiosity',m->'curiosity','commonMistakes',m->'commonMistakes','illustration',m->'illustration','estimatedMinutes',m->'estimatedMinutes','question',m->'assessment'->'question','options',m->'assessment'->'options','submissionStatus',p.lessons->n::text->>'status','feedback',p.lessons->n::text->>'feedback');
     if n=30 then
       if p.scenario_id is null then
         select s->>'id' into scenario_key from jsonb_array_elements(m->'capstone'->'scenarios') s order by random() limit 1;
         if scenario_key is null then return jsonb_build_object('error','scenario_unavailable'); end if;
         update ta_norway_private.sja_pilot_progress set scenario_id=scenario_key,updated_at=now() where user_id=target;
         p.scenario_id:=scenario_key;
       end if;
       select s into scenario from jsonb_array_elements(m->'capstone'->'scenarios') s where s->>'id'=p.scenario_id;
       if scenario is null then return jsonb_build_object('error','scenario_unavailable'); end if;
       item:=item||jsonb_build_object('assignedScenario',scenario,'fields',m->'capstone'->'fields','minimumRiskRows',5,'capstoneStatus',p.capstone->>'status','capstoneFeedback',p.capstone->>'feedback');
     end if;
     return jsonb_build_object('ok',true,'pilotOnly',true,'lesson',item);
   end if;
   if n=30 then return jsonb_build_object('error','capstone_required'); end if;
   if n<>p.next_lesson then return jsonb_build_object('error','lesson_locked'); end if;
   if p.lessons->n::text->>'status' in ('pending','accepted') then return jsonb_build_object('error','already_submitted'); end if;
   if jsonb_typeof(p_payload->'exercise') is distinct from 'string' or jsonb_typeof(p_payload->'homework') is distinct from 'string' or char_length(btrim(coalesce(p_payload->>'exercise',''))) not between 30 and 5000 or char_length(btrim(coalesce(p_payload->>'homework',''))) not between 30 and 5000 then return jsonb_build_object('error','written_work_required'); end if;
   if btrim(p_payload->>'exercise')=btrim(p_payload->>'homework') then return jsonb_build_object('error','distinct_work_required'); end if;
   if jsonb_typeof(m->'assessment'->'options')='array' then
     if jsonb_typeof(p_payload->'answer') is distinct from 'number' or coalesce(p_payload->>'answer','') !~ '^[0-9]{1,2}$' then return jsonb_build_object('error','answer_required'); end if;
     if (p_payload->>'answer')::int is distinct from (m->'assessment'->>'correctOption')::int then return jsonb_build_object('error','self_check_incorrect'); end if;
   elsif jsonb_typeof(p_payload->'answer') is distinct from 'string' or char_length(btrim(coalesce(p_payload->>'answer',''))) not between 15 and 2500 then return jsonb_build_object('error','answer_required');
   end if;
   submission:=jsonb_build_object('status','pending','submissionId',gen_random_uuid(),'locale',p_locale,'exercise',p_payload->>'exercise','homework',p_payload->>'homework','answer',p_payload->'answer','submittedAt',now(),'materialVersion',m->>'editorialVersion');
   update ta_norway_private.sja_pilot_progress set lessons=jsonb_set(lessons,array[n::text],submission,true),updated_at=now() where user_id=target;
   return jsonb_build_object('ok',true,'status','pending','nextLesson',p.next_lesson);
 end if;

 if p_action in ('checkpoint','submit_checkpoint') then
   if coalesce(p_payload->>'stage','') !~ '^[1-8]$' then return jsonb_build_object('error','invalid_stage'); end if;
   stage_no:=(p_payload->>'stage')::int;
   if stage_no<>p.passed_stage+1 or p.next_lesson<=stage_ends[stage_no] then return jsonb_build_object('error','checkpoint_locked'); end if;
   select j into cp from jsonb_array_elements(bank->'checkpoints') j where (j->>'stage')::int=stage_no;
   if cp is null then return jsonb_build_object('error','checkpoint_unavailable'); end if;
   if p_action='checkpoint' then return jsonb_build_object('ok',true,'stage',stage_no,'task',cp->'localized'->p_locale->'task','status',p.checkpoints->stage_no::text->>'status','feedback',p.checkpoints->stage_no::text->>'feedback'); end if;
   if p.checkpoints->stage_no::text->>'status' in ('pending','accepted') then return jsonb_build_object('error','already_submitted'); end if;
   if jsonb_typeof(p_payload->'answer') is distinct from 'string' or char_length(btrim(coalesce(p_payload->>'answer',''))) not between 40 and 10000 then return jsonb_build_object('error','written_work_required'); end if;
   update ta_norway_private.sja_pilot_progress set checkpoints=jsonb_set(checkpoints,array[stage_no::text],jsonb_build_object('status','pending','submissionId',gen_random_uuid(),'locale',p_locale,'answer',p_payload->>'answer','submittedAt',now(),'bankVersion',bank->>'version'),true),updated_at=now() where user_id=target;
   return jsonb_build_object('ok',true,'status','pending');
 end if;

 if p_action='submit_capstone' then
   if p.next_lesson<>30 or p.passed_stage<>7 or p.scenario_id is null then return jsonb_build_object('error','capstone_locked'); end if;
   if p.capstone->>'status' in ('pending','accepted') then return jsonb_build_object('error','already_submitted'); end if;
   if p_payload->>'scenario' is distinct from p.scenario_id or p_payload->>'decision' is distinct from 'hold' then return jsonb_build_object('error','scenario_or_decision_invalid'); end if;
   if jsonb_typeof(p_payload->'rows') is distinct from 'array' or jsonb_typeof(p_payload->'general') is distinct from 'object' then return jsonb_build_object('error','invalid_capstone'); end if;
   if jsonb_array_length(p_payload->'rows') not between 5 and 12 then return jsonb_build_object('error','five_rows'); end if;
   foreach key in array array['scope','participants','uncertainty','stop','emergency'] loop
     if jsonb_typeof(p_payload->'general'->key) is distinct from 'string' or char_length(btrim(coalesce(p_payload->'general'->>key,''))) not between 12 and 650 then return jsonb_build_object('error','incomplete','field',key); end if;
   end loop;
   for row_item in select j from jsonb_array_elements(p_payload->'rows') j loop
     if jsonb_typeof(row_item) is distinct from 'object' then return jsonb_build_object('error','incomplete'); end if;
     foreach key in array array['step','hazard','people','before','control','owner','verify','after'] loop
       if jsonb_typeof(row_item->key) is distinct from 'string' or char_length(btrim(coalesce(row_item->>key,''))) not between 3 and 650 then return jsonb_build_object('error','incomplete','field',key); end if;
     end loop;
   end loop;
   if (select count(distinct lower(regexp_replace(btrim(j->>'hazard'),'\s+',' ','g'))) from jsonb_array_elements(p_payload->'rows') j)<>jsonb_array_length(p_payload->'rows') then return jsonb_build_object('error','duplicate_hazards'); end if;
   -- Store only the known fields, no client-supplied grades, roles or certificates.
   submission:=jsonb_build_object('status','pending','submissionId',gen_random_uuid(),'locale',p_locale,'scenario',p.scenario_id,'decision','hold','general',(select jsonb_object_agg(k,v) from jsonb_each(p_payload->'general') a(k,v) where k=any(array['scope','participants','uncertainty','stop','emergency'])),'rows',(select jsonb_agg((select jsonb_object_agg(k,v) from jsonb_each(r) a(k,v) where k=any(array['step','hazard','people','before','control','owner','verify','after'])) order by ord) from jsonb_array_elements(p_payload->'rows') with ordinality a(r,ord)),'submittedAt',now());
   update ta_norway_private.sja_pilot_progress set capstone=submission,updated_at=now() where user_id=target;
   return jsonb_build_object('ok',true,'status','pending','expertReviewRequired',true);
 end if;

 if p_action in ('review_read','review_decide') then
   review_kind:=p_payload->>'kind';
   if review_kind='lesson' then
     if coalesce(p_payload->>'number','') !~ '^[0-9]{1,2}$' then return jsonb_build_object('error','invalid_input'); end if;
     n:=(p_payload->>'number')::int;
     if n<>p.next_lesson or n>=30 then return jsonb_build_object('error','lesson_locked'); end if;
     submission:=p.lessons->n::text;
   elsif review_kind='checkpoint' then
     if coalesce(p_payload->>'number','') !~ '^[1-8]$' then return jsonb_build_object('error','invalid_input'); end if;
     stage_no:=(p_payload->>'number')::int;
     if stage_no<>p.passed_stage+1 or p.next_lesson<=stage_ends[stage_no] then return jsonb_build_object('error','checkpoint_locked'); end if;
     submission:=p.checkpoints->stage_no::text;
   elsif review_kind='capstone' then
     if p.next_lesson<>30 or p.passed_stage<>7 then return jsonb_build_object('error','capstone_locked'); end if;
     submission:=p.capstone;
   else return jsonb_build_object('error','invalid_input');
   end if;
   if submission->>'status' is distinct from 'pending' then return jsonb_build_object('error','not_pending'); end if;
   if p_action='review_read' then
     if review_kind='lesson' then
       select material into m from ta_norway_private.lesson_drafts where course_slug='no-sja-risikovurdering' and lesson_no=n and locale=submission->>'locale';
       item:=jsonb_build_object('exercise',m->'exercise','homework',m->'homework','assessment',m->'assessment');
     elsif review_kind='checkpoint' then
       select j->'localized'->(submission->>'locale') into item from jsonb_array_elements(bank->'checkpoints') j where (j->>'stage')::int=stage_no;
     else
       select material->'capstone' into m from ta_norway_private.lesson_drafts where course_slug='no-sja-risikovurdering' and lesson_no=30 and locale=submission->>'locale';
       select s into scenario from jsonb_array_elements(m->'scenarios') s where s->>'id'=p.scenario_id;
       item:=jsonb_build_object('scenario',scenario,'criteria',m->'criteria','proposedPassPercent',80);
     end if;
     return jsonb_build_object('ok',true,'submission',submission,'reviewMaterial',item,'pilotOnly',true);
   end if;
   if p_payload->>'submissionId' is distinct from submission->>'submissionId' then return jsonb_build_object('error','stale_submission'); end if;
   if review_kind='lesson' then
     select material into m from ta_norway_private.lesson_drafts where course_slug='no-sja-risikovurdering' and lesson_no=n and locale=submission->>'locale';
     if m->>'editorialVersion' is distinct from submission->>'materialVersion' then return jsonb_build_object('error','material_changed'); end if;
   elsif review_kind='checkpoint' and bank->>'version' is distinct from submission->>'bankVersion' then return jsonb_build_object('error','material_changed');
   end if;
   review_status:=p_payload->>'decision';comment_text:=btrim(coalesce(p_payload->>'feedback',''));
   if review_status is null or review_status not in ('accepted','revise') or char_length(comment_text) not between 20 and 5000 then return jsonb_build_object('error','review_feedback_required'); end if;
   if review_kind='capstone' and review_status='accepted' then
     select material->'capstone'->'criteria' into m from ta_norway_private.lesson_drafts where course_slug='no-sja-risikovurdering' and lesson_no=30 and locale=submission->>'locale';
     if jsonb_typeof(p_payload->'levels') is distinct from 'object' or jsonb_array_length(m)<>8 then return jsonb_build_object('error','rubric_required'); end if;
     score:=0;ok:=true;count_items:=0;
     for q in select j from jsonb_array_elements(m) j loop
       key:=q->>'id'; if coalesce(p_payload->'levels'->>key,'') !~ '^[012]$' then return jsonb_build_object('error','rubric_required'); end if;
       idx:=(p_payload->'levels'->>key)::int;score:=score+((q->>'weight')::numeric*idx/2);count_items:=count_items+1;
       if (q->>'critical')::boolean and idx<>2 then ok:=false; end if;
     end loop;
     if score<80 or not ok or count_items<>8 then return jsonb_build_object('error','critical_or_score_failed'); end if;
     submission:=submission||jsonb_build_object('reviewScore',score,'levels',p_payload->'levels');
   end if;
   submission:=submission||jsonb_build_object('status',review_status,'feedback',comment_text,'reviewedAt',now(),'reviewer',p_actor);
   if review_kind='lesson' then
     update ta_norway_private.sja_pilot_progress set lessons=jsonb_set(lessons,array[n::text],submission),next_lesson=case when review_status='accepted' then next_lesson+1 else next_lesson end,updated_at=now() where user_id=target;
   elsif review_kind='checkpoint' then
     update ta_norway_private.sja_pilot_progress set checkpoints=jsonb_set(checkpoints,array[stage_no::text],submission),passed_stage=case when review_status='accepted' then passed_stage+1 else passed_stage end,updated_at=now() where user_id=target;
   else
     update ta_norway_private.sja_pilot_progress set capstone=submission,next_lesson=case when review_status='accepted' then 31 else next_lesson end,updated_at=now() where user_id=target;
   end if;
   return jsonb_build_object('ok',true,'status',review_status,'pilotOnly',true,'certificateEligible',false);
 end if;

 if p_action in ('exam_start','exam_read','exam_submit') then
   if p.next_lesson<>31 or p.passed_stage<>8 or p.capstone->>'status' is distinct from 'accepted' then return jsonb_build_object('error','exam_locked'); end if;
   if p_action='exam_start' and (p.exam is null or p.exam->>'status'='failed') then
     -- Snapshot questions, translations and correct IDs server-side; no live-bank drift.
     select jsonb_agg(j order by random()) into exam_items from (select j,row_number() over(partition by j->>'stage' order by random()) rn from jsonb_array_elements(bank->'questions') j) qx where rn<=2;
     if jsonb_array_length(exam_items)<>16 or (select count(distinct j->>'id') from jsonb_array_elements(exam_items) j)<>16 then return jsonb_build_object('error','bank_invalid'); end if;
     -- Stable shuffled option IDs, identical ordering when changing language.
     select jsonb_agg(j||jsonb_build_object('optionOrder',(select jsonb_agg(o->>'id' order by random()) from jsonb_array_elements(j->'localized'->'nb'->'options') o)) order by ord) into exam_items from jsonb_array_elements(exam_items) with ordinality x(j,ord);
     p.exam:=jsonb_build_object('id',gen_random_uuid(),'status','open','createdAt',now(),'items',exam_items,'version',bank->>'version');
     update ta_norway_private.sja_pilot_progress set exam=p.exam,updated_at=now() where user_id=target;
   end if;
   if p.exam is null then return jsonb_build_object('error','exam_not_started'); end if;
   if p_action='exam_submit' then
     if p.exam->>'status' is distinct from 'open' or p_payload->>'attempt' is distinct from p.exam->>'id' then return jsonb_build_object('error','attempt_closed'); end if;
     answers:=p_payload->'answers';
     if jsonb_typeof(answers) is distinct from 'object' or (select count(*) from jsonb_object_keys(answers))<>16 then return jsonb_build_object('error','all_answers_required'); end if;
     score:=0;
     for q in select j from jsonb_array_elements(p.exam->'items') j loop
       key:=q->>'id';option_id:=answers->>key;
       if option_id is null or not (q->'optionOrder' ? option_id) then return jsonb_build_object('error','invalid_answer'); end if;
       if option_id=q->'localized'->'nb'->>'correctOptionId' then score:=score+1; end if;
     end loop;
     p.exam:=p.exam||jsonb_build_object('status',case when score>=13 then 'passed' else 'failed' end,'score',score,'submittedAt',now(),'answers',answers);
     update ta_norway_private.sja_pilot_progress set exam=p.exam,updated_at=now() where user_id=target;
     return jsonb_build_object('ok',true,'status',p.exam->>'status','score',score,'total',16,'pilotOnly',true,'certificateEligible',false);
   end if;
   if p.exam->>'status'<>'open' then return jsonb_build_object('ok',true,'status',p.exam->>'status','score',p.exam->'score','total',16,'pilotOnly',true,'certificateEligible',false); end if;
   select jsonb_agg(jsonb_build_object('id',j->>'id','stage',j->'stage','question',j->'localized'->p_locale->'question','options',(select jsonb_agg(o order by seq) from jsonb_array_elements_text(j->'optionOrder') with ordinality ids(oid,seq) join lateral (select opt as o from jsonb_array_elements(j->'localized'->p_locale->'options') opt where opt->>'id'=oid) z on true)) order by ord) into visible_items from jsonb_array_elements(p.exam->'items') with ordinality x(j,ord);
   return jsonb_build_object('ok',true,'attempt',p.exam->>'id','status','open','questions',visible_items,'pilotOnly',true,'certificateEligible',false);
 end if;
 return jsonb_build_object('error','invalid_action');
end;
$function$;
revoke all on function public.ta_sja_pilot_v1(uuid,text,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.ta_sja_pilot_v1(uuid,text,text,jsonb) to service_role;
