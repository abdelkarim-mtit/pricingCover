-- pricingCover — initial schema
--
-- Private single-admin app. Shared data tables (marketplaces, products,
-- listings, price_history, collection_logs) are written by the Python collector
-- using the service-role key (which bypasses RLS) and read by the authenticated
-- admin. Per-user tables (profiles, favorites, searches) are owner-scoped.
--
-- Safe to run multiple times.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  default_location text default 'Dresden, Germany',
  default_latitude double precision default 51.0504,
  default_longitude double precision default 13.7373,
  countries text[] not null default array['DE', 'FR', 'BE', 'NL', 'CZ'],
  currency text not null default 'EUR',
  theme text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.marketplaces (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  base_url text,
  country_code text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  category text not null check (
    category in (
      'smartphones', 'laptops', 'gpus', 'components', 'tablets',
      'consoles', 'cameras', 'smartwatches', 'other'
    )
  ),
  brand text,
  model text,
  normalized_name text not null,
  attributes jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists products_normalized_name_idx
  on public.products (normalized_name);

create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  marketplace_id uuid not null references public.marketplaces (id) on delete cascade,
  external_id text not null,
  product_id uuid references public.products (id) on delete set null,
  title text not null,
  description text,
  url text not null,
  image_url text,
  price numeric(12, 2) not null,
  currency text not null default 'EUR',
  condition text,
  category text,
  country_code text,
  location text,
  seller text,
  is_active boolean not null default true,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (marketplace_id, external_id)
);
create index if not exists listings_category_idx on public.listings (category);
create index if not exists listings_country_idx on public.listings (country_code);
create index if not exists listings_price_idx on public.listings (price);
create index if not exists listings_last_seen_idx on public.listings (last_seen_at desc);

create table if not exists public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  listing_id uuid not null references public.listings (id) on delete cascade,
  note text,
  created_at timestamptz not null default now(),
  unique (user_id, listing_id)
);

create table if not exists public.searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  query text not null,
  category text,
  countries text[] not null default '{}',
  marketplaces text[] not null default '{}',
  min_price numeric(12, 2),
  max_price numeric(12, 2),
  condition text,
  is_active boolean not null default true,
  last_run_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.price_history (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  price numeric(12, 2) not null,
  currency text not null default 'EUR',
  recorded_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists price_history_listing_idx
  on public.price_history (listing_id, recorded_at);

create table if not exists public.collection_logs (
  id uuid primary key default gen_random_uuid(),
  marketplace_id uuid references public.marketplaces (id) on delete set null,
  search_id uuid references public.searches (id) on delete set null,
  status text not null default 'success',
  items_found integer not null default 0,
  items_new integer not null default 0,
  items_updated integer not null default 0,
  message text,
  error text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

-- Keep updated_at fresh on writes.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at before update on public.products
  for each row execute function public.set_updated_at();

drop trigger if exists listings_set_updated_at on public.listings;
create trigger listings_set_updated_at before update on public.listings
  for each row execute function public.set_updated_at();

drop trigger if exists searches_set_updated_at on public.searches;
create trigger searches_set_updated_at before update on public.searches
  for each row execute function public.set_updated_at();

-- Create a profile row automatically when a user is added to auth.users.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.marketplaces enable row level security;
alter table public.products enable row level security;
alter table public.listings enable row level security;
alter table public.favorites enable row level security;
alter table public.searches enable row level security;
alter table public.price_history enable row level security;
alter table public.collection_logs enable row level security;

-- profiles: owner only.
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated using (auth.uid() = id);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert to authenticated with check (auth.uid() = id);

-- favorites: owner full access.
drop policy if exists favorites_all_own on public.favorites;
create policy favorites_all_own on public.favorites
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- searches: owner full access.
drop policy if exists searches_all_own on public.searches;
create policy searches_all_own on public.searches
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Shared data: any authenticated user may read. Writes happen via the
-- service-role key (collector), which bypasses RLS, so no write policy is given.
drop policy if exists marketplaces_read on public.marketplaces;
create policy marketplaces_read on public.marketplaces
  for select to authenticated using (true);

drop policy if exists products_read on public.products;
create policy products_read on public.products
  for select to authenticated using (true);

drop policy if exists listings_read on public.listings;
create policy listings_read on public.listings
  for select to authenticated using (true);

drop policy if exists price_history_read on public.price_history;
create policy price_history_read on public.price_history
  for select to authenticated using (true);

drop policy if exists collection_logs_read on public.collection_logs;
create policy collection_logs_read on public.collection_logs
  for select to authenticated using (true);

-- ---------------------------------------------------------------------------
-- Privileges
--
-- RLS (above) decides which ROWS each role may touch. These GRANTs give the
-- roles table-level access in the first place. Supabase usually adds them by
-- default; we set them explicitly so the schema is self-contained.
-- ---------------------------------------------------------------------------

grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public
  to anon, authenticated, service_role;
grant usage, select on all sequences in schema public
  to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Seed data
-- ---------------------------------------------------------------------------

insert into public.marketplaces (slug, name, base_url, country_code)
values ('ebay', 'eBay', 'https://www.ebay.de', 'DE')
on conflict (slug) do nothing;

-- Backfill profiles for any users created before this migration ran (the
-- on_auth_user_created trigger only fires for new sign-ups).
insert into public.profiles (id, email)
select id, email from auth.users
on conflict (id) do nothing;
