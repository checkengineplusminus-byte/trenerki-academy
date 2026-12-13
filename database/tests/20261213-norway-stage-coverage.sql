-- Run with editorial access. The only output is aggregate test coverage.
-- Build the expected set from the protected lessons, independently of the learner API.
begin;
create temp table stage_coverage (
  course text, stage int, lang text, questions int, negative_checks int,
  primary key (course,stage,lang)
) on commit drop;

do $test$
declare
  ctx record;
  expected jsonb;
  displayed jsonb;
  correct jsonb;
  wrong jsonb;
  item jsonb;
  source jsonb;
  response jsonb;
  submitted jsonb;
  item_id text;
  n int;
  failures int;
  langs text[] := array['pl','nb','en'];
begin
  if (select count(*) from ta_norway_private.course_drafts) <> 8 then
    raise exception 'Expected the eight Norwegian programmes';
  end if;
  for ctx in
    select slug, stage, lang from ta_norway_private.course_drafts
      cross join generate_series(1,8) s(stage) cross join unnest(langs) t(lang)
  loop
    select jsonb_object_agg(l.lesson_no || '.' || c.i, c.v)
      into expected
      from ta_norway_private.lesson_drafts l
      cross join lateral jsonb_array_elements(l.material->'studyChecks') with ordinality c(v,i)
      where l.course_slug=ctx.slug and l.locale=ctx.lang and (l.material->>'stage')::int=ctx.stage;
    displayed := ta_norway_private.stage_quiz(ctx.slug,ctx.stage,ctx.lang);
    n := coalesce(jsonb_array_length(displayed),0);
    if n < 3 or n <> (select count(*) from jsonb_object_keys(expected))
       or n <> (select count(distinct q->>'id') from jsonb_array_elements(displayed) q)
       or n <> (select count(distinct lower(trim(q->>'question'))) from jsonb_array_elements(displayed) q) then
      raise exception 'Missing, recycled or duplicate items for % / % / %',ctx.slug,ctx.stage,ctx.lang;
    end if;

    correct := '{}';
    wrong := '{}';
    for item in select value from jsonb_array_elements(displayed) loop
      item_id := item->>'id';
      source := expected->item_id;
      if source is null or (item->>'sourceStage')::int is distinct from ctx.stage
        or item->>'question' is distinct from source->>'q'
        or exists (select from unnest(array['q','yes','no','why']) k where nullif(trim(source->>k),'') is null)
        or lower(trim(source->>'yes'))=lower(trim(source->>'no'))
        or jsonb_array_length(item->'options') is distinct from 2
        or item ?| array['yes','no','why','correctOptionId']
        or exists (select from unnest(array['yes','no']) k where not exists (
          select from jsonb_array_elements(item->'options') o
          where o->>'text'=source->>k and o->>'id'=md5(source->>k)
        )) then
        raise exception 'Invalid question % / % / % / %',ctx.slug,ctx.stage,ctx.lang,item_id;
      end if;
      correct := correct || jsonb_build_object(item_id,md5(source->>'yes'));
      wrong := wrong || jsonb_build_object(item_id,md5(source->>'no'));
    end loop;

    response := ta_norway_private.stage_quiz(ctx.slug,ctx.stage,ctx.lang,correct);
    if response->>'passed' is distinct from 'true' or (response->>'score')::int is distinct from n
      or (response->>'total')::int is distinct from n or response->'feedback' is distinct from '[]'::jsonb then
      raise exception 'Correct set rejected: % / % / %',ctx.slug,ctx.stage,ctx.lang;
    end if;
    failures := 0;
    for item_id in select jsonb_object_keys(expected) loop
      -- Change a single answer each time. Require feedback for exactly that item.
      foreach submitted in array array[
        correct - item_id,
        jsonb_set(correct,array[item_id],wrong->item_id),
        jsonb_set(correct,array[item_id],'null'::jsonb),
        jsonb_set(correct,array[item_id],to_jsonb('unknown'::text))
      ] loop
        response := ta_norway_private.stage_quiz(ctx.slug,ctx.stage,ctx.lang,submitted);
        if response->>'passed' is distinct from 'false' or (response->>'score')::int is distinct from n-1
          or (response->>'total')::int is distinct from n
          or response->'feedback' is distinct from jsonb_build_array(
            jsonb_build_object('id',item_id,'why',expected->item_id->>'why')) then
          raise exception 'Invalid feedback: % / % / % / %',ctx.slug,ctx.stage,ctx.lang,item_id;
        end if;
        failures := failures+1;
      end loop;
    end loop;
    foreach submitted in array array[
      '{}'::jsonb, wrong, correct || '{"extra":"unexpected"}'::jsonb, '[]'::jsonb
    ] loop
      response := ta_norway_private.stage_quiz(ctx.slug,ctx.stage,ctx.lang,submitted);
      if response->>'passed' is distinct from 'false' then
        raise exception 'Invalid submission passed: % / % / %',ctx.slug,ctx.stage,ctx.lang;
      end if;
      failures := failures+1;
    end loop;
    insert into stage_coverage values(ctx.slug,ctx.stage,ctx.lang,n,failures);
  end loop;
  if exists (select from stage_coverage group by course,stage
      having count(*)<>3 or min(questions)<>max(questions)) then
    raise exception 'Different numbers of questions across languages';
  end if;
end $test$;
select count(distinct course) courses, count(distinct (course,stage)) stages,
  count(*) localized_exams, sum(questions) localized_items, sum(negative_checks) negative_checks
from stage_coverage;
rollback;
