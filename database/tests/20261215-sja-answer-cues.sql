-- Run with editorial access. Only aggregate outputs may leave this transaction.
-- For three questions per stage, two drawn, one correct response of each
-- length rank in each stage caps a fixed-rank guess at 8/16 for every draw.
begin read only;
with course as (
 select programme#>'{protectedAssessmentDraft,questions}' as bank
 from ta_norway_private.course_drafts where slug='no-sja-risikovurdering'
), languages(lang) as (values ('pl'),('nb'),('en')),
exam as (
 select lang, (j->>'stage')::int as stage, j->>'id' as id,
        j->'localized'->lang as item
 from course cross join lateral jsonb_array_elements(bank) j cross join languages
), labels as (
 select lang,stage,id, o->>'id' as choice, o->>'text' as label,
        o->>'id'=item->>'correctOptionId' as correct
 from exam cross join lateral jsonb_array_elements(item->'options') o
), final_ranks as (
 select lang,stage,id,
   count(*) filter (where length(label)<answer_len) as shorter
 from (select *,max(length(label)) filter(where correct) over(partition by lang,id) answer_len from labels) x
 group by lang,stage,id
 having count(*)=3 and count(distinct label)=3 and count(distinct choice)=3
    and count(*) filter(where correct)=1 and count(*) filter(where length(label)=answer_len)=1
), balanced as (
 select lang,stage from final_ranks where stage between 1 and 8
 group by lang,stage having count(*)=3 and count(distinct shorter)=3
), aligned as (
 select choice from labels group by choice
 having count(*)=3 and count(distinct lang)=3 and count(distinct id)=1
 and count(distinct correct)=1 and length(choice)>=16
), lesson_ranks as (
 select l.locale,l.lesson_no,count(*) filter(where length(o)<length(a->>'answer')) as shorter
 from ta_norway_private.lesson_drafts l
 cross join lateral (select l.material->'assessment' as a) question
 cross join lateral jsonb_array_elements_text(case when jsonb_typeof(a->'options')='array' then a->'options' else '[]'::jsonb end) with ordinality opt(o,i)
 where l.course_slug='no-sja-risikovurdering'
 group by l.locale,l.lesson_no
 having count(distinct o)=3 and count(*)=3
 and count(*) filter(where length(o)=length(a->>'answer'))=1
 and count(*) filter(where o=a->>'answer' and i-1=(a->>'correctOption')::int)=1
), starters as (
 select l.locale,l.lesson_no
 from ta_norway_private.lesson_drafts l
 cross join lateral jsonb_array_elements_text(case when jsonb_typeof(l.material#>'{assessment,options}')='array'
   then l.material#>'{assessment,options}' else '[]'::jsonb end) opt(o)
 where l.course_slug='no-sja-risikovurdering'
 group by l.locale,l.lesson_no
 having count(*)=3 and bool_and(trim(o) !~* '^(tak|nie|ja|nei|yes|no)([[:punct:]]|[[:space:]]|$)')
)
select
 (select count(*)=72 from starters) as descriptive_lesson_options,
 (select count(*)=72 from aligned) as unique_choices_across_languages,
 (select count(*)=24 from balanced) as balanced_in_each_stage,
 (select count(*)=9 from (select locale,shorter from lesson_ranks group by locale,shorter having count(*)=8) r) as balanced_lesson_options;
rollback;
