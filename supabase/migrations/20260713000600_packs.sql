begin;

do $$ begin
  create type walkies.membership_state as enum ('pending', 'active', 'declined', 'removed');
exception when duplicate_object then null;
end $$;

alter table walkies.pack
  add column description text not null default '',
  add column focus text not null default 'General',
  add column rules text[] not null default '{}',
  add column joining_questions text[] not null default '{}',
  add column create_idempotency_key uuid,
  add column create_request_fingerprint text,
  add constraint pack_description_length_check check (char_length(description) <= 2000),
  add constraint pack_focus_length_check check (char_length(focus) between 1 and 160),
  add constraint pack_rules_count_check check (cardinality(rules) <= 20),
  add constraint pack_questions_count_check check (cardinality(joining_questions) <= 10),
  add constraint pack_create_fingerprint_check
    check (create_request_fingerprint is null or create_request_fingerprint ~ '^[0-9a-f]{64}$');

create unique index pack_owner_idempotency_key_idx
  on walkies.pack (created_by_owner_id, create_idempotency_key)
  where create_idempotency_key is not null;

alter table walkies.membership
  add column state walkies.membership_state not null default 'active',
  add column dog_ids uuid[] not null default '{}',
  add column answers text[] not null default '{}',
  add column request_idempotency_key uuid,
  add column request_fingerprint text,
  add column decided_at timestamptz,
  add constraint membership_dog_count_check check (cardinality(dog_ids) between 1 and 10),
  add constraint membership_answer_count_check check (cardinality(answers) <= 10),
  add constraint membership_request_fingerprint_check
    check (request_fingerprint is null or request_fingerprint ~ '^[0-9a-f]{64}$');

drop index if exists walkies.membership_one_organiser_per_pack;
create unique index membership_one_organiser_per_pack
  on walkies.membership (pack_id)
  where role = 'organiser' and state = 'active';

create table walkies.pack_invitation (
  code uuid primary key,
  pack_id uuid not null references walkies.pack(id) on delete restrict,
  created_by_owner_id uuid not null references walkies.owner(id) on delete restrict,
  expires_at timestamptz not null,
  max_uses integer not null check (max_uses between 1 and 10000),
  use_count integer not null default 0 check (use_count >= 0 and use_count <= max_uses),
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index pack_invitation_pack_idx on walkies.pack_invitation (pack_id, expires_at);

grant select, insert, update on table walkies.pack_invitation to walkies_api;
revoke all on table walkies.pack_invitation from anon, authenticated;

commit;