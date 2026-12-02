-- Private study pilot for courses other than SJA, which has its own capstone system.
create table ta_norway_private.study_seats (
 user_id uuid not null references auth.users(id) on delete cascade,
 course_slug text not null references ta_norway_private.course_drafts(slug),
 active boolean not null default true, primary key(user_id,course_slug),
 check(course_slug<>'no-sja-risikovurdering')
);
create table ta_norway_private.study_work (
 user_id uuid not null, course_slug text not null,
 position int not null default 1 check(position between 1 and 39),
 revision uuid not null default gen_random_uuid(), portfolio jsonb not null default '{}',
 exam jsonb, scenario_id text, primary key(user_id,course_slug),
 foreign key(user_id,course_slug) references ta_norway_private.study_seats(user_id,course_slug)
);
alter table ta_norway_private.study_seats enable row level security;
alter table ta_norway_private.study_work enable row level security;
revoke all on ta_norway_private.study_seats,ta_norway_private.study_work from public,anon,authenticated,service_role;

create or replace function ta_norway_private.study(p_action text,p_course text,p_lang text,p_target uuid,p_arg jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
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
     from ta_norway_private.study_seats seat join ta_norway_private.course_drafts c on c.slug=seat.course_slug
     where seat.user_id=actor and seat.active and c.status='draft'),'[]');
 end if;
 if p_action in ('review','decide') then
   if not reviewer or p_target is null or p_target=actor then raise exception 'independent_review_required' using errcode='42501'; end if;
   target:=p_target;
 elsif p_action in ('read','submit','exam_start','exam_submit') then
   if p_target is not null then raise exception 'invalid_target' using errcode='22023'; end if;
   target:=actor;
 else raise exception 'unknown_action' using errcode='22023';
 end if;
 if not exists(select 1 from ta_norway_private.study_seats where user_id=target and course_slug=p_course and active)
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
   if kind='checkpoint' and s=8 and p_course='no-hms-for-ledere' then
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
     if work->>'version' is distinct from coalesce(mat->>'editorialVersion',bank->>'version') then raise exception 'material_changed'; end if;
     feedback:=trim(p_arg->>'feedback');
     if coalesce(length(feedback),0) not between 20 and 4000 or coalesce(p_arg->>'decision','') not in ('accepted','revise') then raise exception 'invalid_review'; end if;
     work:=work||jsonb_build_object('status',p_arg->>'decision','feedback',feedback,'reviewer',actor,'reviewedAt',now());
     if cap is not null then work:=work||jsonb_build_object('caseMarks',p_arg->'caseMarks','caseScore',cumulative);end if;
     update ta_norway_private.study_work set portfolio=jsonb_set(portfolio,array[w.position::text],work),
        position=case when p_arg->>'decision'='accepted' then w.position+1 else w.position-stage_count end,revision=gen_random_uuid()
      where user_id=target and course_slug=p_course;
     return jsonb_build_object('status',work->'status');
   elsif p_action='submit' then
     if work->>'status'='pending' then raise exception 'awaiting_review'; end if;
     foreach key in array (case when kind='lesson' then array['exercise','homework','answer'] else array['answer'] end) loop
       if jsonb_typeof(p_arg->key) is distinct from 'string' or length(trim(p_arg->>key)) not between 15 and 6000 then raise exception 'incomplete_work'; end if;
     end loop;
     if kind='lesson' and trim(p_arg->>'exercise')=trim(p_arg->>'homework') then raise exception 'distinct_work_required'; end if;
     work:=jsonb_strip_nulls(jsonb_build_object('kind',kind,'number',n,'language',p_lang,'status',case when kind='lesson' then 'submitted' else 'pending' end,'submittedAt',now(),
       'exercise',p_arg->>'exercise','homework',p_arg->>'homework','answer',p_arg->>'answer','version',coalesce(mat->>'editorialVersion',bank->>'version')));
     if kind='lesson' then work:=work||jsonb_build_object('assigned',jsonb_build_object('title',mat->'title','exercise',mat->'exercise','homework',mat->'homework','question',mat->'assessment'->'question','reference',mat->'assessment'->'answer')); end if;
     if cap is not null then work:=work||jsonb_build_object('sections',p_arg->'sections','risks',p_arg->'risks','decision','hold','scenario',w.scenario_id);end if;
     update ta_norway_private.study_work set portfolio=jsonb_set(portfolio,array[w.position::text],work),position=w.position+case when kind='lesson' then 1 else 0 end,revision=gen_random_uuid()
     where user_id=target and course_slug=p_course;
     return jsonb_build_object('status',work->'status');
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
     'status',coalesce(work->>'status','open'),'feedback',coalesce(work->>'feedback',stage_feedback),'response',work-'reviewer'-'assigned',
     'caseForm',case when cap is not null then jsonb_build_object('scenario',scenario,'fields',cap->'fields') end,
     'material',(select jsonb_object_agg(k,v) from jsonb_each(mat) a(k,v) where k in
       ('title','goal','body','scenario','steps','tips','curiosity','commonMistakes','exercise','homework','illustration','task')),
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
 if attempt->>'status'<>'open' then return jsonb_build_object('kind','exam','status',attempt->'status','score',attempt->'score','total',attempt->'total','feedback',attempt->'feedback','certificateEligible',false); end if;
 return jsonb_build_object('kind','exam','status','open','revision',w.revision,'id',attempt->'id',
   'questions',(select jsonb_agg(jsonb_build_object('id',q->'id','question',q->'localized'->p_lang->'question',
    'options',(select jsonb_agg(o order by i) from jsonb_array_elements_text(nullif(q->'order','null')) with ordinality seq(oid,i)
        join jsonb_array_elements(q->'localized'->p_lang->'options') o on o->>'id'=oid)) order by pos)
     from jsonb_array_elements(attempt->'items') with ordinality it(q,pos)));
end;
$$;
revoke all on function ta_norway_private.study(text,text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function ta_norway_private.study(text,text,text,uuid,jsonb) to authenticated;
create function public.ta_no_study(p_action text,p_course text default null,p_lang text default 'pl',p_target uuid default null,p_arg jsonb default '{}')
returns jsonb language sql security invoker set search_path=''
return ta_norway_private.study(p_action,p_course,p_lang,p_target,p_arg);
revoke all on function public.ta_no_study(text,text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.ta_no_study(text,text,text,uuid,jsonb) to authenticated;

-- The testable private assessment stays distinct from the public release.
update ta_norway_private.course_drafts set programme=jsonb_set(programme,'{protectedAssessmentDraft,selectionPolicy}',
  (programme->'protectedAssessmentDraft'->'selectionPolicy')||'{"pilotImplemented":true,"productionImplemented":false}'::jsonb)
where status='draft' and programme ? 'protectedAssessmentDraft';
