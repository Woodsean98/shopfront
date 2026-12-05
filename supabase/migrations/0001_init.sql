-- Shopfront: first database schema.
-- A short-video app where every video is tagged to a business, and viewers
-- tap to enquire. Enquiries (leads) stay inside the app.
--
-- Run this whole file once in the Supabase SQL editor.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

-- live: in the feed. hidden: taken down by the poster or the tagged business.
-- removed: taken down by moderation; only an admin can put it back.
create type public.video_status as enum ('live', 'hidden', 'removed');

create type public.lead_status as enum ('new', 'contacted', 'won', 'lost');

-- ---------------------------------------------------------------------------
-- People and businesses
-- ---------------------------------------------------------------------------

-- One profile per signed-in user. Someone is a "business account" simply
-- because they own a row in businesses.
create table public.profiles (
  id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 40),
  town text check (char_length(town) <= 60),
  -- Admins can see reports and put removed videos back. Set by hand in the SQL editor.
  is_admin boolean not null default false,
  accepted_terms_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  -- One business per login for now.
  owner_id uuid not null unique default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 60),
  category text not null check (char_length(category) between 2 and 40),
  town text not null check (char_length(town) between 2 and 60),
  description text check (char_length(description) <= 500),
  website text check (char_length(website) <= 200),
  -- The wording on the button under this business's videos.
  button_label text not null default 'Enquire' check (button_label in ('Enquire', 'Book', 'Get a quote')),
  created_at timestamptz not null default now()
);

create index businesses_town_idx on public.businesses (lower(town));
create index businesses_category_idx on public.businesses (lower(category));

-- Is the signed-in user an admin? Used by the security rules below.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

-- Does the signed-in user own this business?
create or replace function public.owns_business(target_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.businesses where id = target_business_id and owner_id = auth.uid()
  )
$$;

-- ---------------------------------------------------------------------------
-- Videos
-- ---------------------------------------------------------------------------

create table public.videos (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- Every video is tagged to a business. That is the one rule of the app.
  business_id uuid not null references public.businesses (id) on delete cascade,
  -- Paths inside the videos storage bucket: <author_id>/<file>
  storage_path text not null,
  thumbnail_path text,
  caption text check (char_length(caption) <= 300),
  duration_ms integer check (duration_ms is null or duration_ms >= 0),
  status public.video_status not null default 'live',
  like_count integer not null default 0,
  lead_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index videos_feed_idx on public.videos (created_at desc) where status = 'live';
create index videos_business_idx on public.videos (business_id, created_at desc);
create index videos_author_idx on public.videos (author_id, created_at desc);

create table public.likes (
  video_id uuid not null references public.videos (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (video_id, user_id)
);

-- Keep the like count on the video in step with the likes table.
create or replace function public.sync_like_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.videos set like_count = like_count + 1 where id = new.video_id;
    return new;
  else
    update public.videos set like_count = greatest(like_count - 1, 0) where id = old.video_id;
    return old;
  end if;
end;
$$;

create trigger likes_sync_count
  after insert or delete on public.likes
  for each row execute function public.sync_like_count();

-- Rules for changing a video after it is posted.
create or replace function public.guard_video_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Changes made in the SQL editor (no signed-in user) and by admins are not restricted.
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;
  -- Only the poster can change the caption.
  if auth.uid() <> old.author_id then
    new.caption := old.caption;
  end if;
  -- A video removed by moderation stays removed, and only moderation removes.
  if old.status = 'removed' then
    new.status := 'removed';
  elsif new.status = 'removed' then
    new.status := 'hidden';
  end if;
  return new;
end;
$$;

create trigger videos_guard_update
  before update of caption, status on public.videos
  for each row
  when (pg_trigger_depth() = 0)
  execute function public.guard_video_update();

-- ---------------------------------------------------------------------------
-- Leads (enquiries)
-- ---------------------------------------------------------------------------

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  -- The video the customer was watching when they enquired, if any.
  video_id uuid references public.videos (id) on delete set null,
  customer_id uuid default auth.uid() references public.profiles (id) on delete set null,
  -- Whoever posted that video, when it was not the business itself.
  -- This is who earns a cut once commission is switched on.
  referrer_id uuid references public.profiles (id) on delete set null,
  name text not null check (char_length(name) between 2 and 60),
  phone text not null check (char_length(phone) between 7 and 20),
  message text check (char_length(message) <= 1000),
  status public.lead_status not null default 'new',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index leads_business_idx on public.leads (business_id, created_at desc);
create index leads_customer_idx on public.leads (customer_id, created_at desc);

-- Checks a new enquiry and works out who referred it.
create or replace function public.prepare_lead()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  business_owner uuid;
  video_author uuid;
  video_business uuid;
begin
  select owner_id into business_owner from public.businesses where id = new.business_id;
  if business_owner is null then
    raise exception 'That business no longer exists.';
  end if;
  if business_owner = auth.uid() then
    raise exception 'You cannot enquire with your own business.';
  end if;

  if exists (
    select 1 from public.leads
    where business_id = new.business_id
      and customer_id = new.customer_id
      and created_at > now() - interval '10 minutes'
  ) then
    raise exception 'You have just enquired with this business. They will be in touch.';
  end if;

  new.status := 'new';
  new.referrer_id := null;

  if new.video_id is not null then
    select author_id, business_id into video_author, video_business
    from public.videos where id = new.video_id;
    if video_business is distinct from new.business_id then
      -- The video is not for this business, so do not credit it.
      new.video_id := null;
    elsif video_author is distinct from business_owner then
      new.referrer_id := video_author;
    end if;
  end if;

  return new;
end;
$$;

create trigger leads_prepare
  before insert on public.leads
  for each row execute function public.prepare_lead();

create or replace function public.count_lead()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.video_id is not null then
    update public.videos set lead_count = lead_count + 1 where id = new.video_id;
  end if;
  return new;
end;
$$;

create trigger leads_count
  after insert on public.leads
  for each row execute function public.count_lead();

create or replace function public.touch_lead()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger leads_touch
  before update on public.leads
  for each row execute function public.touch_lead();

-- ---------------------------------------------------------------------------
-- Safety: reports and blocks
-- ---------------------------------------------------------------------------

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  video_id uuid not null references public.videos (id) on delete cascade,
  reason text not null check (reason in ('spam', 'misleading', 'offensive', 'unsafe', 'not_theirs', 'other')),
  details text check (char_length(details) <= 500),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (reporter_id, video_id)
);

-- Three different people reporting a video takes it out of the feed until an admin looks.
create or replace function public.auto_remove_reported()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.reports where video_id = new.video_id and resolved_at is null) >= 3 then
    update public.videos set status = 'removed' where id = new.video_id and status <> 'removed';
  end if;
  return new;
