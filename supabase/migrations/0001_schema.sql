-- Christmas Gift Manager: schema
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- Every row belongs to the signed-in user (owner_id) and row-level security
-- restricts all access to that user.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- enums
do $$ begin
  create type item_status as enum ('idea','chosen','bought','ordered','arrived','wrapped');
exception when duplicate_object then null; end $$;

do $$ begin
  create type purchase_route as enum ('store','online');
exception when duplicate_object then null; end $$;

do $$ begin
  create type person_role as enum
    ('Kid','Parent','Grandparent','Hill Cousin','Thatcher Cousin','Ministering','One-off');
exception when duplicate_object then null; end $$;

do $$ begin
  create type cousin_side as enum ('Hill','Thatcher');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------- reference data
create table if not exists people (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users on delete cascade,
  name       text not null,
  role       person_role not null default 'One-off',
  retired    boolean not null default false,
  sort       int not null default 0,
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

create table if not exists stores (
  id       uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name     text not null,
  unique (owner_id, name)
);

create table if not exists gift_groups (
  id       uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name     text not null,
  category text not null,            -- Our Family / Cousin Exchange / Other
  sort     int not null default 0,
  unique (owner_id, name)
);

-- ---------------------------------------------------------------- seasons
create table if not exists seasons (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users on delete cascade,
  year       int not null,
  budget     numeric(10,2),
  shop_by    date,
  wrap_by    date,
  is_active  boolean not null default false,
  created_at timestamptz not null default now(),
  unique (owner_id, year)
);

create table if not exists group_deadlines (
  owner_id  uuid not null default auth.uid() references auth.users on delete cascade,
  season_id uuid not null references seasons on delete cascade,
  group_id  uuid not null references gift_groups on delete cascade,
  due_date  date not null,
  label     text,
  primary key (season_id, group_id)
);

-- ---------------------------------------------------------------- recurring setup
create table if not exists slot_templates (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users on delete cascade,
  group_id     uuid not null references gift_groups on delete cascade,
  recipient_id uuid references people on delete cascade, -- null = filled by cousin draw
  slot_name    text not null,
  sort         int not null default 0,
  active       boolean not null default true
);

create table if not exists slot_template_givers (
  owner_id    uuid not null default auth.uid() references auth.users on delete cascade,
  template_id uuid not null references slot_templates on delete cascade,
  person_id   uuid not null references people on delete cascade,
  primary key (template_id, person_id)
);

create table if not exists cousin_draws (
  id        uuid primary key default gen_random_uuid(),
  owner_id  uuid not null default auth.uid() references auth.users on delete cascade,
  season_id uuid not null references seasons on delete cascade,
  kid_id    uuid not null references people on delete cascade,
  side      cousin_side not null,
  cousin_id uuid references people on delete set null,
  unique (season_id, kid_id, side)
);

-- ---------------------------------------------------------------- slots & items
create table if not exists slots (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users on delete cascade,
  season_id    uuid not null references seasons on delete cascade,
  group_id     uuid not null references gift_groups on delete restrict,
  recipient_id uuid not null references people on delete restrict,
  slot_name    text not null,
  due_date     date,                 -- overrides the group deadline
  done         boolean not null default false,
  done_at      timestamptz,
  sort         int not null default 0,
  created_at   timestamptz not null default now()
);
create index if not exists slots_season_idx on slots (season_id);

create table if not exists slot_givers (
  owner_id  uuid not null default auth.uid() references auth.users on delete cascade,
  slot_id   uuid not null references slots on delete cascade,
  person_id uuid not null references people on delete cascade,
  primary key (slot_id, person_id)
);

create table if not exists items (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null default auth.uid() references auth.users on delete cascade,
  season_id         uuid not null references seasons on delete cascade,
  title             text not null,
  status            item_status not null default 'idea',
  link              text,
  photo_path        text,           -- path in the 'photos' storage bucket
  notes             text,
  price             numeric(10,2),
  quantity          int not null default 1,
  purchase_route    purchase_route,
  expected_arrival  date,
  hidden_location   text,
  carried_from_year int,            -- set when a leftover idea rolls into a new season
  chosen_at         timestamptz,
  bought_at         timestamptz,
  arrived_at        timestamptz,
  wrapped_at        timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists items_season_idx on items (season_id);

create table if not exists item_slots (
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  item_id  uuid not null references items on delete cascade,
  slot_id  uuid not null references slots on delete cascade,
  primary key (item_id, slot_id)
);
create index if not exists item_slots_slot_idx on item_slots (slot_id);

create table if not exists item_stores (
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  item_id  uuid not null references items on delete cascade,
  store_id uuid not null references stores on delete cascade,
  primary key (item_id, store_id)
);

create table if not exists checkins (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users on delete cascade,
  item_id      uuid not null references items on delete cascade,
  asked_at     timestamptz not null default now(),
  answer       text not null,       -- 'arrived' | 'not_yet'
  snooze_until date
);

-- keep items.updated_at fresh
create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists items_touch on items;
create trigger items_touch before update on items
  for each row execute function touch_updated_at();

-- ---------------------------------------------------------------- row-level security
do $$
declare t text;
begin
  foreach t in array array[
    'people','stores','gift_groups','seasons','group_deadlines','slot_templates',
    'slot_template_givers','cousin_draws','slots','slot_givers','items',
    'item_slots','item_stores','checkins'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists owner_all on %I', t);
    execute format(
      'create policy owner_all on %I for all to authenticated
         using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- photo storage
insert into storage.buckets (id, name, public)
values ('photos', 'photos', false)
on conflict (id) do nothing;

drop policy if exists photos_owner on storage.objects;
create policy photos_owner on storage.objects for all to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
