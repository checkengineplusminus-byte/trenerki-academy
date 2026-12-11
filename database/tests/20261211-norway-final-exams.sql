-- Every final ends with a scored exam covering all eight stages.
do $audit$
declare c record; item jsonb; lang text; stage_no int;
begin
 if (select count(*) from ta_norway_private.course_drafts)<>8 then raise exception 'Expected eight courses';end if;
 for c in select slug,programme->'protectedAssessmentDraft' bank from ta_norway_private.course_drafts loop
  if jsonb_array_length(c.bank->'questions')<>24 or (select count(distinct q->>'id') from jsonb_array_elements(c.bank->'questions') q)<>24 then raise exception 'Final bank size';end if;
  for stage_no in 1..8 loop
   if (select count(*) from jsonb_array_elements(c.bank->'questions') q where (q->>'stage')::int=stage_no)<>3 then raise exception 'Final stage coverage';end if;
  end loop;
  for item in select value from jsonb_array_elements(c.bank->'questions') loop
   if item->>'kind'<>'single-choice' then raise exception 'Final must return an immediate score';end if;
   foreach lang in array array['pl','nb','en'] loop
    if length(item->'localized'->lang->>'question')<12 or length(item->'localized'->lang->>'feedback')<12
     or jsonb_array_length(item->'localized'->lang->'options')<2
     or (select count(distinct o->>'text') from jsonb_array_elements(item->'localized'->lang->'options') o)<>jsonb_array_length(item->'localized'->lang->'options')
     or (select count(*) from jsonb_array_elements(item->'localized'->lang->'options') o where o->>'id'=item->'localized'->lang->>'correctOptionId')<>1
     or item->'localized'->lang->>'correctOptionId'<>item->'localized'->'nb'->>'correctOptionId' then raise exception 'Invalid localized final item';end if;
   end loop;
  end loop;
 end loop;
 if has_function_privilege('anon','ta_norway_private.exam_review(jsonb,jsonb,text)','execute')
  or has_function_privilege('authenticated','ta_norway_private.exam_review(jsonb,jsonb,text)','execute') then raise exception 'Private exam helper exposed';end if;
end $audit$;
select 8 courses,192 final_questions,576 localized_questions;
