-- Share the official lesson source and the same instructions read by the editor.
do $migration$
declare
 f text:=pg_get_functiondef('ta_norway_private.study(text,text,text,uuid,jsonb)'::regprocedure);
 s text:=pg_get_functiondef('public.ta_sja_pilot_v1(uuid,text,text,jsonb)'::regprocedure);
 a text:=$$'illustration','task'$$; b text:=$$'tips',m->'tips','curiosity',m->'curiosity'$$;
begin
 if strpos(f,a)=0 or strpos(s,b)=0 then raise exception 'unexpected learner function'; end if;
 execute replace(f,a,$$'illustration','task','source'$$);
 execute replace(s,b,$$'tips',m->'tips','source',m->'source','steps',m->'steps','curiosity',m->'curiosity'$$);
end;
$migration$;
