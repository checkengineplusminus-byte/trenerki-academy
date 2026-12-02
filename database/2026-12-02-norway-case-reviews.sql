-- Editorial walkthrough submissions are kept separate from learner achievements.
create table ta_norway_private.editorial_submissions (
 course_slug text primary key references ta_norway_private.course_drafts(slug),
 assignment text not null, response text not null, homework text not null,
 revision uuid not null default gen_random_uuid(), status text not null default 'pending'
 check (status in ('pending','accepted','revise')), feedback text,
 reviewed_by uuid references auth.users(id), reviewed_at timestamptz
);
alter table ta_norway_private.editorial_submissions enable row level security;
revoke all on ta_norway_private.editorial_submissions from public, anon, authenticated;

create function ta_norway_private.case_review(p_course text, p_revision uuid, p_decision text, p_feedback text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 actor uuid := auth.uid();
 result jsonb;
begin
 if not exists(select 1 from ta_norway_private.sja_pilot_reviewers r
     join public.ta_admins a on a.user_id=r.user_id and a.role='owner' where r.user_id=actor and r.active)
 then raise exception 'reviewer_required' using errcode='42501'; end if;
 if p_decision is not null then
   if p_decision not in ('accepted','revise') or length(trim(coalesce(p_feedback,''))) not between 10 and 4000
      then raise exception 'invalid_review' using errcode='22023'; end if;
   update ta_norway_private.editorial_submissions set status=p_decision, feedback=trim(p_feedback),
     reviewed_by=actor, reviewed_at=now(), revision=gen_random_uuid()
     where course_slug=p_course and revision=p_revision;
   if not found then raise exception 'review_changed' using errcode='40001'; end if;
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('slug',s.course_slug,'title',c.programme->'title'->'pl',
   'assignment',s.assignment,'answer',s.response,'homework',s.homework,'status',s.status,
   'revision',s.revision,'feedback',s.feedback) order by s.course_slug), '[]'::jsonb) into result
 from ta_norway_private.editorial_submissions s join ta_norway_private.course_drafts c on c.slug=s.course_slug
 where p_course is null or s.course_slug=p_course;
 return result;
end;
$$;
revoke all on function ta_norway_private.case_review(text,uuid,text,text) from public,anon,authenticated;
grant execute on function ta_norway_private.case_review(text,uuid,text,text) to authenticated;
create function public.ta_no_case_review(p_course text default null, p_revision uuid default null, p_decision text default null,p_feedback text default null)
returns jsonb language sql security invoker set search_path=''
return ta_norway_private.case_review(p_course,p_revision,p_decision,p_feedback);
revoke all on function public.ta_no_case_review(text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.ta_no_case_review(text,uuid,text,text) to authenticated;
