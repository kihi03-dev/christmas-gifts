-- Christmas Gift Manager: "Ready to wrap" slots and to-dos

-- A slot you've marked done buying (everything in hand, ready to wrap).
alter table slots add column if not exists ready boolean not null default false;
alter table slots add column if not exists ready_at timestamptz;
-- Slots already marked Done count as Ready too.
update slots set ready = true, ready_at = coalesce(ready_at, done_at) where done and not ready;

-- To-dos: tied to a gift slot (and optionally one gift in it), or general (slot_id null).
create table if not exists todos (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users on delete cascade,
  season_id  uuid not null references seasons on delete cascade,
  slot_id    uuid references slots on delete cascade,
  item_id    uuid references items on delete set null,
  title      text not null,
  due_date   date,
  done       boolean not null default false,
  done_at    timestamptz,
  sort       int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists todos_season_idx on todos (season_id);

alter table todos enable row level security;
drop policy if exists owner_all on todos;
create policy owner_all on todos for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
grant select, insert, update, delete on todos to authenticated;
