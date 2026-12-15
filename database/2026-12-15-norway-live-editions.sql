-- Owner-only snapshots of each distinct previous programme. The existing lesson history
-- stores individual material revisions. No grants, read-path changes or sales switches.
set local lock_timeout = '3s';
create table ta_norway_private.course_editorial_versions (
  course_slug text not null,
  programme jsonb not null,
  programme_md5 text not null check (programme_md5 = md5(programme::text)),
  recorded_at timestamptz not null default now(),
  primary key (course_slug, programme_md5)
);
alter table ta_norway_private.course_editorial_versions enable row level security;
revoke all on ta_norway_private.course_editorial_versions from public, anon, authenticated, service_role;

-- Only editorial transactions for the eight released courses are checked. An intentional,
-- separate commercial suspension stays under the control of the owner.
create function ta_norway_private.guard_course_edit()
returns trigger language plpgsql security invoker set search_path = '' as $guard$
declare
  code text;
  bank jsonb;
  h text;
  quote jsonb;
begin
  if tg_table_name = 'course_drafts' then code := old.slug;
  else code := old.course_slug; end if;
  if code not in ('no-fallsikring-teori','no-grunnleggende-hms','no-hms-for-ledere',
    'no-internkontroll','no-lift-teori','no-sja-risikovurdering','no-stillas-stiger-bruker','no-verneombud-40')
  then return null; end if;
  quote := public.ta_no_catalogue_quote(code);
  if quote is null or not exists (
    select 1 from jsonb_array_elements(public.ta_no_sale_offers()) a
    where a->>'slug'=code and a->>'mode'='released' and a->>'currency'='NOK'
      and a->'amount'=quote->'amount' and quote->>'currency'='NOK'
  ) then raise exception using errcode='P6101', message='Edit would leave a course unavailable'; end if;

  if tg_table_name = 'lesson_drafts' then
    if not exists (
      select 1 from ta_norway_private.lesson_drafts l where l.course_slug=code
        and l.lesson_no=old.lesson_no and l.locale=old.locale and l.status='draft'
        and l.material->>'stage'=old.material->>'stage'
        and nullif(btrim(l.material->>'title'),'') is not null
        and nullif(btrim(l.material->>'body'),'') is not null
        and nullif(btrim(l.material->>'exercise'),'') is not null
        and nullif(btrim(l.material->>'homework'),'') is not null
        and nullif(btrim(l.material#>>'{assessment,question}'),'') is not null
    ) then raise exception using errcode='P6102', message='Missing or incomplete live lesson'; end if;
    if tg_op='DELETE' or old.material is distinct from new.material then
      h := md5(old.material::text);
      insert into ta_norway_private.lesson_editorial_versions
        (course_slug,lesson_no,locale,revision,material,material_md5)
      values (code,old.lesson_no,old.locale,'auto-'||h,old.material,h)
      on conflict (course_slug,lesson_no,locale,revision) do nothing;
    end if;
  else
    select d.programme->'protectedAssessmentDraft' into bank from ta_norway_private.course_drafts d
      where d.slug=code and d.status='draft' and d.programme->>'published'='false'
        and d.programme->>'market'='NO' and d.programme->>'publicProgramme'='true';
    if bank is null or coalesce(jsonb_array_length(bank->'questions'),0)<24
      or coalesce(jsonb_array_length(bank->'checkpoints'),0)<>8
      or (select count(distinct q->>'id') from jsonb_array_elements(bank->'questions') q)
           <>jsonb_array_length(bank->'questions')
      or exists (
        select 1 from generate_series(1,8) s(n)
        where (select count(*) from jsonb_array_elements(bank->'questions') q where q->>'stage'=s.n::text)<2
           or (select count(*) from jsonb_array_elements(bank->'checkpoints') c where c->>'stage'=s.n::text)<>1
      ) or exists (
        select 1 from jsonb_array_elements(bank->'checkpoints') c, unnest(array['pl','nb','en']) z(lang)
        where nullif(btrim(c->'localized'->lang->>'task'),'') is null
      ) or exists (
        select 1 from jsonb_array_elements(bank->'questions') q,
          unnest(array['pl','nb','en']) z(lang), lateral (select q->'localized'->lang as t) tr
        where nullif(btrim(t->>'question'),'') is null or nullif(btrim(t->>'feedback'),'') is null
          or coalesce(jsonb_array_length(t->'options'),0)<2
          or (select count(*) from jsonb_array_elements(t->'options') o where o->>'id'=t->>'correctOptionId')<>1
          or (select count(distinct nullif(btrim(o->>'text'),'')) from jsonb_array_elements(t->'options') o)
             <>jsonb_array_length(t->'options')
      )
    then raise exception using errcode='P6103', message='Incomplete programme or exam'; end if;
    if tg_op='DELETE' or old.programme is distinct from new.programme then
      insert into ta_norway_private.course_editorial_versions(course_slug,programme_md5,programme)
        values (code,md5(old.programme::text),old.programme)
        on conflict (course_slug,programme_md5) do nothing;
    end if;
  end if;
  return null;
end $guard$;
revoke all on function ta_norway_private.guard_course_edit() from public, anon, authenticated, service_role;

create constraint trigger preserve_live_programme after update or delete
on ta_norway_private.course_drafts deferrable initially deferred
for each row execute function ta_norway_private.guard_course_edit();
create constraint trigger preserve_live_lesson after update or delete
on ta_norway_private.lesson_drafts deferrable initially deferred
for each row execute function ta_norway_private.guard_course_edit();
