begin;

alter table walkies.pack_invitation
  add column token_digest text,
  add column idempotency_key uuid,
  add column request_fingerprint text,
  add constraint pack_invitation_token_digest_check
    check (token_digest is null or token_digest ~ '^[0-9a-f]{64}$'),
  add constraint pack_invitation_request_fingerprint_check
    check (request_fingerprint is null or request_fingerprint ~ '^[0-9a-f]{64}$');

create unique index pack_invitation_token_digest_idx
  on walkies.pack_invitation (token_digest)
  where token_digest is not null;

create unique index pack_invitation_creator_idempotency_idx
  on walkies.pack_invitation (pack_id, created_by_owner_id, idempotency_key)
  where idempotency_key is not null;

commit;