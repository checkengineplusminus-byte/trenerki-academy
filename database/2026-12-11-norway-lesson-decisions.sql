-- Show the existing formative workplace decisions in the assessed reader as well.
do $migration$
declare definition text; before_edit text; after_edit text;
begin
 definition:=pg_get_functiondef('public.ta_sja_pilot_v1(uuid,text,text,jsonb)'::regprocedure);
 before_edit:=$a$'exercise',m->'exercise','homework',m->'homework','tips'$a$;
 after_edit:=$a$'exercise',m->'exercise','homework',m->'homework','studyChecks',m->'studyChecks','tips'$a$;
 if strpos(definition,before_edit)=0 then raise exception 'Unexpected SJA reader';end if;
 execute replace(definition,before_edit,after_edit);
 definition:=pg_get_functiondef('ta_norway_private.study(text,text,text,uuid,jsonb)'::regprocedure);
 before_edit:=$a$'commonMistakes','exercise','homework','illustration','task','source'$a$;
 after_edit:=$a$'commonMistakes','exercise','homework','illustration','task','source','studyChecks'$a$;
 if strpos(definition,before_edit)=0 then raise exception 'Unexpected Norwegian course reader';end if;
 execute replace(definition,before_edit,after_edit);
end $migration$;
