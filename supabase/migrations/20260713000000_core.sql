begin;

create extension if not exists pgcrypto;
create extension if not exists postgis;

create schema if not exists walkies;
revoke all on schema walkies from public, anon, authenticated;

do $$ begin
  create type walkies.pack_role as enum ('organiser', 'co-organiser', 'member');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type walkies.rsvp_state as enum (
    'invited', 'requested', 'confirmed', 'waitlisted', 'checked-in',
    'no-show', 'cancelled', 'declined'
  );
exception when duplicate_object then null;
end $$;

create table if not exists walkies.owner (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique references auth.users(id) on delete restrict,
  first_name text not null check (char_length(first_name) between 1 and 80),
  birth_month smallint not null check (birth_month between 1 and 12),
  birth_year smallint not null check (birth_year between 1900 and 9999),
  suburb_code text not null check (char_length(suburb_code) between 2 and 24),
  disabled_at timestamptz,
  purge_after timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (purge_after is null or disabled_at is not null)
);

create table if not exists walkies.dog (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references walkies.owner(id) on delete restrict,
  name text not null check (char_length(name) between 1 and 80),
  date_of_birth date,
  discoverable boolean not null default false,
  created_at timestamptz not null default now(),
  archived_at timestamptz
);

create table if not exists walkies.temperament_profile_revision (
  id uuid primary key default gen_random_uuid(),
  dog_id uuid not null references walkies.dog(id) on delete restrict,
  revision_number integer not null check (revision_number > 0),
  model_version text not null,
  profile jsonb not null,
  created_by_owner_id uuid not null references walkies.owner(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (dog_id, revision_number)
);

create table if not exists walkies.pack (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  visibility text not null check (visibility in ('open', 'request-to-join', 'hidden')),
  suburb_code text not null,
  created_by_owner_id uuid not null references walkies.owner(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists walkies.membership (
  pack_id uuid not null references walkies.pack(id) on delete restrict,
  owner_id uuid not null references walkies.owner(id) on delete restrict,
  role walkies.pack_role not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (pack_id, owner_id)
);

create unique index if not exists membership_one_organiser_per_pack
  on walkies.membership (pack_id) where role = 'organiser';

create table if not exists walkies.walk (
  id uuid primary key default gen_random_uuid(),
  pack_id uuid references walkies.pack(id) on delete restrict,
  created_by_owner_id uuid not null references walkies.owner(id) on delete restrict,
  title text not null check (char_length(title) between 1 and 120),
  starts_at timestamptz not null,
  capacity integer not null check (capacity between 2 and 500),
  suburb_code text not null,
  public_location geography(point, 4326) not null,
  meeting_location_ciphertext bytea not null,
  eligibility_rule jsonb not null default '{}'::jsonb,
  lead_policy text not null check (lead_policy in ('on-lead', 'off-lead', 'mixed')),
  toys_present boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists walk_public_location_gix
  on walkies.walk using gist (public_location);

create table if not exists walkies.rsvp (
  id uuid primary key default gen_random_uuid(),
  walk_id uuid not null references walkies.walk(id) on delete restrict,
  dog_id uuid not null references walkies.dog(id) on delete restrict,
  state walkies.rsvp_state not null,
  screening_decision text check (screening_decision in ('accept', 'flag', 'decline')),
  profile_revision_id uuid references walkies.temperament_profile_revision(id) on delete restrict,
  compatibility_model_version text,
  screening_factors jsonb,
  override_reason text,
  override_note text,
  overridden_by_owner_id uuid references walkies.owner(id) on delete restrict,
  checked_in_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (walk_id, dog_id),
  check ((override_reason is null) = (overridden_by_owner_id is null)),
  check (state <> 'checked-in' or checked_in_at is not null)
);

create index if not exists rsvp_walk_state_idx on walkies.rsvp (walk_id, state);

create table if not exists walkies.outbox_event (
  id uuid primary key,
  event_type text not null,
  aggregate_type text not null,
  aggregate_id uuid not null,
  schema_version integer not null check (schema_version > 0),
  payload jsonb not null,
  correlation_id uuid not null,
  actor_owner_id uuid references walkies.owner(id) on delete restrict,
  occurred_at timestamptz not null,
  published_at timestamptz,
  attempts integer not null default 0 check (attempts >= 0)
);

create index if not exists outbox_unpublished_idx
  on walkies.outbox_event (occurred_at) where published_at is null;

create table if not exists walkies.audit_event (
  id uuid primary key,
  action text not null,
  actor_type text not null check (actor_type in ('owner', 'reviewer', 'system')),
  actor_id uuid,
  subject_type text not null,
  subject_id uuid not null,
  reason text,
  request_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null
);

create or replace function walkies.reject_audit_mutation()
returns trigger language plpgsql as $$
begin
  raise exception 'audit events are append-only';
end;
$$;

drop trigger if exists audit_event_append_only on walkies.audit_event;
create trigger audit_event_append_only
before update or delete on walkies.audit_event
for each row execute function walkies.reject_audit_mutation();

revoke all on all tables in schema walkies from public, anon, authenticated;
revoke all on all sequences in schema walkies from public, anon, authenticated;
alter default privileges in schema walkies revoke all on tables from public, anon, authenticated;
alter default privileges in schema walkies revoke all on sequences from public, anon, authenticated;

commit;