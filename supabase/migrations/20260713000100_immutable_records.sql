begin;

create or replace function walkies.reject_immutable_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% records are append-only', tg_table_name;
end;
$$;

drop trigger if exists audit_event_append_only on walkies.audit_event;
create trigger audit_event_append_only
before update or delete on walkies.audit_event
for each row execute function walkies.reject_immutable_mutation();

drop trigger if exists temperament_profile_revision_append_only
  on walkies.temperament_profile_revision;
create trigger temperament_profile_revision_append_only
before update or delete on walkies.temperament_profile_revision
for each row execute function walkies.reject_immutable_mutation();

drop function if exists walkies.reject_audit_mutation();

revoke execute on function walkies.reject_immutable_mutation()
  from public, anon, authenticated;

commit;