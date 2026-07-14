begin;

update walkies.pack_invitation
set revoked_at = coalesce(revoked_at, now())
where token_digest is null;

create or replace function walkies.protect_active_pack_organiser()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.role = 'organiser' and old.state = 'active' then
    raise exception 'active Pack organiser membership is immutable';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger membership_protect_active_organiser
before update or delete on walkies.membership
for each row execute function walkies.protect_active_pack_organiser();

revoke execute on function walkies.protect_active_pack_organiser()
  from public, anon, authenticated, walkies_api;

commit;