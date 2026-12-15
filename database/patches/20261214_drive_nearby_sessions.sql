-- Additive nearby-player presence. No edits to saves, points, purchases or NPCs.
-- Inspect the target schema before applying. No public table access: all reads
-- and writes go through the authenticated, bounded RPCs below.
begin;

create table public.ta_drive_sessions (
 user_id uuid primary key references auth.users(id) on delete cascade,
 session_id uuid not null unique,
 world_version text not null check (world_version ~ '^[a-zA-Z0-9._-]{1,40}$'),
 x double precision not null check (x >= 0 and x <= 100000),
 y double precision not null check (y >= 0 and y <= 100000),
 a double precision not null check (a >= -3.141593 and a <= 3.141593),
 v double precision not null check (v >= -60 and v <= 90),
 vehicle smallint not null check (vehicle between 0 and 255),
 on_foot boolean not null,
 sequence bigint not null check (sequence > 0),
 updated_at timestamptz not null default clock_timestamp(),
 check (not on_foot or abs(v) <= 3.2)
);
alter table public.ta_drive_sessions enable row level security;
revoke all on public.ta_drive_sessions from public, anon, authenticated;
create index ta_drive_sessions_nearby on public.ta_drive_sessions(world_version,x,y);
create index ta_drive_sessions_expiry on public.ta_drive_sessions(updated_at);

create function public.ta_drive_session_sync(
 p_session uuid,p_sequence bigint,p_world text,p_x double precision,p_y double precision,
 p_a double precision,p_v double precision,p_vehicle integer,p_on_foot boolean
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 caller uuid := auth.uid();
 stamp timestamptz := clock_timestamp();
 previous public.ta_drive_sessions%rowtype;
 peer_list jsonb;
 age_seconds double precision;
begin
 if caller is null then raise exception 'authentication required' using errcode='42501'; end if;
 if p_session is null or p_sequence is null or p_sequence <= 0 or p_sequence > 9007199254740991
    or p_world is null or p_world !~ '^[a-zA-Z0-9._-]{1,40}$'
    or p_x is null or not (p_x >= 0 and p_x <= 100000)
    or p_y is null or not (p_y >= 0 and p_y <= 100000)
    or p_a is null or not (p_a >= -3.141593 and p_a <= 3.141593)
    or p_v is null or not (p_v >= -60 and p_v <= 90)
    or p_vehicle is null or p_vehicle not between 0 and 255 or p_on_foot is null
    or (p_on_foot and abs(p_v) > 3.2)
 then return jsonb_build_object('ok',false,'error','invalid-pose'); end if;

 -- Serialize concurrent tabs for one authenticated account. The lock contains
 -- no caller-controlled user identity, and expires with this transaction.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(caller::text,7614));
 select * into previous from public.ta_drive_sessions where user_id=caller for update;
 if found and previous.updated_at > stamp - interval '15 seconds' then
  if previous.session_id <> p_session then return jsonb_build_object('ok',false,'error','another-session'); end if;
  if previous.sequence >= p_sequence then return jsonb_build_object('ok',false,'error','stale-sequence'); end if;
  age_seconds := extract(epoch from (stamp-previous.updated_at));
  if age_seconds < 1 then return jsonb_build_object('ok',false,'error','rate-limit'); end if;
  if previous.world_version <> p_world then return jsonb_build_object('ok',false,'error','world-changed'); end if;
  -- Presence is cosmetic; this bound rejects damaged/stale clients but is not
  -- a server simulation or an entitlement/reward validation mechanism.
  if sqrt(power(p_x-previous.x,2)+power(p_y-previous.y,2)) > 90*age_seconds+12
  then return jsonb_build_object('ok',false,'error','movement-bound'); end if;
 end if;

 insert into public.ta_drive_sessions(user_id,session_id,world_version,x,y,a,v,vehicle,on_foot,sequence,updated_at)
 values(caller,p_session,p_world,p_x,p_y,p_a,p_v,p_vehicle,p_on_foot,p_sequence,stamp)
 on conflict(user_id) do update set session_id=excluded.session_id,world_version=excluded.world_version,
  x=excluded.x,y=excluded.y,a=excluded.a,v=excluded.v,vehicle=excluded.vehicle,
  on_foot=excluded.on_foot,sequence=excluded.sequence,updated_at=excluded.updated_at;

 select coalesce(jsonb_agg(jsonb_build_object(
  'id',peer.session_id,'name','Kierowca-'||upper(substr(md5(peer.session_id::text),1,6)),
  'x',peer.x,'y',peer.y,'a',peer.a,'v',peer.v,'vehicle',peer.vehicle,'onFoot',peer.on_foot,
  'seenAt',extract(epoch from peer.updated_at))),'[]'::jsonb)
 into peer_list from (
  select s.* from public.ta_drive_sessions s
  where s.user_id <> caller and s.world_version=p_world
   and s.updated_at > stamp-interval '15 seconds'
   and s.x between p_x-1000 and p_x+1000 and s.y between p_y-1000 and p_y+1000
   and power(s.x-p_x,2)+power(s.y-p_y,2) <= 1000000
  order by power(s.x-p_x,2)+power(s.y-p_y,2),s.session_id limit 32
 ) peer;

 -- Bounded housekeeping: inactive presence is disposable, not player progress.
 delete from public.ta_drive_sessions where user_id in (
  select user_id from public.ta_drive_sessions where updated_at < stamp-interval '1 day'
  order by updated_at limit 64
 );
 return jsonb_build_object('ok',true,'serverTime',extract(epoch from stamp),'selfId',p_session,'peers',peer_list);
end;
$$;

create function public.ta_drive_session_leave(p_session uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
 if auth.uid() is null then raise exception 'authentication required' using errcode='42501'; end if;
 delete from public.ta_drive_sessions where user_id=auth.uid() and session_id=p_session;
end;
$$;
revoke all on function public.ta_drive_session_sync(uuid,bigint,text,double precision,double precision,double precision,double precision,integer,boolean) from public,anon;
revoke all on function public.ta_drive_session_leave(uuid) from public,anon;
grant execute on function public.ta_drive_session_sync(uuid,bigint,text,double precision,double precision,double precision,double precision,integer,boolean) to authenticated;
grant execute on function public.ta_drive_session_leave(uuid) to authenticated;
commit;
