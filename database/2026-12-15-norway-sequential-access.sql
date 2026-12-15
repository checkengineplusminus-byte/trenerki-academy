-- Enforce paid/explicitly granted learning access and sequential assessment in the database.
-- Public offers and all existing participant data remain untouched.
CREATE OR REPLACE FUNCTION ta_norway_private.has_learning_access(p_actor uuid,p_course text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT p_actor IS NOT NULL AND (
 EXISTS(SELECT 1 FROM ta_norway_private.sale_orders WHERE user_id=p_actor AND course_slug=p_course AND state='paid' AND access_until>now())
 OR (p_course<>'no-sja-risikovurdering' AND EXISTS(SELECT 1 FROM ta_norway_private.study_seats WHERE user_id=p_actor AND course_slug=p_course AND active AND NOT sale_managed))
 OR (p_course='no-sja-risikovurdering' AND EXISTS(SELECT 1 FROM ta_norway_private.sja_pilot_learners WHERE user_id=p_actor AND active AND NOT sale_managed)))
$$;
REVOKE ALL ON FUNCTION ta_norway_private.has_learning_access(uuid,text) FROM public,anon,authenticated;
CREATE OR REPLACE FUNCTION ta_norway_private.unlocked_lesson(p_actor uuid,p_course text)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT CASE WHEN NOT ta_norway_private.has_learning_access(p_actor,p_course) THEN 0 ELSE coalesce((
 SELECT max(l.lesson_no) FROM ta_norway_private.lesson_drafts l
 WHERE l.course_slug=p_course AND l.locale='nb' AND l.status='draft' AND
 CASE WHEN p_course='no-sja-risikovurdering' THEN
 l.lesson_no<=coalesce((SELECT next_lesson FROM ta_norway_private.sja_pilot_progress WHERE user_id=p_actor),1)
 AND (l.material->>'stage')::int<=coalesce((SELECT passed_stage FROM ta_norway_private.sja_pilot_progress WHERE user_id=p_actor),0)+1
 ELSE l.lesson_no+(l.material->>'stage')::int-1<=coalesce((SELECT position FROM ta_norway_private.study_work WHERE user_id=p_actor AND course_slug=p_course),1) END
 ),0) END
$$;
REVOKE ALL ON FUNCTION ta_norway_private.unlocked_lesson(uuid,text) FROM public,anon,authenticated;
CREATE OR REPLACE FUNCTION ta_norway_private.can_read_course_library(p_course text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 SELECT ta_norway_private.has_learning_access(auth.uid(),p_course)
$function$;

CREATE OR REPLACE FUNCTION ta_norway_private.course_library(p_course text, p_lang text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb; frontier integer;
begin
 if p_lang is null or p_lang not in ('pl','nb','en') or not ta_norway_private.can_read_course_library(p_course) then
  raise exception 'course_unavailable' using errcode='42501';
 end if;
 frontier:=ta_norway_private.unlocked_lesson(auth.uid(),p_course);
 select jsonb_build_object('unlockedThrough',frontier,'title',d.programme->'title'->p_lang,'stages',d.programme->'stages'->p_lang,'lessons',
  (select jsonb_agg(CASE WHEN l.lesson_no>frontier THEN jsonb_build_object('n',l.lesson_no,'stage',l.material->'stage','title',l.material->'title','locked',true,'body','','goal','','checks','[]'::jsonb,'photoCount',0,'exercise','','homework','') ELSE jsonb_build_object('locked',false,'n',l.lesson_no,'stage',l.material->'stage','title',l.material->'title','body',l.material->'body','goal',l.material->'goal',
   'scenario',l.material->'scenario','steps',l.material->'steps','tips',l.material->'tips','facts',l.material->'curiosity','mistakes',l.material->'commonMistakes',
   'exercise',l.material->'exercise','homework',l.material->'homework','checks',coalesce(l.material->'studyChecks','[]'::jsonb),
   'selfCheck',case when not exists(select 1 from jsonb_array_elements(d.programme->'protectedAssessmentDraft'->'questions') f where lower(trim(f->'localized'->p_lang->>'question'))=lower(trim(l.material->'assessment'->>'question'))) then jsonb_build_object('q',l.material->'assessment'->>'question','answer',l.material->'assessment'->>'answer','why',l.material->'assessment'->>'feedback') end,
   'activities',coalesce(l.material->'activities','[]'::jsonb),'source',l.material->>'source','illustration',l.material->'illustration','photoCount',(select count(*) from ta_norway_private.lesson_photos p where p.course_slug=p_course and p.lesson_no=l.lesson_no)) END order by l.lesson_no)
   from ta_norway_private.lesson_drafts l where l.course_slug=d.slug and l.locale=p_lang))
 into result from ta_norway_private.course_drafts d where d.slug=p_course;
 if result is null then raise exception 'course_unavailable';end if;
 return result;
end $function$;

CREATE OR REPLACE FUNCTION ta_norway_private.library_photos(p_course text, p_lesson integer, p_lang text, p_photo integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if p_lang is null or p_lang not in ('pl','nb','en') or not ta_norway_private.can_read_course_library(p_course) then raise exception 'course_unavailable' using errcode='42501';end if;
 if p_lesson is null or p_lesson<1 or p_lesson>ta_norway_private.unlocked_lesson(auth.uid(),p_course) then raise exception 'lesson_locked' using errcode='42501';end if;
 if p_photo is null then
 return (select coalesce(jsonb_agg(jsonb_build_object('n',photo_no,'width',width_px,'height',height_px,'alt',labels->p_lang->>'alt','title',labels->p_lang->>'title','check',labels->p_lang->'check') order by photo_no),'[]'::jsonb)
 from ta_norway_private.lesson_photos where course_slug=p_course and lesson_no=p_lesson);
 end if;
 return (select to_jsonb(replace(encode(image_webp,'base64'),chr(10),'')) from ta_norway_private.lesson_photos where course_slug=p_course and lesson_no=p_lesson and photo_no=p_photo);
end $function$;

CREATE OR REPLACE FUNCTION ta_norway_private.read_lesson_photos(p_course text, p_lesson integer, p_lang text, p_photo integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); stage_no int;
begin
 if actor is null or p_lang is null or p_lang not in ('pl','nb','en') or p_lesson is null or p_lesson<1 or p_photo<=0 then
   raise exception 'invalid_request' using errcode='22023';
 end if;
 select (l.material->>'stage')::int into stage_no from ta_norway_private.lesson_drafts l
 where l.course_slug=p_course and l.lesson_no=p_lesson and l.locale=p_lang;
 if stage_no is null then raise exception 'unknown_lesson' using errcode='22023'; end if;
 if p_lesson>ta_norway_private.unlocked_lesson(actor,p_course) then raise exception 'lesson_locked' using errcode='42501';end if;
 if p_photo is null then
   return (select coalesce(jsonb_agg(jsonb_build_object('n',p.photo_no,'title',p.labels->p_lang->>'title','check',p.labels->p_lang->'check','alt',p.labels->p_lang->>'alt',
     'width',p.width_px,'height',p.height_px,'motion',case when p.motion_mp4 is not null then p.labels->p_lang->>'motion' end) order by p.photo_no),'[]'::jsonb)
     from ta_norway_private.lesson_photos p where p.course_slug=p_course and p.lesson_no=p_lesson);
 end if;
 return (select to_jsonb(replace(encode(p.image_webp,'base64'),chr(10),'')) from ta_norway_private.lesson_photos p
   where p.course_slug=p_course and p.lesson_no=p_lesson and p.photo_no=p_photo);
end $function$;

CREATE OR REPLACE FUNCTION ta_norway_private.study(p_action text, p_course text, p_lang text, p_target uuid, p_arg jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 actor uuid:=auth.uid(); target uuid; reviewer boolean;
 w ta_norway_private.study_work%rowtype; curriculum jsonb; bank jsonb;
 kind text; n int; s int; stage_count int; stage_end int; stage_feedback text; mat jsonb; attempt jsonb; answer jsonb; key text;
 cap jsonb; scenario jsonb; rubric jsonb; level int; cumulative numeric:=0;
 work jsonb; feedback text; r jsonb; score int:=0; total int:=0; decisions_safe boolean:=true;
begin
 if actor is null or p_lang is null or p_lang not in ('nb','pl','en') or
    jsonb_typeof(p_arg) is distinct from 'object' or octet_length(p_arg::text)>90000
    then raise exception 'invalid_request' using errcode='22023'; end if;
 select exists(select 1 from ta_norway_private.sja_pilot_reviewers where user_id=actor and active)
   and exists(select 1 from public.ta_admins where user_id=actor and role='owner') into reviewer;
 if p_action='queue' then
   if not reviewer then raise exception 'access_denied' using errcode='42501'; end if;
   return coalesce((select jsonb_agg(jsonb_build_object('user',w0.user_id,'slug',w0.course_slug,'title',c.programme->'title'->p_lang,
      'position',w0.position,'kind',w0.portfolio->w0.position::text->'kind','number',w0.portfolio->w0.position::text->'number'))
     from ta_norway_private.study_work w0
     join ta_norway_private.study_seats seat using(user_id,course_slug)
     join ta_norway_private.course_drafts c on c.slug=w0.course_slug
     where w0.user_id<>actor and seat.active and (w0.portfolio->w0.position::text->>'status'='pending'
       or (w0.position=39 and w0.exam->>'status'='pending'))),'[]');
 end if;
 if p_action='courses' then
   return coalesce((select jsonb_agg(jsonb_build_object('slug',c.slug,'title',c.programme->'title'->p_lang) order by c.slug)
     from ta_norway_private.course_drafts c
     where c.slug<>'no-sja-risikovurdering' and ta_norway_private.has_learning_access(actor,c.slug) and c.status='draft'),'[]');
 end if;
 if p_action in ('review','decide') then
   if not reviewer or p_target is null or p_target=actor then raise exception 'independent_review_required' using errcode='42501'; end if;
   target:=p_target;
 elsif p_action in ('read','submit','exam_start','exam_submit') then
   if p_target is not null then raise exception 'invalid_target' using errcode='22023'; end if;
   target:=actor;
 else raise exception 'unknown_action' using errcode='22023';
 end if;
 if p_course='no-sja-risikovurdering' or (p_action in ('read','submit','exam_start','exam_submit') and not ta_norway_private.has_learning_access(target,p_course)) or (p_action in ('review','decide') and not exists(select 1 from ta_norway_private.study_seats where user_id=target and course_slug=p_course and active))
 then raise exception 'seat_required' using errcode='42501'; end if;
 select programme into strict curriculum from ta_norway_private.course_drafts where slug=p_course and status='draft';
 bank:=curriculum->'protectedAssessmentDraft';
 insert into ta_norway_private.study_work(user_id,course_slug) values(target,p_course) on conflict do nothing;
 select * into strict w from ta_norway_private.study_work where user_id=target and course_slug=p_course for update;
 if p_action in ('submit','decide','exam_submit') and p_arg->>'revision' is distinct from w.revision::text then
   raise exception 'stale_work' using errcode='40001';
 end if;
 if w.position<39 then
   -- Order comes from the actual curriculum and is shared across all study languages.
   select j.kind,j.number,j.stage into strict kind,n,s from (
    select 'lesson' kind, l.lesson_no number,(l.material->>'stage')::int stage,0 ord
    from ta_norway_private.lesson_drafts l where l.course_slug=p_course and l.locale='nb' and l.status='draft'
    union all select 'checkpoint',(x->>'stage')::int,(x->>'stage')::int,1 from jsonb_array_elements(bank->'checkpoints') x
   ) j order by j.stage,j.ord,j.number offset (w.position-1) limit 1;
   select count(*) into stage_count from ta_norway_private.lesson_drafts where course_slug=p_course and locale='nb' and (material->>'stage')::int=s;
   select sum(1)::int+s into stage_end from ta_norway_private.lesson_drafts where course_slug=p_course and locale='nb' and (material->>'stage')::int<=s;
   if w.portfolio->stage_end::text->>'status'='revise' then stage_feedback:=w.portfolio->stage_end::text->>'feedback'; end if;
   work:=w.portfolio->w.position::text;
   if p_action in ('exam_start','exam_submit') then raise exception 'exam_locked'; end if;
   if p_action in ('review','decide') and work->>'status' is distinct from 'pending' then raise exception 'no_pending_work'; end if;
   if p_action in ('review','decide') then p_lang:=work->>'language'; end if;
   if kind='lesson' then
     select material into strict mat from ta_norway_private.lesson_drafts
      where course_slug=p_course and lesson_no=n and locale=p_lang and status='draft';
   else
     select x->'localized'->p_lang into strict mat from jsonb_array_elements(bank->'checkpoints') x where (x->>'stage')::int=s;
   end if;
   if kind='checkpoint' and p_action in ('review','decide') and work ? 'assignedCheckpoint' then
      mat:=work->'assignedCheckpoint';
   end if;
   if kind='checkpoint' and s=8 and p_course='no-hms-for-ledere' and work#>>'{caseAssessment,status}' is distinct from 'accepted' then
     select material->'capstone' into strict cap from ta_norway_private.lesson_drafts where course_slug=p_course and lesson_no=30 and locale=p_lang;
     if w.scenario_id is null then
       select x->>'id' into strict w.scenario_id from jsonb_array_elements(cap->'scenarios') x order by random() limit 1;
       update ta_norway_private.study_work set scenario_id=w.scenario_id where user_id=target and course_slug=p_course;
     end if;
     select x into strict scenario from jsonb_array_elements(cap->'scenarios') x where x->>'id'=w.scenario_id;
     if p_action='submit' then
       if p_arg->>'decision' is distinct from 'hold' or jsonb_typeof(p_arg->'sections') is distinct from 'array'
        or jsonb_typeof(p_arg->'risks') is distinct from 'array' then raise exception 'incomplete_case'; end if;
       if jsonb_array_length(p_arg->'sections')<>jsonb_array_length(cap->'fields') or
          jsonb_array_length(p_arg->'risks') not between 6 and 12 then raise exception 'incomplete_case'; end if;
       for r in select value from jsonb_array_elements((p_arg->'sections')||(p_arg->'risks')) loop
         if jsonb_typeof(r)<>'string' or length(trim(r#>>'{}')) not between 20 and 3000 then raise exception 'incomplete_case'; end if;
       end loop;
       if (select count(distinct lower(trim(v))) from jsonb_array_elements_text(p_arg->'risks') v)<>jsonb_array_length(p_arg->'risks') then raise exception 'distinct_risks_required'; end if;
     end if;
     if p_action='decide' and p_arg->>'decision'='accepted' then
       for rubric in select value from jsonb_array_elements(cap->'criteria') loop
         if coalesce(p_arg->'caseMarks'->>(rubric->>'id'),'') !~ '^[0-2]$' then raise exception 'case_marks_required'; end if;
         level:=(p_arg->'caseMarks'->>(rubric->>'id'))::int;
         if (rubric->>'critical')::boolean and level<>2 then raise exception 'critical_case_criterion'; end if;
         cumulative:=cumulative+(rubric->>'weight')::numeric*level/2;
       end loop;
       if cumulative<(cap->>'proposedPassPercent')::numeric then raise exception 'case_score_low'; end if;
     end if;
   end if;
   if p_action='decide' then
     if not (kind='checkpoint' and work ? 'assignedCheckpoint') and work->>'version' is distinct from coalesce(mat->>'editorialVersion',bank->>'version') then raise exception 'material_changed'; end if;
     feedback:=trim(p_arg->>'feedback');
     if coalesce(length(feedback),0) not between 20 and 4000 or coalesce(p_arg->>'decision','') not in ('accepted','revise') then raise exception 'invalid_review'; end if;
     work:=work||jsonb_build_object('status',p_arg->>'decision','feedback',feedback,'reviewer',actor,'reviewedAt',now());
     if cap is not null then
      work:=work||jsonb_build_object('caseMarks',p_arg->'caseMarks','caseScore',cumulative);
      if p_arg->>'decision'='accepted' then
       work:=work||jsonb_build_object('caseAssessment',work,'status','case_reviewed');
       update ta_norway_private.study_work set portfolio=jsonb_set(portfolio,array[w.position::text],work),revision=gen_random_uuid() where user_id=target and course_slug=p_course;
       return jsonb_build_object('status','accepted');
      end if;
     end if;
     update ta_norway_private.study_work set portfolio=jsonb_set(portfolio,array[w.position::text],work),
        position=case when p_arg->>'decision'='accepted' then w.position+1 else w.position-stage_count end,revision=gen_random_uuid()
      where user_id=target and course_slug=p_course;
     return jsonb_build_object('status',work->'status');
   elsif p_action='submit' then
     if work->>'status'='pending' and (kind<>'checkpoint' or cap is not null) then raise exception 'awaiting_review'; end if;
     foreach key in array (case when kind='lesson' then array['exercise','homework','answer'] else array['answer'] end) loop
       if jsonb_typeof(p_arg->key) is distinct from 'string' or length(trim(p_arg->>key)) not between 15 and 6000 then raise exception 'incomplete_work'; end if;
     end loop;
     if kind='lesson' and trim(p_arg->>'exercise')=trim(p_arg->>'homework') then raise exception 'distinct_work_required'; end if;
     work:=jsonb_strip_nulls(jsonb_build_object('kind',kind,'number',n,'language',p_lang,'status',case when kind='lesson' then 'submitted' else 'pending' end,'submittedAt',now(),
       'exercise',p_arg->>'exercise','homework',p_arg->>'homework','answer',p_arg->>'answer','version',coalesce(mat->>'editorialVersion',bank->>'version')));
     if kind='lesson' then work:=work||jsonb_build_object('assigned',jsonb_build_object('title',mat->'title','exercise',mat->'exercise','homework',mat->'homework','question',mat->'assessment'->'question','reference',mat->'assessment'->'answer')); end if;
     if kind='checkpoint' then
      if cap is null then
      r:=ta_norway_private.stage_quiz(p_course,s,p_lang,coalesce(p_arg->'stageAnswers','{}'));
      if (r->>'passed')::boolean is not true then return jsonb_build_object('stageResult',r);end if;
      work:=work||jsonb_build_object('assignedCheckpoint',mat,'stageResult',r,'stageAnswers',p_arg->'stageAnswers','status','passed','caseAssessment',w.portfolio->w.position::text->'caseAssessment');
      else work:=work||jsonb_build_object('assignedCheckpoint',mat);end if;
     end if;
     if cap is not null then work:=work||jsonb_build_object('sections',p_arg->'sections','risks',p_arg->'risks','decision','hold','scenario',w.scenario_id);end if;
     update ta_norway_private.study_work set portfolio=jsonb_set(portfolio,array[w.position::text],work),position=w.position+case when kind='lesson' or work->>'status'='passed' then 1 else 0 end,revision=gen_random_uuid()
     where user_id=target and course_slug=p_course;
     return jsonb_build_object('status',work->'status','stageResult',work->'stageResult','selfCheckFeedback',case when kind='lesson' then mat#>>'{assessment,feedback}' end);
   elsif p_action='review' then
     return jsonb_build_object('revision',w.revision,'kind',kind,'number',n,'stage',s,'submission',work,
       'capstone',case when cap is not null then jsonb_build_object('scenario',scenario,'fields',cap->'fields','criteria',cap->'criteria') end,
       'stageWork',(select jsonb_agg(coalesce(w.portfolio->ix::text->'assigned',jsonb_build_object('title',l.material->'title','exercise',l.material->'exercise','homework',l.material->'homework','question',l.material->'assessment'->'question','reference',l.material->'assessment'->'answer'))||
           jsonb_build_object('submitted',(w.portfolio->ix::text)-'assigned') order by ix)
         from generate_series(w.position-stage_count,w.position-1) ix join ta_norway_private.lesson_drafts l
           on l.course_slug=p_course and l.locale=(w.portfolio->ix::text->>'language') and l.lesson_no=(w.portfolio->ix::text->>'number')::int),
       'exercise',coalesce(mat->'exercise',mat->'task'),'homework',mat->'homework','reference',coalesce(mat->'assessment'->'feedback',mat->'rubric'));
   end if;
   return jsonb_build_object('revision',w.revision,'kind',kind,'number',n,'stage',s,'position',w.position,
     'stageQuestions',case when kind='checkpoint' and cap is null then ta_norway_private.stage_quiz(p_course,s,p_lang) end,'stageResult',work->'stageResult',
     'status',case when kind='checkpoint' and cap is null and work->>'status' in ('pending','case_reviewed') then 'open' else coalesce(work->>'status','open') end,'feedback',coalesce(work->>'feedback',stage_feedback),'response',work-'reviewer'-'assigned'-'assignedCheckpoint',
     'caseForm',case when cap is not null then jsonb_build_object('scenario',scenario,'fields',cap->'fields') end,
     'material',(select jsonb_object_agg(k,v) from jsonb_each(mat) a(k,v) where k in
       ('title','goal','body','scenario','steps','tips','curiosity','commonMistakes','exercise','homework','illustration','task','source','studyChecks')),
     'question',mat->'assessment'->'question','options',mat->'assessment'->'options',
     'cases',(select jsonb_agg(jsonb_build_object('title',v->'title','brief',coalesce(v->'brief',v->'description'))) from jsonb_array_elements(mat->'capstone'->'scenarios') v));
 end if;

 if p_action='submit' then raise exception 'exam_required'; end if;
 attempt:=w.exam;
 if p_action='exam_start' and (attempt is null or attempt->>'status'='failed') then
   select jsonb_agg(q order by random()) into r from (select q,row_number() over(partition by q->>'stage' order by random()) rn
     from jsonb_array_elements(bank->'questions') q) ranked where rn<=2;
   if coalesce(jsonb_array_length(r),0)<>16 or (select count(distinct q->>'stage') from jsonb_array_elements(r) q)<>8 then raise exception 'invalid_bank'; end if;
   select jsonb_agg(q||jsonb_build_object('order',(select jsonb_agg(o->>'id' order by random()) from jsonb_array_elements(q->'localized'->'nb'->'options') o)) order by pos)
    into r from jsonb_array_elements(r) with ordinality drawn(q,pos);
   attempt:=jsonb_build_object('status','open','items',r,'version',bank->>'version','id',gen_random_uuid());
   update ta_norway_private.study_work set exam=attempt,revision=gen_random_uuid() where user_id=target and course_slug=p_course returning revision into w.revision;
 end if;
 if p_action='exam_submit' then
   if attempt->>'status' is distinct from 'open' or p_arg->>'id' is distinct from attempt->>'id' then raise exception 'attempt_closed'; end if;
   answer:=p_arg->'answers';
   if jsonb_typeof(answer) is distinct from 'object' then raise exception 'incomplete_exam'; end if;
   if (select count(*) from jsonb_object_keys(answer))<>16 then raise exception 'incomplete_exam'; end if;
   for r in select value from jsonb_array_elements(attempt->'items') loop
     key:=r->>'id';
     if jsonb_typeof(answer->key) is distinct from 'string' then raise exception 'incomplete_exam'; end if;
     if r->>'kind'='single-choice' then
       if not (r->'order' ? (answer->>key)) then raise exception 'invalid_option'; end if;
       score:=score+case when answer->>key=r->'localized'->'nb'->>'correctOptionId' then 1 else 0 end; total:=total+1;
     elsif length(trim(answer->>key)) not between 20 and 4000 then raise exception 'incomplete_exam';
     end if;
   end loop;
   attempt:=attempt||jsonb_build_object('answers',answer,'language',p_lang,'score',score,'total',total,'submittedAt',now(),
     'status',case when total=0 then 'pending' when score*100>=80*total then 'passed' else 'failed' end);
   update ta_norway_private.study_work set exam=attempt,revision=gen_random_uuid() where user_id=target and course_slug=p_course;
   return jsonb_build_object('status',attempt->'status','score',score,'total',total,'certificateEligible',false);
 end if;
 if p_action in ('review','decide') then
   if attempt->>'status' is distinct from 'pending' then raise exception 'no_pending_work'; end if;
   if p_action='review' then
     return jsonb_build_object('kind','exam','revision',w.revision,'answers',attempt->'answers',
       'items',(select jsonb_agg(jsonb_build_object('id',q->'id','item',q->'localized'->(attempt->>'language')) order by pos)
       from jsonb_array_elements(attempt->'items') with ordinality d(q,pos)));
   end if;
   feedback:=trim(p_arg->>'feedback'); if coalesce(length(feedback),0) not between 20 and 4000 then raise exception 'feedback_required'; end if;
   for r in select value from jsonb_array_elements(attempt->'items') loop
     key:=r->>'id';
     foreach kind in array array['recognition','decision','verification'] loop
       if coalesce(p_arg->'marks'->key->>kind,'') !~ '^[0-2]$' then raise exception 'rubric_required'; end if;
       score:=score+(p_arg->'marks'->key->>kind)::int;total:=total+2;
       if kind='decision' and p_arg->'marks'->key->>kind='0' then decisions_safe:=false; end if;
     end loop;
   end loop;
   attempt:=attempt||jsonb_build_object('score',score,'total',total,'marks',p_arg->'marks','feedback',feedback,'reviewer',actor,'reviewedAt',now(),'status',case when decisions_safe and score*100>=80*total then 'passed' else 'failed' end);
   update ta_norway_private.study_work set exam=attempt,revision=gen_random_uuid() where user_id=target and course_slug=p_course;
   return jsonb_build_object('status',attempt->'status','score',score,'total',total,'certificateEligible',false);
 end if;
 if attempt is null then return jsonb_build_object('kind','exam','status','ready','revision',w.revision); end if;
 if attempt->>'status'<>'open' then return jsonb_build_object('kind','exam','status',attempt->'status','score',attempt->'score','total',attempt->'total','feedback',attempt->'feedback','review',case when attempt->>'status' in ('passed','failed') then ta_norway_private.exam_review(attempt->'items',attempt->'answers',p_lang) end,'certificateEligible',false); end if;
 return jsonb_build_object('kind','exam','status','open','revision',w.revision,'id',attempt->'id',
   'questions',(select jsonb_agg(jsonb_build_object('id',q->'id','question',q->'localized'->p_lang->'question',
    'options',(select jsonb_agg(o order by i) from jsonb_array_elements_text(nullif(q->'order','null')) with ordinality seq(oid,i)
        join jsonb_array_elements(q->'localized'->p_lang->'options') o on o->>'id'=oid)) order by pos)
     from jsonb_array_elements(attempt->'items') with ordinality it(q,pos)));
end;
$function$;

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
   if not ta_norway_private.has_learning_access(p_actor,'no-sja-risikovurdering') then return jsonb_build_object('error','preview_only'); end if;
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
     item:=jsonb_build_object('number',n,'stage',stage_no,'title',m->'title','goal',m->'goal','body',m->'body','scenario',m->'scenario','exercise',m->'exercise','homework',m->'homework','studyChecks',m->'studyChecks','tips',m->'tips','source',m->'source','steps',m->'steps','curiosity',m->'curiosity','commonMistakes',m->'commonMistakes','illustration',m->'illustration','estimatedMinutes',m->'estimatedMinutes','question',m->'assessment'->'question','options',m->'assessment'->'options','submissionStatus',p.lessons->n::text->>'status','feedback',p.lessons->n::text->>'feedback');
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
     -- Learner-owned response fields only; no rubric or reviewer identity.
     item:=item||jsonb_build_object('response',case when n=30 then
       jsonb_build_object('general',p.capstone->'general','rows',p.capstone->'rows','decision',p.capstone->'decision')
       else jsonb_build_object('exercise',p.lessons->n::text->'exercise','homework',p.lessons->n::text->'homework','answer',p.lessons->n::text->'answer') end);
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
   submission:=jsonb_build_object('status','submitted','submissionId',gen_random_uuid(),'locale',p_locale,'exercise',p_payload->>'exercise','homework',p_payload->>'homework','answer',p_payload->'answer','submittedAt',now(),'materialVersion',m->>'editorialVersion');
   update ta_norway_private.sja_pilot_progress set lessons=jsonb_set(lessons,array[n::text],submission,true),next_lesson=n+1,updated_at=now() where user_id=target;
   return jsonb_build_object('ok',true,'status','submitted','nextLesson',n+1,'selfCheckFeedback',m#>>'{assessment,feedback}');
 end if;

 if p_action in ('checkpoint','submit_checkpoint') then
   if coalesce(p_payload->>'stage','') !~ '^[1-8]$' then return jsonb_build_object('error','invalid_stage'); end if;
   stage_no:=(p_payload->>'stage')::int;
   if stage_no<>p.passed_stage+1 or p.next_lesson<=stage_ends[stage_no] then return jsonb_build_object('error','checkpoint_locked'); end if;
   select j into cp from jsonb_array_elements(bank->'checkpoints') j where (j->>'stage')::int=stage_no;
   if cp is null then return jsonb_build_object('error','checkpoint_unavailable'); end if;
   if p_action='checkpoint' then return jsonb_build_object('ok',true,'stage',stage_no,'task',cp->'localized'->p_locale->'task','stageQuestions',ta_norway_private.stage_quiz('no-sja-risikovurdering',stage_no,p_locale),'stageResult',p.checkpoints->stage_no::text->'stageResult','response',jsonb_build_object('answer',p.checkpoints->stage_no::text->>'answer'),'status',case when p.checkpoints->stage_no::text->>'status'='pending' then 'open' else p.checkpoints->stage_no::text->>'status' end,'feedback',p.checkpoints->stage_no::text->>'feedback'); end if;
   if p.checkpoints->stage_no::text->>'status' in ('passed','accepted') then return jsonb_build_object('error','already_submitted'); end if;
   if jsonb_typeof(p_payload->'answer') is distinct from 'string' or char_length(btrim(coalesce(p_payload->>'answer',''))) not between 40 and 10000 then return jsonb_build_object('error','written_work_required'); end if;
   item:=ta_norway_private.stage_quiz('no-sja-risikovurdering',stage_no,p_locale,coalesce(p_payload->'stageAnswers','{}'));
   if (item->>'passed')::boolean is not true then return jsonb_build_object('ok',true,'stageResult',item);end if;
   update ta_norway_private.sja_pilot_progress set passed_stage=stage_no,checkpoints=jsonb_set(checkpoints,array[stage_no::text],jsonb_build_object('stageResult',item,'stageAnswers',p_payload->'stageAnswers','status','passed','submissionId',gen_random_uuid(),'locale',p_locale,'answer',p_payload->>'answer','submittedAt',now(),'bankVersion',bank->>'version'),true),updated_at=now() where user_id=target;
   return jsonb_build_object('ok',true,'status','passed','stageResult',item);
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
   return jsonb_build_object('ok',true,'status','pending','expertReviewRequired',true,'selfCheckFeedback',(select l.material#>>'{assessment,feedback}' from ta_norway_private.lesson_drafts l where l.course_slug='no-sja-risikovurdering' and l.locale=p_locale and l.lesson_no=30));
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
       item:=item||jsonb_build_object('stageWork',(select coalesce(jsonb_agg(jsonb_build_object(
        'number',l.lesson_no,'title',l.material->>'title','exercise',w.value->>'exercise','homework',w.value->>'homework',
        'question',l.material#>>'{assessment,question}','answer',case when jsonb_typeof(w.value->'answer')='number'
          then l.material->'assessment'->'options'->>((w.value->>'answer')::int) else w.value->>'answer' end)
        order by l.lesson_no),'[]'::jsonb)
        from jsonb_each(p.lessons) w join ta_norway_private.lesson_drafts l on l.course_slug='no-sja-risikovurdering'
          and l.locale=w.value->>'locale' and l.lesson_no=w.key::int where (l.material->>'stage')::int=stage_no));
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
   if p.exam->>'status'<>'open' then return jsonb_build_object('ok',true,'status',p.exam->>'status','score',p.exam->'score','total',16,'review',ta_norway_private.exam_review(p.exam->'items',p.exam->'answers',p_locale),'pilotOnly',true,'certificateEligible',false); end if;
   select jsonb_agg(jsonb_build_object('id',j->>'id','stage',j->'stage','question',j->'localized'->p_locale->'question','options',(select jsonb_agg(o order by seq) from jsonb_array_elements_text(j->'optionOrder') with ordinality ids(oid,seq) join lateral (select opt as o from jsonb_array_elements(j->'localized'->p_locale->'options') opt where opt->>'id'=oid) z on true)) order by ord) into visible_items from jsonb_array_elements(p.exam->'items') with ordinality x(j,ord);
   return jsonb_build_object('ok',true,'attempt',p.exam->>'id','status','open','questions',visible_items,'pilotOnly',true,'certificateEligible',false);
 end if;
 return jsonb_build_object('error','invalid_action');
end;
$function$;

NOTIFY pgrst,'reload schema';
