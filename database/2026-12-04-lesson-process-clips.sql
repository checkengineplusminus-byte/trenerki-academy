-- Draft clips are kept separately from the learner-facing lesson metadata.
create table if not exists ta_private.lesson_process_clips (
  course_slug text not null,
  lesson_no integer not null,
  sha256 text not null,
  video_mp4 bytea not null,
  primary key (course_slug, lesson_no, sha256),
  foreign key (course_slug,lesson_no) references public.ta_lessons(course_slug,lesson_no),
  check (octet_length(video_mp4) between 10000 and 5000000),
  check (sha256 = encode(extensions.digest(video_mp4,'sha256'),'hex'))
);
alter table ta_private.lesson_process_clips enable row level security;
revoke all on ta_private.lesson_process_clips from public, anon, authenticated;

create or replace function public.ta_lesson_process_clip(p_course text, p_lesson integer)
returns text language plpgsql stable security definer set search_path='' as $$
declare actor uuid := auth.uid();
begin
  if actor is null or not exists (
    select 1 from public.ta_enrollments
    where user_id = actor and course_slug = p_course and status = 'active' and expires_at > now()
  ) then
    raise exception 'course_not_owned' using errcode='42501';
  end if;
  return (
    select encode(c.video_mp4,'base64')
    from public.ta_lessons l
    join ta_private.lesson_process_clips c
      on c.course_slug=l.course_slug and c.lesson_no=l.lesson_no
      and c.sha256=l.material->'process_clip'->>'sha256'
    where l.course_slug=p_course and l.lesson_no=p_lesson
  );
end;
$$;
revoke all on function public.ta_lesson_process_clip(text,integer) from public, anon;
grant execute on function public.ta_lesson_process_clip(text,integer) to authenticated;
