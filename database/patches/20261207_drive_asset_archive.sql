-- TRENERKI Drive: append-only source archive.
-- Production migration: 20261207151429 drive_versioned_asset_archive.
-- Apply to a fresh compatible database with pgcrypto installed in extensions.
-- The original production migration has already run.
create table public.ta_drive_asset_releases (
 git_commit text primary key check (git_commit ~ '^[0-9a-f]{40}$'),
 archive_schema integer not null default 1 check (archive_schema > 0),
 description text not null,
 created_at timestamptz not null default now()
);
create table public.ta_drive_asset_blobs (
 git_blob_sha text primary key check (git_blob_sha ~ '^[0-9a-f]{40}$'),
 sha256_hex text not null check (sha256_hex ~ '^[0-9a-f]{64}$'),
 source_text text not null,
 created_at timestamptz not null default now(),
 check (sha256_hex = encode(extensions.digest(convert_to(source_text,'UTF8'),'sha256'),'hex')),
 check (git_blob_sha = encode(extensions.digest(convert_to('blob ' || octet_length(convert_to(source_text,'UTF8'))::text,'UTF8') || decode('00','hex') || convert_to(source_text,'UTF8'),'sha1'),'hex'))
);
create table public.ta_drive_asset_release_files (
 git_commit text not null references public.ta_drive_asset_releases(git_commit) on delete restrict,
 source_path text not null check (source_path like 'public/academy/%'),
 git_blob_sha text not null references public.ta_drive_asset_blobs(git_blob_sha) on delete restrict,
 primary key (git_commit,source_path)
);
create index ta_drive_asset_release_files_blob_idx on public.ta_drive_asset_release_files(git_blob_sha);
create table public.ta_drive_model_versions (
 model_id text not null check (model_id ~ '^[a-z0-9:_-]+$'),
 git_commit text not null,
 source_path text not null,
 kind text not null check (kind in ('vehicle','human','animal','environment','equipment','building')),
 label text not null,
 spec jsonb not null check (jsonb_typeof(spec)='object'),
 primary key (model_id,git_commit),
 foreign key (git_commit,source_path) references public.ta_drive_asset_release_files(git_commit,source_path) on delete restrict
);
create index ta_drive_model_versions_release_idx on public.ta_drive_model_versions(git_commit,source_path);
alter table public.ta_drive_asset_releases enable row level security;
alter table public.ta_drive_asset_blobs enable row level security;
alter table public.ta_drive_asset_release_files enable row level security;
alter table public.ta_drive_model_versions enable row level security;
revoke all on table public.ta_drive_asset_releases,public.ta_drive_asset_blobs,public.ta_drive_asset_release_files,public.ta_drive_model_versions from public,anon,authenticated,service_role;
grant select,insert on table public.ta_drive_asset_releases,public.ta_drive_asset_blobs,public.ta_drive_asset_release_files,public.ta_drive_model_versions to service_role;
comment on table public.ta_drive_asset_blobs is 'Immutable UTF-8 source snapshots with verified Git SHA-1 and SHA-256. Server-only. Do not store credentials or executable untrusted uploads.';
comment on table public.ta_drive_model_versions is 'Stable logical asset IDs with immutable per-Git-commit specifications and source references. Not player inventory or authoritative simulation state.';
