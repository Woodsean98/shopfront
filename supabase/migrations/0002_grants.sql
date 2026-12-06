-- Shopfront: give the app permission to read the tables.
--
-- Supabase projects created after May 2026 no longer give apps access to new
-- tables and functions automatically. The first file only granted permission to
-- add and change things, so people could create a profile but the app could not
-- read it back. This file grants the rest. Row level security still decides
-- which rows each person can actually see.
--
-- Safe to run more than once.

grant usage on schema public to anon, authenticated, service_role;

-- Things anyone can look at: profiles, businesses and videos.
grant select on public.profiles, public.businesses, public.videos, public.video_cards to anon, authenticated;

-- Private things. The security rules limit these to the rows that belong to the person.
-- (anon is included for likes and blocks only because the video_cards view looks at them;
-- the rules give a signed-out visitor no rows from either.)
grant select on public.likes, public.blocks to anon, authenticated;
grant select on public.leads, public.reports to authenticated;

-- Removing your own business, videos, likes and blocks.
grant delete on public.businesses, public.videos, public.likes, public.blocks to authenticated;

-- The checks the security rules themselves call.
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.owns_business(uuid) to anon, authenticated;
grant execute on function public.delete_my_account() to authenticated;

-- Server-side code (none yet) uses the service role and may do anything.
grant all on public.profiles, public.businesses, public.videos, public.likes,
  public.leads, public.reports, public.blocks, public.video_cards to service_role;
grant execute on all functions in schema public to service_role;
