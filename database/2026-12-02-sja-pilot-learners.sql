-- Permit an explicitly enrolled test learner to use the private SJA pilot
-- without assigning an administrative role or access to other course drafts.
create table ta_norway_private.sja_pilot_learners(
 user_id uuid primary key references auth.users(id) on delete cascade,
 active boolean not null default true, enrolled_at timestamptz not null default now()
);
alter table ta_norway_private.sja_pilot_learners enable row level security;
revoke all on ta_norway_private.sja_pilot_learners from public,anon,authenticated,service_role;

do $update$
declare
 original text := pg_get_functiondef('public.ta_sja_pilot_v1(uuid,text,text,jsonb)'::regprocedure);
 old_check text := 'if not actor_owner then return jsonb_build_object(''error'',''preview_only''); end if;';
 new_check text := 'if not actor_owner and not exists(select 1 from ta_norway_private.sja_pilot_learners l where l.user_id=p_actor and l.active) then return jsonb_build_object(''error'',''preview_only''); end if;';
begin
 if strpos(original,old_check)=0 then raise exception 'Unexpected pilot definition. Inspect before migrating.'; end if;
 execute replace(original,old_check,new_check);
end;
$update$;
