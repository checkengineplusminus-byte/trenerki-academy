-- Display-only revisions for SJA stage exams. Keep stored choice IDs, order,
-- the grading rule and library practice revisions independent of the wording.
-- A missing or outdated mapping falls back to the original label.
do $migration$
declare
  fn regprocedure := 'ta_norway_private.stage_quiz(text,integer,text,jsonb)'::regprocedure;
  definition text := pg_get_functiondef(fn);
  orig_source text := $old$c.v->>'no' distractor,$old$;
  new_source text := $new$c.v->>'no' distractor,
    case when p_course='no-sja-risikovurdering'
      then l.material->'stageLabels'->>md5(c.v::text) end as stage_label,$new$;
  orig_text text := $old$'id',md5(label),'text',label)$old$;
  new_text text := $new$'id',md5(label),'text',
     case when label=distractor and nullif(btrim(stage_label),'') is not null
        and stage_label<>correct then stage_label else label end)$new$;
begin
  if strpos(definition,new_source)>0 and strpos(definition,new_text)>0 then return; end if;
  if array_length(string_to_array(definition,orig_source),1)<>2
    or array_length(string_to_array(definition,orig_text),1)<>2
    or strpos(definition,'stage_label')>0 then
    raise exception 'Stage quiz changed, review before applying';
  end if;
  execute replace(replace(definition,orig_source,new_source),orig_text,new_text);
  if has_function_privilege('anon',fn,'execute') or has_function_privilege('authenticated',fn,'execute') then
    raise exception 'Stage quiz must remain private';
  end if;
end $migration$;
