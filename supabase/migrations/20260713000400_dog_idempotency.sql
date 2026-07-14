begin;

alter table walkies.dog
  add column create_idempotency_key uuid;

create unique index dog_owner_idempotency_key_idx
  on walkies.dog (owner_id, create_idempotency_key)
  where create_idempotency_key is not null;

alter table walkies.temperament_profile_revision
  add column idempotency_key uuid;

create unique index temperament_dog_idempotency_key_idx
  on walkies.temperament_profile_revision (dog_id, idempotency_key)
  where idempotency_key is not null;

commit;