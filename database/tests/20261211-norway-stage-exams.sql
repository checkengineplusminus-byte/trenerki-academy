-- Check every stage and language against the authored answers and feedback.
begin;
with all_stages as (select distinct course_slug,(material->>'stage')::int stage,locale from ta_norway_private.lesson_drafts),
groups as(select *,ta_norway_private.stage_quiz(course_slug,stage,locale) display from all_stages),
items as(select g.course_slug,g.stage,g.locale,q,
 l.lesson_no::text||'.'||i.ordinality::text id,i.value item
 from groups g cross join lateral jsonb_array_elements(g.display) q join ta_norway_private.lesson_drafts l
 on l.course_slug=g.course_slug and l.locale=g.locale and l.lesson_no=split_part(q->>'id','.',1)::int
 cross join lateral jsonb_array_elements(l.material->'studyChecks') with ordinality i where i.ordinality=split_part(q->>'id','.',2)::int),
answers as(select course_slug,stage,locale,count(*) n,count(distinct q->>'question') distinct_questions,
 bool_and(length(item->>'why')>10 and item->>'yes'<>item->>'no' and (q->>'sourceStage')::int<=stage) valid,
 jsonb_object_agg(id,md5(item->>'yes')) good,jsonb_object_agg(id,md5(item->>'no')) wrong from items group by 1,2,3),
results as(select *,ta_norway_private.stage_quiz(course_slug,stage,locale,good) result,ta_norway_private.stage_quiz(course_slug,stage,locale,wrong) failed from answers)
select count(*) stage_versions,sum(n) question_versions,min(n) smallest_exam,max(n) largest_exam,count(*) filter(where not valid or n<3 or distinct_questions<>n or result->>'passed'<>'true' or failed->>'passed'<>'false' or jsonb_array_length(failed->'feedback')<>n) errors from results;
rollback;
