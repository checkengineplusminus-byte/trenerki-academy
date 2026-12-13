-- Additive reader repair. Existing answers, purchases and progression are never updated.
do $migration$
declare definition text;
 anchor text := $a$return jsonb_build_object('ok',true,'pilotOnly',true,'lesson',item);$a$;
 replacement text := $b$-- Learner-owned response fields only; no rubric or reviewer identity.
     item:=item||jsonb_build_object('response',case when n=30 then
       jsonb_build_object('general',p.capstone->'general','rows',p.capstone->'rows','decision',p.capstone->'decision')
       else jsonb_build_object('exercise',p.lessons->n::text->'exercise','homework',p.lessons->n::text->'homework','answer',p.lessons->n::text->'answer') end);
     return jsonb_build_object('ok',true,'pilotOnly',true,'lesson',item);$b$;
begin
 definition:=pg_get_functiondef('public.ta_sja_pilot_v1(uuid,text,text,jsonb)'::regprocedure);
 if strpos(definition,replacement)>0 then return;end if;
 if strpos(definition,anchor)=0 or length(definition)-length(replace(definition,anchor,''))<>length(anchor) then
  raise exception 'Unexpected SJA reader definition; no changes applied';
 end if;
 execute replace(definition,anchor,replacement);
end $migration$;
