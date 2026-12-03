-- Christmas Gift Manager: standard hiding spots
-- A pick list for "Where did you hide it?". Items still store the text itself,
-- so renaming or removing a spot never changes past records.

create table if not exists hiding_spots (
  id       uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name     text not null,
  sort     int not null default 0,
  unique (owner_id, name)
);

alter table hiding_spots enable row level security;
drop policy if exists owner_all on hiding_spots;
create policy owner_all on hiding_spots for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
grant select, insert, update, delete on hiding_spots to authenticated;

-- Start the list with any places already typed in.
insert into hiding_spots (owner_id, name)
select distinct owner_id, trim(hidden_location) from items
where hidden_location is not null and trim(hidden_location) <> ''
on conflict do nothing;
