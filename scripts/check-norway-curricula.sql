-- Aggregate-only editorial audit. Rollback also leaves the caller's role unchanged.
begin;
do $test$
declare
  owner_id uuid;
  lang text;
  c jsonb;
  outline jsonb;
  item jsonb;
  lesson jsonb;
  bank jsonb;
  count_read int := 0;
begin
  select user_id into strict owner_id from public.ta_admins where role = 'owner';
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  set local role authenticated;
  foreach lang in array array['nb','pl','en'] loop
    if jsonb_array_length(public.ta_no_reader(lang)) is distinct from 8 then raise exception 'Catalog incomplete: %',lang; end if;
    for c in select value from jsonb_array_elements(public.ta_no_reader(lang)) loop
      outline := public.ta_no_reader(lang,c->>'slug');
      if jsonb_array_length(outline->'stages') is distinct from 8
         or (select array_agg((e->>'number')::int order by (e->>'number')::int) from jsonb_array_elements(outline->'lessons') e)
          is distinct from array(select generate_series(1,30)) then raise exception 'Outline incomplete: %',c->>'slug'; end if;
      for item in select value from jsonb_array_elements(outline->'lessons') loop
        lesson := public.ta_no_reader(lang,c->>'slug',(item->>'number')::int);
        if lesson->>'title' is distinct from item->>'title' or lesson->'stage' is distinct from item->'stage'
          or exists(select 1 from unnest(array['goal','body','question','modelAnswer','exercise','homework','curiosity']) k where coalesce(length(trim(lesson->>k)),0)=0)
          or coalesce(jsonb_array_length(lesson->'tips'),0)<2
          or coalesce(lesson->'illustration'->>'alt','')=''
          or not coalesce(xml_is_well_formed_document(lesson->'illustration'->>'svg'),false)
          then raise exception 'Incomplete lesson: %, %, %',c->>'slug',lang,item->>'number'; end if;
        count_read:=count_read+1;
      end loop;
    end loop;
  end loop;
  reset role;
  if count_read <> 720 then raise exception 'Read % records',count_read; end if;
  if exists(select 1 from ta_norway_private.lesson_drafts where status='draft' group by course_slug,locale
    having count(distinct material->>'exercise')<>30 or count(distinct material->>'homework')<>30) then
    raise exception 'Repeated exercise or homework within a course and language'; end if;
  for bank in select programme->'protectedAssessmentDraft' from ta_norway_private.course_drafts where status='draft' loop
    if jsonb_array_length(bank->'questions') is distinct from 24
       or jsonb_array_length(bank->'checkpoints') is distinct from 8
       or (select count(distinct q->>'id') from jsonb_array_elements(bank->'questions') q)<>24
       or exists(select 1 from generate_series(1,8) s where
         (select count(*) from jsonb_array_elements(bank->'questions') q where (q->>'stage')::int=s)<>3
         or (select count(*) from jsonb_array_elements(bank->'checkpoints') q where (q->>'stage')::int=s)<>1)
       then raise exception 'Incomplete assessment'; end if;
    foreach lang in array array['nb','pl','en'] loop
      if exists(select 1 from jsonb_array_elements(bank->'questions') q where coalesce(q->'localized'->lang->>'question','')=''
        or coalesce(q->'localized'->lang->>'feedback','')='')
        or exists(select 1 from jsonb_array_elements(bank->'checkpoints') cp where coalesce(cp->'localized'->lang->>'task','')=''
        or coalesce(cp->'localized'->lang->>'rubric','')='') then raise exception 'Missing assessment localization: %',lang; end if;
    end loop;
  end loop;
end;
$test$;
select '720 localized lessons read, 192 bank items and 64 checkpoints checked' as result;
rollback;
