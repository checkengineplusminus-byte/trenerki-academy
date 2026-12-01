-- SJA draft regression: read-only; execute only through a privileged database connection.
-- Returns counts/booleans, never paid content, question text or answer keys.
-- Passing this checks structure and protection, not instructional quality or publication eligibility.
with
course as (
  select programme, status from ta_norway_private.course_drafts
  where slug = 'no-sja-risikovurdering'
),
lessons as (
  select lesson_no, locale, material, status
  from ta_norway_private.lesson_drafts where course_slug = 'no-sja-risikovurdering'
),
langs(locale) as (values ('nb'), ('pl'), ('en')),
expected as (select locale, n from langs cross join generate_series(1,30) n),
questions as (
  select j from course cross join lateral
  jsonb_array_elements(programme->'protectedAssessmentDraft'->'questions') j
),
question_langs as (select j, locale from questions cross join langs),
checkpoint_langs as (
  select j, locale from course cross join lateral
  jsonb_array_elements(programme->'protectedAssessmentDraft'->'checkpoints') j cross join langs
),
stage_counts as (
  select (j->>'stage')::int stage, count(*) n from questions group by 1
),
ranked as (
  select trial,j->>'id' id,(j->>'stage')::int stage,
    row_number() over(partition by trial,j->>'stage' order by random()) rn
  from questions cross join generate_series(1,20) trial
),
trial_counts as (
  select trial,count(*) n,count(distinct id) unique_n,count(distinct stage) stages
  from ranked where rn<=2 group by trial
),
results as (
  select '30 contiguous lessons × 3 languages' test,
    (select count(*)=90 and count(distinct (lesson_no,locale))=90 from lessons)
    and not exists (select 1 from expected e left join lessons l on l.locale=e.locale and l.lesson_no=e.n where l.lesson_no is null) pass
  union all select '8 stages per language',
    (select count(*)=3 and bool_and(n=8) from (select locale,count(distinct material->>'stage') n from lessons group by locale) s)
  union all select '90 draft records with required content fields',
    (select count(*)=90 from lessons where status='draft' and length(material->>'body')>=600
      and material ?& array['goal','exercise','homework','curiosity','commonMistakes','tips','assessment','illustration','estimatedMinutes']
      and (material?'scenario' or (lesson_no=30 and jsonb_array_length(material->'capstone'->'scenarios')>=3))
      and jsonb_array_length(material->'tips')>=2
      and material->'assessment' ?& array['question','answer','feedback']
      and material->>'humanExpertApproved'='false')
  union all select '90 well-formed SVG illustrations and alt texts',
    (select count(*)=90 from lessons where length(material->'illustration'->>'alt')>0
      and xml_is_well_formed_document(material->'illustration'->>'svg'))
  union all select '24 unique protected bank items; 3 per stage',
    (select count(*)=24 and count(distinct j->>'id')=24 from questions)
    and (select count(*)=8 and bool_and(stage between 1 and 8 and n=3) from stage_counts)
  union all select '72 localized questions with exactly one correct option ID',
    (select count(*)=72 from question_langs where length(j->'localized'->locale->>'question')>10
      and length(j->'localized'->locale->>'feedback')>10
      and jsonb_array_length(j->'localized'->locale->'options')=3
      and (select count(distinct o->>'id') from jsonb_array_elements(j->'localized'->locale->'options') o)=3
      and (select count(*) from jsonb_array_elements(j->'localized'->locale->'options') o where o->>'id'=j->'localized'->locale->>'correctOptionId')=1)
  union all select '8 required checkpoints × 3 languages',
    (select count(*)=24 and count(distinct j->>'stage')=8 from checkpoint_langs
      where j->>'required'='true' and length(j->'localized'->locale->>'task')>20 and length(j->'localized'->locale->>'rubric')>20)
  union all select '20 simulated stratified draws of 16 unique questions',
    (select count(*)=20 and bool_and(n=16 and unique_n=16 and stages=8) from trial_counts)
  union all select 'draft only; exam policy not implemented; no certificate eligibility',
    (select count(*)=1 from course where status='draft' and programme->>'published'='false'
      and programme->'protectedAssessmentDraft'->>'certificateEligible'='false'
      and programme->'protectedAssessmentDraft'->'selectionPolicy'->>'implemented'='false')
  union all select 'private schema and tables inaccessible to web roles; RLS enabled',
    not has_schema_privilege('anon','ta_norway_private','USAGE')
    and not has_schema_privilege('authenticated','ta_norway_private','USAGE')
    and not has_table_privilege('anon','ta_norway_private.lesson_drafts','SELECT')
    and not has_table_privilege('authenticated','ta_norway_private.lesson_drafts','SELECT')
    and not has_table_privilege('anon','ta_norway_private.course_drafts','SELECT')
    and not has_table_privilege('authenticated','ta_norway_private.course_drafts','SELECT')
    and (select bool_and(relrowsecurity) from pg_class where relnamespace='ta_norway_private'::regnamespace and relkind='r')
)
select test,coalesce(pass,false) pass from results order by test;
