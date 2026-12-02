-- Preserve the actual checkpoint and its grading criteria when the curriculum changes.
do $migration$
declare
 f text:=pg_get_functiondef('ta_norway_private.study(text,text,text,uuid,jsonb)'::regprocedure);
 locate text := $$if kind='checkpoint' and s=8 and p_course='no-hms-for-ledere' then$$;
 version_check text := $$if work->>'version' is distinct from coalesce(mat->>'editorialVersion',bank->>'version') then$$;
 capture text := $$if cap is not null then work:=work||jsonb_build_object('sections'$$;
 hide text := $$'response',work-'reviewer'-'assigned'$$;
begin
 if strpos(f,locate)=0 or strpos(f,version_check)=0 or strpos(f,capture)=0 or strpos(f,hide)=0 then raise exception 'unexpected study function'; end if;
 f:=replace(f,locate,$$if kind='checkpoint' and p_action in ('review','decide') and work ? 'assignedCheckpoint' then
      mat:=work->'assignedCheckpoint';
   end if;
   $$||locate);
 f:=replace(f,version_check,$$if not (kind='checkpoint' and work ? 'assignedCheckpoint') and work->>'version' is distinct from coalesce(mat->>'editorialVersion',bank->>'version') then$$);
 f:=replace(f,capture,$$if kind='checkpoint' then work:=work||jsonb_build_object('assignedCheckpoint',mat); end if;
     $$||capture);
 execute replace(f,hide,$$'response',work-'reviewer'-'assigned'-'assignedCheckpoint'$$);
end;
$migration$;
with snapshots as (
 select w.user_id,w.course_slug,jsonb_object_agg(p.key,
   case when cp is not null and not(p.value ? 'assignedCheckpoint') then p.value||jsonb_build_object('assignedCheckpoint',cp->'localized'->(p.value->>'language')) else p.value end) as portfolio
 from ta_norway_private.study_work w join ta_norway_private.course_drafts c on c.slug=w.course_slug
 cross join lateral jsonb_each(w.portfolio) p
 left join lateral (select value cp from jsonb_array_elements(c.programme->'protectedAssessmentDraft'->'checkpoints') where p.value->>'kind'='checkpoint' and value->>'stage'=p.value->>'number') matched on true
 group by w.user_id,w.course_slug
)
update ta_norway_private.study_work w set portfolio=s.portfolio from snapshots s where (w.user_id,w.course_slug)=(s.user_id,s.course_slug) and w.portfolio is distinct from s.portfolio;
