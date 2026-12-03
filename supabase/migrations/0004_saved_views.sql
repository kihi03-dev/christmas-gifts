-- Christmas Gift Manager: quick-filter chips on the Gifts screen
-- Built-in chips are stored by builtin_key (only once you reorder, rename or hide them);
-- your own chips store the grouping + filters they restore in config.

create table if not exists saved_views (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users on delete cascade,
  builtin_key text,               -- e.g. 'wisemen', 'stockings', 'decide'; null for your own chips
  name        text not null,
  config      jsonb,              -- { groupBy, filters } for your own chips
  hidden      boolean not null default false,
  sort        int not null default 0,
  unique (owner_id, builtin_key)
);

alter table saved_views enable row level security;
drop policy if exists owner_all on saved_views;
create policy owner_all on saved_views for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
grant select, insert, update, delete on saved_views to authenticated;
