-- Authored lesson photographs are not public catalogue assets.
-- No learner progress, purchases, answers or certificates are changed.
create table if not exists ta_private.lesson_content_snapshots (
 revision text not null,
 course_slug text not null,
 lesson_no integer not null,
 material jsonb not null,
 lesson_updated_at timestamptz not null,
 captured_at timestamptz not null default now(),
 primary key(revision,course_slug,lesson_no)
);
alter table ta_private.lesson_content_snapshots enable row level security;
revoke all on ta_private.lesson_content_snapshots from public,anon,authenticated;
create table if not exists ta_private.lesson_photographs (
 course_slug text not null,
 lesson_no integer not null,
 photo_no integer not null check(photo_no between 1 and 200),
 title text not null check(length(title)>3),
 alt text not null check(length(alt)>12),
 learning_goal text not null check(length(learning_goal)>12),
 width_px integer not null check(width_px>=1200),
 height_px integer not null check(height_px>=675),
 image_webp bytea not null check(octet_length(image_webp)>10000),
 review_sha256 text not null,
 visual_review jsonb not null,
 created_at timestamptz not null default now(),
 primary key(course_slug,lesson_no,photo_no),
 foreign key(course_slug,lesson_no) references public.ta_lessons(course_slug,lesson_no),
 check(coalesce(visual_review->>'faces_visible','')='false'),
 check(review_sha256=encode(extensions.digest(image_webp,'sha256'),'hex'))
);
alter table ta_private.lesson_photographs enable row level security;
revoke all on ta_private.lesson_photographs from public,anon,authenticated;

create or replace function public.ta_lesson_photographs(p_course text,p_lesson integer,p_photo integer default null)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); result jsonb;
begin
 if actor is null then raise exception 'login_required' using errcode='42501'; end if;
 if p_course is null or p_course !~ '^[a-z0-9][a-z0-9_-]{1,79}$' or p_lesson is null or p_lesson not between 0 and 199 or (p_photo is not null and p_photo not between 1 and 200) then
  raise exception 'invalid_input' using errcode='22023';
 end if;
 if not exists(select 1 from public.ta_enrollments e where e.user_id=actor and e.course_slug=p_course and e.status='active' and e.expires_at>now()) then
  raise exception 'course_not_owned' using errcode='42501';
 end if;
 if not exists(select 1 from public.ta_lessons l where l.course_slug=p_course and l.lesson_no=p_lesson and (l.material->>'photos_count') ~ '^[1-9][0-9]*$') then
  return case when p_photo is null then '[]'::jsonb else null end;
 end if;
 if p_photo is null then
  select coalesce(jsonb_agg(jsonb_build_object('n',photo_no,'title',title,'alt',alt,'goal',learning_goal,'width',width_px,'height',height_px) order by photo_no),'[]'::jsonb)
   into result from ta_private.lesson_photographs where course_slug=p_course and lesson_no=p_lesson;
 else
  select jsonb_build_object('n',photo_no,'image',encode(image_webp,'base64')) into result
   from ta_private.lesson_photographs where course_slug=p_course and lesson_no=p_lesson and photo_no=p_photo;
 end if;
 return result;
end;
$$;
revoke all on function public.ta_lesson_photographs(text,integer,integer) from public,anon;
grant execute on function public.ta_lesson_photographs(text,integer,integer) to authenticated;
