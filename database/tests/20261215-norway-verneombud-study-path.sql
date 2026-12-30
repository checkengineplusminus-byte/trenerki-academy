-- Privileged QA harness. All synthetic work is rolled back; no learning or human acceptance is claimed.
begin;
create temp table verne_path_results(locale text,lessons int,stages int,failed_stage_checks int,failed_final_score int,final_score int,final_total int,pilot_record boolean)on commit drop;
do $test$
declare student uuid; lang text; r jsonb; result jsonb; again jsonb; answers jsonb; draw jsonb; item jsonb;
 expected_lesson int; expected_stage int; pos int; wrong_checks int; token text; old_id text; failed_score int;
begin
 select id into strict student from auth.users where split_part(email,'@',1)='qa-preflight-1795788651405-b'
 and split_part(email,'@',2)in('example.test','example.invalid')and deleted_at is null;
 if exists(select from ta_norway_private.sale_orders where user_id=student and state='paid')then raise exception 'QA account has purchases';end if;
 if exists(select from public.ta_admins where user_id=student)then raise exception 'QA must not be an administrator';end if;
 insert into ta_norway_private.study_seats(user_id,course_slug)values(student,'no-verneombud-40')on conflict do nothing;
 perform set_config('request.jwt.claim.sub',student::text,true);
 foreach lang in array array['pl','nb','en']loop
  delete from ta_norway_private.study_work where user_id=student and course_slug='no-verneombud-40';
  expected_lesson:=0;expected_stage:=0;wrong_checks:=0;
  begin
   perform public.ta_no_study('exam_start','no-verneombud-40',lang);
   raise exception 'Early final incorrectly unlocked';
  exception when raise_exception then if sqlerrm<>'exam_locked'then raise;end if;end;
  for pos in 1..38 loop
   r:=public.ta_no_study('read','no-verneombud-40',lang);
   if(r->>'position')::int<>pos then raise exception 'Wrong position %, %',lang,pos;end if;
   if r->>'kind'='lesson'then
    if exists(select from jsonb_array_elements(public.ta_no_lesson_photos('no-verneombud-40',expected_lesson+1,lang,null)) z left join ta_norway_private.lesson_photos p on p.course_slug='no-verneombud-40' and p.lesson_no=expected_lesson+1 and p.photo_no=(z->>'n')::int
     where p.photo_no is null or z ? '_editorial' or nullif(z#>>'{check,why}','') is null
       or (p.motion_mp4 is null and z->>'motion' is not null)
       or (p.motion_mp4 is not null and (nullif(trim(z->>'motion'),'') is null or z->>'motion' is distinct from p.labels->lang->>'motion')))
      or jsonb_array_length(public.ta_no_lesson_photos('no-verneombud-40',expected_lesson+1,lang,null)) not between 1 and 20
      then raise exception 'Gallery inaccessible or incomplete: lang %, lesson %, position %',lang,expected_lesson+1,pos; end if;
    expected_lesson:=expected_lesson+1;
    if(r->>'number')::int<>expected_lesson then raise exception 'Lesson order';end if;
    if pos=1 then
     begin
      perform public.ta_no_study('submit','no-verneombud-40',lang,null,jsonb_build_object('revision','00000000-0000-0000-0000-000000000000'));
      raise exception 'Stale revision accepted';
     exception when serialization_failure then null;end;
     begin
      perform public.ta_no_study('submit','no-verneombud-40',lang,null,jsonb_build_object('revision',r->>'revision','exercise','','homework','','answer',''));
      raise exception 'Empty lesson accepted';
     exception when raise_exception then if sqlerrm<>'incomplete_work'then raise;end if;end;
    end if;
    result:=public.ta_no_study('submit','no-verneombud-40',lang,null,jsonb_build_object('revision',r->>'revision',
     'exercise','Synthetic QA flow exercise for lesson '||expected_lesson||' in '||lang,
     'homework','Synthetic QA flow homework, no real practice claimed, lesson '||expected_lesson,
     'answer','Synthetic QA flow answer; this does not assess learning or certify competence.'));
    if result->>'status'<>'submitted'then raise exception 'Lesson submission failed';end if;
   elsif r->>'kind'='checkpoint'then
    expected_stage:=expected_stage+1;
    if(r->>'number')::int<>expected_stage then raise exception 'Stage order';end if;
    result:=public.ta_no_study('submit','no-verneombud-40',lang,null,jsonb_build_object('revision',r->>'revision','answer','Synthetic QA stage flow, not a learning assessment.','stageAnswers','{}'::jsonb));
    if result#>>'{stageResult,passed}'is distinct from 'false'then raise exception 'Empty stage passed';end if;
    again:=public.ta_no_study('read','no-verneombud-40',lang);
    if again->>'position'<>r->>'position'then raise exception 'Failed stage moved forward';end if;
    wrong_checks:=wrong_checks+1;
    answers:='{}'::jsonb;
    for item in select value from jsonb_array_elements(r->'stageQuestions')loop
     select md5(l.material->'studyChecks'->(split_part(item->>'id','.',2)::int-1)->>'yes')into strict token
      from ta_norway_private.lesson_drafts l where l.course_slug='no-verneombud-40' and l.locale=lang and l.lesson_no=split_part(item->>'id','.',1)::int;
     if not exists(select from jsonb_array_elements(item->'options')o where o->>'id'=token)then raise exception 'Correct option missing';end if;
     answers:=answers||jsonb_build_object(item->>'id',token);
    end loop;
    result:=public.ta_no_study('submit','no-verneombud-40',lang,null,jsonb_build_object('revision',again->>'revision','answer','Synthetic QA stage flow, not a learning assessment.','stageAnswers',answers));
    if result->>'status'<>'passed'or result#>>'{stageResult,passed}'is distinct from 'true'then raise exception 'Stage failed to unlock';end if;
   else raise exception 'Unexpected unit kind';end if;
  end loop;
  if expected_lesson<>30 or expected_stage<>8 then raise exception 'Wrong curriculum counts';end if;
  r:=public.ta_no_study('read','no-verneombud-40',lang);
  if r->>'kind'<>'exam'or r->>'status'<>'ready'then raise exception 'Final not ready';end if;
  r:=public.ta_no_study('exam_start','no-verneombud-40',lang);
  again:=public.ta_no_study('exam_start','no-verneombud-40',lang);
  if again is distinct from r or jsonb_array_length(r->'questions')<>16 then raise exception 'Open draw changed';end if;
  select exam into strict draw from ta_norway_private.study_work where user_id=student and course_slug='no-verneombud-40';
  if(select count(distinct x->>'stage')from jsonb_array_elements(draw->'items')x)<>8 then raise exception 'Final missing stages';end if;
  answers:='{}'::jsonb;
  for item in select value from jsonb_array_elements(draw->'items')loop
   select o->>'id'into strict token from jsonb_array_elements(item->'localized'->lang->'options')o where o->>'id'<>item->'localized'->lang->>'correctOptionId'limit 1;
   answers:=answers||jsonb_build_object(item->>'id',token);
  end loop;
  old_id:=r->>'id';
  result:=public.ta_no_study('exam_submit','no-verneombud-40',lang,null,jsonb_build_object('revision',r->>'revision','id',r->>'id','answers',answers));
  if result->>'status'<>'failed'or(result->>'score')::int<>0 then raise exception 'Wrong final passed';end if;
  failed_score:=(result->>'score')::int;
  r:=public.ta_no_study('exam_start','no-verneombud-40',lang);
  if r->>'id'=old_id then raise exception 'Final retry did not start';end if;
  begin
   perform public.ta_no_study('exam_submit','no-verneombud-40',lang,null,jsonb_build_object('revision',r->>'revision','id',r->>'id','answers','{}'::jsonb));
   raise exception 'Partial final accepted';
  exception when raise_exception then if sqlerrm<>'incomplete_exam'then raise;end if;end;
  select exam into strict draw from ta_norway_private.study_work where user_id=student and course_slug='no-verneombud-40';
  select jsonb_object_agg(x->>'id',x->'localized'->lang->>'correctOptionId')into answers from jsonb_array_elements(draw->'items')x;
  result:=public.ta_no_study('exam_submit','no-verneombud-40',lang,null,jsonb_build_object('revision',r->>'revision','id',r->>'id','answers',answers));
  if result->>'status'<>'passed'or(result->>'score')::int<>16 or(result->>'total')::int<>16 or result->>'certificateEligible'<>'false'then raise exception 'Invalid final result';end if;
  again:=public.ta_no_study('read','no-verneombud-40',lang);
  if again->>'status'<>'passed'or jsonb_array_length(again->'review')<>16 then raise exception 'Final result not retained';end if;
  again:=public.ta_no_study_result('no-verneombud-40',lang);
  if again->>'type'<>'pilot_result'or(again->>'lessons')::int<>30 or(again->>'checkpoints')::int<>8 or(again->>'score')::int<>16 then raise exception 'Wrong pilot counters';end if;
  insert into verne_path_results values(lang,expected_lesson,expected_stage,wrong_checks,failed_score,(result->>'score')::int,(result->>'total')::int,true);
 end loop;
end $test$;
select * from verne_path_results order by locale;
rollback;
