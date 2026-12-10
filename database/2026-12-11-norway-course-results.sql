-- Public catalogue prices are independent from the availability of checkout.
create function public.ta_no_catalogue_quote(p_slug text) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('slug',d.slug,'title',d.programme->'title','amount',d.planned_price_ore,'currency','NOK')
 from ta_norway_private.course_drafts d join ta_norway_private.sale_offers o using(slug)
 where d.slug=p_slug and d.programme->>'market'='NO'
 and d.programme->>'publicProgramme'='true' and d.planned_price_ore>0
$$;
revoke all on function public.ta_no_catalogue_quote(text) from public;
grant execute on function public.ta_no_catalogue_quote(text) to anon,authenticated,service_role;

-- Keep evidence of theory completion separately from pilot and workplace documents.
create table ta_norway_private.theory_completions (
 attempt_id uuid primary key,
 order_id uuid not null references ta_norway_private.sale_orders(id),
 titles jsonb not null,
 result jsonb not null
);
alter table ta_norway_private.theory_completions enable row level security;
revoke all on ta_norway_private.theory_completions from public,anon,authenticated;
create index theory_completion_order on ta_norway_private.theory_completions(order_id);

create function ta_norway_private.record_theory_completion() returns trigger
language plpgsql security definer set search_path='' as $$
declare
 course text; started timestamptz; finished timestamptz; purchase uuid; verified jsonb;
begin
 if tg_table_name='sja_pilot_progress' then
  course:='no-sja-risikovurdering';
  started:=(new.lessons->'1'->>'submittedAt')::timestamptz;
 else
  course:=new.course_slug;
  select min((item->>'submittedAt')::timestamptz) into started
  from jsonb_each(new.portfolio) as entry(k,item) where item->>'kind'='lesson';
 end if;
 finished:=coalesce(new.exam->>'reviewedAt',new.exam->>'submittedAt')::timestamptz;
 select o.id into purchase from ta_norway_private.sale_orders o
 where o.user_id=new.user_id and o.course_slug=course and o.state='paid' and o.sale_mode='released'
 and o.paid_at<=started and started<=finished and finished<=o.access_until
 order by o.paid_at desc limit 1;
 if purchase is null then return new; end if;
 verified:=ta_norway_private.participant_pilot_record(course,'nb',new.user_id);
 insert into ta_norway_private.theory_completions(attempt_id,order_id,titles,result)
 select (verified->>'id')::uuid,purchase,d.programme->'title',
  verified||jsonb_build_object('type','theory_completion')
 from ta_norway_private.course_drafts d where d.slug=course
 on conflict(attempt_id) do nothing;
 return new;
end;
$$;
revoke all on function ta_norway_private.record_theory_completion() from public,anon,authenticated;
create trigger issue_sja_theory after update of exam on ta_norway_private.sja_pilot_progress
 for each row when(new.exam->>'status'='passed' and old.exam->>'status' is distinct from 'passed')
 execute function ta_norway_private.record_theory_completion();
create trigger issue_study_theory after update of exam on ta_norway_private.study_work
 for each row when(new.exam->>'status'='passed' and old.exam->>'status' is distinct from 'passed')
 execute function ta_norway_private.record_theory_completion();

create function public.ta_no_study_result(p_course text,p_lang text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare snapshot jsonb;
begin
 if auth.uid() is null or p_lang is null or p_lang not in ('pl','nb','en') then
  raise exception 'record_unavailable' using errcode='42501';
 end if;
 select a.result||jsonb_build_object('title',a.titles->p_lang) into snapshot
 from ta_norway_private.theory_completions a join ta_norway_private.sale_orders o on o.id=a.order_id
 where o.user_id=auth.uid() and o.course_slug=p_course and o.state='paid'
 order by (a.result->>'completedAt')::timestamptz desc limit 1;
 if found then return snapshot; end if;
 return ta_norway_private.participant_pilot_record(p_course,p_lang,auth.uid());
end;
$$;
revoke all on function public.ta_no_study_result(text,text) from public,anon;
grant execute on function public.ta_no_study_result(text,text) to authenticated;
