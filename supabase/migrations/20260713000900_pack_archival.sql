begin;

alter table walkies.pack
  add column archived_at timestamptz;

update walkies.pack
set archived_at = now()
where name like 'E2E Pack %';

update walkies.dog
set archived_at = coalesce(archived_at, now())
where name like 'E2E-%';

commit;