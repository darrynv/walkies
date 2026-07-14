begin;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'walkies_api') then
    create role walkies_api
      login
      nosuperuser
      nocreatedb
      nocreaterole
      noinherit
      noreplication
      connection limit 20;
  end if;
end;
$$;

alter role walkies_api set statement_timeout = '10s';
alter role walkies_api set lock_timeout = '3s';
alter role walkies_api set idle_in_transaction_session_timeout = '15s';
alter role walkies_api set search_path = '';

revoke all on schema walkies from walkies_api;
grant usage on schema walkies to walkies_api;

grant select, insert, update on table
  walkies.owner,
  walkies.dog,
  walkies.pack,
  walkies.membership,
  walkies.walk,
  walkies.rsvp
to walkies_api;

grant delete on table walkies.membership to walkies_api;

grant select, insert on table
  walkies.temperament_profile_revision,
  walkies.audit_event
to walkies_api;

grant select, insert, update on table walkies.outbox_event to walkies_api;

revoke execute on function walkies.reject_immutable_mutation() from walkies_api;

commit;