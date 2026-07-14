begin;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
) values (
  'profile-media',
  'profile-media',
  false,
  8000000,
  array['image/jpeg', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create table walkies.media_manifest (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references walkies.owner(id) on delete restrict,
  dog_id uuid references walkies.dog(id) on delete restrict,
  version integer not null default 0 check (version >= 0),
  updated_at timestamptz not null default now(),
  check ((owner_id is not null)::integer + (dog_id is not null)::integer = 1)
);

create unique index media_manifest_owner_idx
  on walkies.media_manifest (owner_id)
  where owner_id is not null;

create unique index media_manifest_dog_idx
  on walkies.media_manifest (dog_id)
  where dog_id is not null;

create table walkies.media_upload (
  id uuid primary key,
  owner_id uuid references walkies.owner(id) on delete restrict,
  dog_id uuid references walkies.dog(id) on delete restrict,
  storage_path text not null unique check (storage_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|webp)$'),
  mime_type text not null check (mime_type in ('image/jpeg', 'image/webp')),
  byte_size integer not null check (byte_size between 1 and 8000000),
  expires_at timestamptz not null,
  committed_at timestamptz,
  created_at timestamptz not null default now(),
  check ((owner_id is not null)::integer + (dog_id is not null)::integer = 1),
  check (committed_at is null or committed_at >= created_at)
);

create index media_upload_expiry_idx
  on walkies.media_upload (expires_at)
  where committed_at is null;

create table walkies.media_asset (
  id uuid primary key,
  manifest_id uuid not null references walkies.media_manifest(id) on delete restrict,
  upload_id uuid not null unique references walkies.media_upload(id) on delete restrict,
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('image/jpeg', 'image/webp')),
  width integer not null check (width between 160 and 4096),
  height integer not null check (height between 160 and 4096),
  byte_size integer not null check (byte_size between 1 and 8000000),
  position smallint not null check (position between 0 and 4),
  manifest_version integer not null check (manifest_version > 0),
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index media_asset_active_position_idx
  on walkies.media_asset (manifest_id, position)
  where archived_at is null;

create index media_asset_manifest_version_idx
  on walkies.media_asset (manifest_id, manifest_version)
  where archived_at is null;

revoke all on table
  walkies.media_manifest,
  walkies.media_upload,
  walkies.media_asset
from public, anon, authenticated;

grant select, insert, update on table
  walkies.media_manifest,
  walkies.media_upload,
  walkies.media_asset
to walkies_api;

commit;