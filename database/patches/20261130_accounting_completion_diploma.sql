-- Preserve existing function ownership and execution privileges.
CREATE OR REPLACE FUNCTION public.ta_issue_diploma(p_user uuid, p_session uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  exam public.ta_exam_sessions%rowtype;
  course public.ta_courses%rowtype;
  diploma public.ta_certificates%rowtype;
  demo boolean;
begin
  select * into strict exam from public.ta_exam_sessions
  where id=p_session and user_id=p_user and status='passed' and correct_count>=6;
  select * into strict course from public.ta_courses where slug=exam.course_slug;
  -- An accounting diploma attests successful completion of this private
  -- educational programme, not professional accreditation. A historic demo
  -- attempt is never promoted. For the other courses the existing rule stays.
  if exam.course_slug='ksiegowosc-od-podstaw' and not exam.is_demo then
    if not exists (
      select 1 from public.ta_enrollments e where e.user_id=p_user
       and e.course_slug=exam.course_slug and e.status='active' and e.expires_at>now()
    ) then
      raise exception 'Brak aktywnego dostępu do kursu.' using errcode='42501';
    end if;
    if (select count(*) from public.ta_accounting_core_materials_v3 m
      where m.topic_no between 1 and 100 and jsonb_typeof(m.material->'exercises')='array'
       and jsonb_array_length(m.material->'exercises')=8
       and length(coalesce(m.body_text,''))>1000
       and jsonb_typeof(m.material->'practice')='object')<>100
     or (select count(*) from public.ta_accounting_core_materials_v3 m
       cross join lateral jsonb_array_elements(m.material->'exercises') x
       join public.ta_accounting_core_answers_v3 a
        on a.topic_no=m.topic_no and a.exercise_id=x->>'id' and a.user_id=p_user
       where length(btrim(a.answer))>0)<>800
     or (select count(*) from public.ta_accounting_core_homework_v3 h where h.user_id=p_user
        and h.topic_no between 1 and 100 and h.submitted_at is not null
        and h.version>=1 and char_length(btrim(h.response))>=120 and char_length(h.response)<=10000)<>100
     or (select count(*) from jsonb_array_elements(exam.history) h where h->'correct'='true'::jsonb)<6
     or exam.phase<>'passed' or exam.grading_mode<>'choice'
    then
      raise exception 'Niekompletne zaliczenie programu księgowości.' using errcode='22023';
    end if;
    -- Exact correctness and the practical month are checked in the exam
    -- endpoint before every action. Only service_role may call this RPC.
    demo := false;
  else
    demo := exam.is_demo or not exists (
      select 1 from public.ta_course_previews where course_slug=exam.course_slug and review_status='approved'
    );
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text || '/' || exam.course_slug,0));
  insert into public.ta_exam_results(user_id,course_slug,score_percent,passed,assessed_at,exam_session_id)
  values(p_user,exam.course_slug,least(100,round(exam.correct_count::numeric*100/greatest(1,jsonb_array_length(exam.history))))::smallint,
    true,exam.updated_at,exam.id)
  on conflict (exam_session_id) where exam_session_id is not null do nothing;

  -- A revoked document for the same attempt stays revoked.
  select * into diploma from public.ta_certificates
  where user_id=p_user and course_slug=exam.course_slug and (
    exam_session_id=p_session or (is_demo=demo and revoked_at is null)
  ) order by revoked_at nulls first,issued_at desc limit 1;
  if not found then
    insert into public.ta_certificates(user_id,course_slug,holder_name,title_pl,title_en,issued_at,is_demo,exam_session_id)
    values(p_user,exam.course_slug,exam.holder_name,coalesce(nullif(course.certificate_pl,''),course.title_pl),
      coalesce(nullif(course.certificate_en,''),nullif(course.title_en,''),course.title_pl),exam.updated_at,demo,exam.id)
    returning * into diploma;
  end if;
  return to_jsonb(diploma) - 'user_id' - 'exam_session_id';
end $function$

