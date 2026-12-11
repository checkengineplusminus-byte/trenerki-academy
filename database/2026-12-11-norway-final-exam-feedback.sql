-- Show scored answers from the closed attempt snapshot, after submission only.
create or replace function ta_norway_private.exam_review(p_items jsonb,p_answers jsonb,p_lang text)
returns jsonb language sql immutable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',q->>'id','stage',q->'stage','question',q->'localized'->p_lang->>'question',
  'passed',p_answers->>(q->>'id')=q->'localized'->'nb'->>'correctOptionId',
  'selected',(select o->>'text' from jsonb_array_elements(q->'localized'->p_lang->'options') o where o->>'id'=p_answers->>(q->>'id')),
  'correct',(select o->>'text' from jsonb_array_elements(q->'localized'->p_lang->'options') o where o->>'id'=q->'localized'->'nb'->>'correctOptionId'),
  'explanation',q->'localized'->p_lang->>'feedback') order by n),'[]'::jsonb)
 from jsonb_array_elements(p_items) with ordinality items(q,n) where q->>'kind'='single-choice';
$$;
revoke all on function ta_norway_private.exam_review(jsonb,jsonb,text) from public,anon,authenticated;

do $migration$
declare definition text; before_edit text; after_edit text; signature text;
begin
 definition:=pg_get_functiondef('ta_norway_private.study(text,text,text,uuid,jsonb)'::regprocedure);
 before_edit:=$a$'feedback',attempt->'feedback','certificateEligible',false); end if;$a$;
 after_edit:=$b$'feedback',attempt->'feedback','review',case when attempt->>'status' in ('passed','failed') then ta_norway_private.exam_review(attempt->'items',attempt->'answers',p_lang) end,'certificateEligible',false); end if;$b$;
 if strpos(definition,before_edit)=0 then raise exception 'Unexpected final exam read';end if;
 execute replace(definition,before_edit,after_edit);
 definition:=pg_get_functiondef('public.ta_sja_pilot_v1(uuid,text,text,jsonb)'::regprocedure);
 before_edit:=$a$'score',p.exam->'score','total',16,'pilotOnly',true,'certificateEligible',false); end if;$a$;
 after_edit:=$b$'score',p.exam->'score','total',16,'review',ta_norway_private.exam_review(p.exam->'items',p.exam->'answers',p_locale),'pilotOnly',true,'certificateEligible',false); end if;$b$;
 if strpos(definition,before_edit)=0 then raise exception 'Unexpected SJA final exam read';end if;
 execute replace(definition,before_edit,after_edit);
 foreach signature in array array['ta_norway_private.read_lesson_photos(text,integer,text,integer)','ta_norway_private.library_photos(text,integer,text,integer)'] loop
  definition:=pg_get_functiondef(signature::regprocedure);
  if signature like '%read_lesson_photos%' then
   before_edit:=$a$'title',p.labels->p_lang->>'title'$a$;
   after_edit:=$b$'title',p.labels->p_lang->>'title','check',p.labels->p_lang->'check'$b$;
  else
   before_edit:=$a$'title',labels->p_lang->>'title'$a$;
   after_edit:=$b$'title',labels->p_lang->>'title','check',labels->p_lang->'check'$b$;
  end if;
  if strpos(definition,before_edit)=0 then raise exception 'Unexpected photographic exercise reader';end if;
  execute replace(definition,before_edit,after_edit);
 end loop;
end $migration$;
