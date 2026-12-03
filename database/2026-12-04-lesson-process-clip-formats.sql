alter table ta_private.lesson_process_clips
  add column if not exists video_webm bytea check (octet_length(video_webm) between 10000 and 5000000);

create or replace function public.ta_lesson_process_clip(p_course text, p_lesson integer, p_format text)
returns text language plpgsql stable security definer set search_path='' as $$
declare actor uuid := auth.uid();
begin
  if p_format is null or p_format not in ('mp4','webm') then
    raise exception 'invalid_format' using errcode='22023';
  end if;
  if actor is null or not exists (
    select 1 from public.ta_enrollments
    where user_id=actor and course_slug=p_course and status='active' and expires_at>now()
  ) then
    raise exception 'course_not_owned' using errcode='42501';
  end if;
  return (
    select encode(case p_format when 'mp4' then c.video_mp4 else c.video_webm end,'base64')
    from public.ta_lessons l
    join ta_private.lesson_process_clips c
      on c.course_slug=l.course_slug and c.lesson_no=l.lesson_no
      and c.sha256=(l.material->'process_clip'->>'sha256')
    where l.course_slug=p_course and l.lesson_no=p_lesson
  );
end;
$$;
revoke all on function public.ta_lesson_process_clip(text,integer,text) from public, anon;
grant execute on function public.ta_lesson_process_clip(text,integer,text) to authenticated;
