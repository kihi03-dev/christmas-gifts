-- Christmas Gift Manager: table permissions
-- Newer Supabase projects don't automatically let the app use tables created in SQL.
-- This grants access to signed-in users only (the "authenticated" role).
-- Anonymous visitors get nothing, and row-level security still limits each
-- signed-in user to their own rows.

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Tables added by future scripts get the same access automatically.
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant usage, select on sequences to authenticated;
