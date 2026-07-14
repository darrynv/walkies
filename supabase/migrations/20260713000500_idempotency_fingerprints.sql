begin;

alter table walkies.dog
  add column create_request_fingerprint text,
  add constraint dog_create_request_fingerprint_check
    check (create_request_fingerprint is null or create_request_fingerprint ~ '^[0-9a-f]{64}$');

alter table walkies.temperament_profile_revision
  add column request_fingerprint text,
  add constraint temperament_request_fingerprint_check
    check (request_fingerprint is null or request_fingerprint ~ '^[0-9a-f]{64}$');

commit;