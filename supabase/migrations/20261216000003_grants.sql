-- Explicit Data API grants. New Supabase projects can be created without automatic grants
-- on public tables; RLS policies still decide which rows each role sees.
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to anon, authenticated, service_role;
grant usage, select on all sequences in schema public to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;