end;
$$;

create trigger reports_auto_remove
  after insert on public.reports
  for each row execute function public.auto_remove_reported();

create table public.blocks (
  blocker_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

-- ---------------------------------------------------------------------------
-- What the app reads: one row per video with everything a video card shows.
-- It runs with the viewer's own permissions, and leaves out anyone they blocked.
-- ---------------------------------------------------------------------------

create view public.video_cards
with (security_invoker = true)
as
select
  v.id,
  v.storage_path,
  v.thumbnail_path,
  v.caption,
  v.status,
  v.created_at,
  v.like_count,
  v.lead_count,
  exists (
    select 1 from public.likes l where l.video_id = v.id and l.user_id = auth.uid()
  ) as liked,
  v.author_id,
  p.display_name as author_name,
  b.id as business_id,
  b.name as business_name,
  b.category as business_category,
  b.town as business_town,
  b.owner_id as business_owner_id,
  b.button_label
from public.videos v
join public.profiles p on p.id = v.author_id
join public.businesses b on b.id = v.business_id
where not exists (
  select 1 from public.blocks x
  where x.blocker_id = auth.uid()
    and x.blocked_id in (v.author_id, b.owner_id)
);

-- ---------------------------------------------------------------------------
-- Deleting an account (Apple requires this to be possible inside the app)
-- ---------------------------------------------------------------------------

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  -- Removing the login removes the profile, business, videos and likes with it.
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------------------------------------------------------------------------
-- Security: who can read and change what
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.videos enable row level security;
alter table public.likes enable row level security;
alter table public.leads enable row level security;
alter table public.reports enable row level security;
alter table public.blocks enable row level security;

-- People can only fill in the columns listed here. Everything else (admin flag,
-- counts, who referred a lead) is set by the database itself.
revoke insert, update on public.profiles from anon, authenticated;
grant insert (display_name, town) on public.profiles to authenticated;
grant update (display_name, town) on public.profiles to authenticated;

revoke insert, update on public.businesses from anon, authenticated;
grant insert (name, category, town, description, website, button_label) on public.businesses to authenticated;
grant update (name, category, town, description, website, button_label) on public.businesses to authenticated;

revoke insert, update on public.videos from anon, authenticated;
grant insert (business_id, storage_path, thumbnail_path, caption, duration_ms) on public.videos to authenticated;
grant update (caption, status) on public.videos to authenticated;

revoke insert, update on public.likes from anon, authenticated;
grant insert (video_id) on public.likes to authenticated;

revoke insert, update on public.leads from anon, authenticated;
grant insert (business_id, video_id, name, phone, message) on public.leads to authenticated;
grant update (status) on public.leads to authenticated;

revoke insert, update on public.reports from anon, authenticated;
grant insert (video_id, reason, details) on public.reports to authenticated;
grant update (resolved_at) on public.reports to authenticated;

revoke insert, update on public.blocks from anon, authenticated;
grant insert (blocked_id) on public.blocks to authenticated;

-- Profiles: public names; each person manages their own.
create policy "Anyone can see profiles" on public.profiles
  for select using (true);
create policy "People create their own profile" on public.profiles
  for insert to authenticated with check (id = auth.uid());
create policy "People update their own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Businesses: public pages; each owner manages their own.
create policy "Anyone can see businesses" on public.businesses
  for select using (true);
create policy "Owners create their business" on public.businesses
  for insert to authenticated with check (owner_id = auth.uid());
create policy "Owners update their business" on public.businesses
  for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Owners delete their business" on public.businesses
  for delete to authenticated using (owner_id = auth.uid());

-- Videos: live ones are public. The poster, the tagged business and admins
-- can also see ones that have been taken down.
create policy "Anyone can see live videos" on public.videos
  for select using (
    status = 'live'
    or author_id = auth.uid()
    or public.owns_business(business_id)
    or public.is_admin()
  );
create policy "People post their own videos" on public.videos
  for insert to authenticated with check (
    author_id = auth.uid()
    and storage_path like auth.uid()::text || '/%'
    and (thumbnail_path is null or thumbnail_path like auth.uid()::text || '/%')
  );
create policy "Posters, tagged businesses and admins change videos" on public.videos
  for update to authenticated
  using (author_id = auth.uid() or public.owns_business(business_id) or public.is_admin())
  with check (author_id = auth.uid() or public.owns_business(business_id) or public.is_admin());
create policy "Posters and admins delete videos" on public.videos
  for delete to authenticated using (author_id = auth.uid() or public.is_admin());

-- Likes: your own only.
create policy "People see their own likes" on public.likes
  for select to authenticated using (user_id = auth.uid());
create policy "People like videos" on public.likes
  for insert to authenticated with check (user_id = auth.uid());
create policy "People unlike videos" on public.likes
  for delete to authenticated using (user_id = auth.uid());

-- Leads: private to the customer who sent it and the business it went to.
create policy "Customers and the business see a lead" on public.leads
  for select to authenticated using (
    customer_id = auth.uid() or public.owns_business(business_id) or public.is_admin()
  );
create policy "Customers send enquiries" on public.leads
  for insert to authenticated with check (customer_id = auth.uid());
create policy "The business updates its leads" on public.leads
  for update to authenticated
  using (public.owns_business(business_id))
  with check (public.owns_business(business_id));

-- Reports: you can send one and see your own; admins see them all.
create policy "People report videos" on public.reports
  for insert to authenticated with check (reporter_id = auth.uid());
create policy "Reporters and admins see reports" on public.reports
  for select to authenticated using (reporter_id = auth.uid() or public.is_admin());
create policy "Admins resolve reports" on public.reports
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Blocks: your own only.
create policy "People see who they blocked" on public.blocks
  for select to authenticated using (blocker_id = auth.uid());
create policy "People block others" on public.blocks
  for insert to authenticated with check (blocker_id = auth.uid());
create policy "People unblock others" on public.blocks
  for delete to authenticated using (blocker_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Video storage: a public bucket, one folder per person
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos', 'videos', true, 52428800, array['video/mp4', 'video/quicktime', 'image/jpeg'])
on conflict (id) do nothing;

create policy "People upload into their own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "People delete their own uploads" on storage.objects
  for delete to authenticated
  using (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------------------
-- Live updates: a business sees a new lead arrive without refreshing
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.leads;
