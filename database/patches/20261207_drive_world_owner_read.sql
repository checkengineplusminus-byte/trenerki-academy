-- Applied to TRENERKI Academy 2026-12-07 (drive_world_registry_owner_read).
-- Requires ta_drive_world_objects, ta_drive_world_snapshots and the existing
-- non-exposed ta_drive_private.is_owner() function used by billboard management.
grant select on public.ta_drive_world_snapshots,public.ta_drive_world_objects to authenticated;
create policy drive_world_snapshot_owner_read on public.ta_drive_world_snapshots for select to authenticated using ((select ta_drive_private.is_owner()));
create policy drive_world_object_owner_read on public.ta_drive_world_objects for select to authenticated using ((select ta_drive_private.is_owner()));
create view public.ta_drive_world_counts with (security_invoker=true) as
select o.git_commit,o.kind,count(*)::integer as count
from public.ta_drive_world_objects o join public.ta_drive_world_snapshots s on s.git_commit=o.git_commit and s.status='complete'
group by o.git_commit,o.kind;
revoke all on public.ta_drive_world_counts from public,anon,authenticated;
grant select on public.ta_drive_world_counts to authenticated;
