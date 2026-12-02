alter table ta_norway_private.lesson_photos add column motion_mp4 bytea;
create or replace function ta_norway_private.read_lesson_photos(p_course text,p_lesson integer,p_lang text,p_photo integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid(); stage_no int;
begin
 if actor is null or p_lang is null or p_lang not in ('pl','nb','en') or p_lesson is null or p_lesson<1 or p_photo<=0 then
   raise exception 'invalid_request' using errcode='22023';
 end if;
 select (l.material->>'stage')::int into stage_no from ta_norway_private.lesson_drafts l
 where l.course_slug=p_course and l.lesson_no=p_lesson and l.locale=p_lang;
 if stage_no is null then raise exception 'unknown_lesson' using errcode='22023'; end if;
 if not exists(select 1 from public.ta_admins where user_id=actor and role='owner') then
   if p_course='no-sja-risikovurdering' then
     if not exists(select 1 from ta_norway_private.sja_pilot_learners s left join ta_norway_private.sja_pilot_progress w using(user_id)
       where s.user_id=actor and s.active and coalesce(w.next_lesson,1)>=p_lesson) then
       raise exception 'access_denied' using errcode='42501';
     end if;
   elsif not exists(select 1 from ta_norway_private.study_seats s left join ta_norway_private.study_work w using(user_id,course_slug)
      where s.user_id=actor and s.course_slug=p_course and s.active and coalesce(w.position,1)>=p_lesson+stage_no-1) then
       raise exception 'access_denied' using errcode='42501';
   end if;
 end if;
 if p_photo is null then
   return (select coalesce(jsonb_agg(jsonb_build_object('n',p.photo_no,'title',p.labels->p_lang->>'title','alt',p.labels->p_lang->>'alt',
     'width',p.width_px,'height',p.height_px,'motion',case when p.motion_mp4 is not null then p.labels->p_lang->>'motion' end) order by p.photo_no),'[]'::jsonb)
     from ta_norway_private.lesson_photos p where p.course_slug=p_course and p.lesson_no=p_lesson);
 end if;
 return (select to_jsonb(replace(encode(p.image_webp,'base64'),chr(10),'')) from ta_norway_private.lesson_photos p
   where p.course_slug=p_course and p.lesson_no=p_lesson and p.photo_no=p_photo);
end $$;

create function ta_norway_private.read_lesson_motion(p_course text,p_lesson integer,p_lang text,p_photo integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform ta_norway_private.read_lesson_photos(p_course,p_lesson,p_lang,null);
 return (select to_jsonb(replace(encode(p.motion_mp4,'base64'),chr(10),'')) from ta_norway_private.lesson_photos p
  where p.course_slug=p_course and p.lesson_no=p_lesson and p.photo_no=p_photo and p.motion_mp4 is not null);
end $$;
revoke all on function ta_norway_private.read_lesson_motion(text,integer,text,integer) from public,anon;
grant execute on function ta_norway_private.read_lesson_motion(text,integer,text,integer) to authenticated;
create function public.ta_no_lesson_motion(p_course text,p_lesson integer,p_lang text,p_photo integer)
returns jsonb language sql stable set search_path='' return ta_norway_private.read_lesson_motion(p_course,p_lesson,p_lang,p_photo);
revoke all on function public.ta_no_lesson_motion(text,integer,text,integer) from public,anon;
grant execute on function public.ta_no_lesson_motion(text,integer,text,integer) to authenticated;
notify pgrst,'reload schema';