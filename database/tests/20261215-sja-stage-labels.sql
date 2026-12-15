-- Privileged SJA regression, no paid text or answer keys in results.
-- Check that display-only labels preserve all pre-existing IDs and grades.
begin read only;
do $test$
declare
 lang text; st int; slug constant text:='no-sja-risikovurdering';
 shown jsonb; answers jsonb; rejected jsonb; valid_pairs int;
 n int; balanced int; total int; longer_correct int;
begin
 foreach lang in array array['pl','nb','en'] loop
  total:=0; balanced:=0;
  for st in 1..8 loop
   shown:=ta_norway_private.stage_quiz(slug,st,lang);
   with source as (
    select lesson_no::text||'.'||i::text id,v
    from ta_norway_private.lesson_drafts
    cross join lateral jsonb_array_elements(material->'studyChecks') with ordinality items(v,i)
    where course_slug=slug and locale=lang
   )
   select count(*),jsonb_object_agg(id,md5(v->>'yes')),jsonb_object_agg(id,md5(v->>'no')),
    count(*) filter(where length(v->>'yes')>length(label)),
    count(*) filter(where jsonb_array_length(q->'options')=2 and length(label)>0
     and length(label)<>length(v->>'yes') and q->>'question'=v->>'q'
     and q->'options' @> jsonb_build_array(jsonb_build_object('id',md5(v->>'yes'),'text',v->>'yes')))
   into n,answers,rejected,longer_correct,valid_pairs
   from source join jsonb_array_elements(shown) q on id=q->>'id'
   cross join lateral (select o->>'text' label from jsonb_array_elements(q->'options') o
    where o->>'id'=md5(v->>'no')) labels;
   if n<3 or n<>jsonb_array_length(shown) or n is distinct from valid_pairs
      or (ta_norway_private.stage_quiz(slug,st,lang,answers)->>'passed') is distinct from 'true'
      or (ta_norway_private.stage_quiz(slug,st,lang,rejected)->>'score') is distinct from '0'
   then raise exception 'Stage compatibility failure % %',lang,st; end if;
   total:=total+n; balanced:=balanced+longer_correct;
  end loop;
  if total<>33 or balanced not between 16 and 17 then raise exception 'Review length cue %',lang;end if;
 end loop;
end $test$;
select true as compatible;
rollback;
