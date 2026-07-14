begin;

alter table walkies.dog
  add column breed_labels text[] not null default '{}',
  add column sex text not null,
  add column desexed boolean not null,
  add column council_registration_confirmed boolean not null default false,
  add constraint dog_breed_labels_count_check
    check (cardinality(breed_labels) between 1 and 4),
  add constraint dog_breed_labels_content_check
    check (array_position(breed_labels, '') is null),
  add constraint dog_sex_check
    check (sex in ('female', 'male'));

alter table walkies.dog
  alter column breed_labels drop default;

grant select, insert, update on table walkies.dog to walkies_api;
revoke all on table walkies.dog from anon, authenticated;

commit;