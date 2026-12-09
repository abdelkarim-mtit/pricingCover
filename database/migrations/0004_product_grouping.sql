-- pricingCover — product grouping
--
-- Groups listings for the same physical product (one card per model across
-- shops). The collector derives a canonical identity from each title (see
-- collector/services/product_key.py), upserts a `products` row keyed by
-- normalized_name, and links the listing via listings.product_id.
--
-- This migration:
--   1. Adds the unique constraint the collector's product upsert needs.
--   2. Creates the `product_summary` view the frontend paginates over — one row
--      per product with offer count, price range and a representative image.
--
-- Depends on 0003 (price_eur). Safe to run multiple times.

-- ---------------------------------------------------------------------------
-- 1. Unique key for product upserts (ON CONFLICT normalized_name).
-- ---------------------------------------------------------------------------

-- The 0001 index on normalized_name is non-unique; replace it with a unique
-- constraint so `insert ... on conflict (normalized_name)` works. Drop the old
-- index first (the constraint creates its own backing index).
drop index if exists public.products_normalized_name_idx;

-- De-duplicate any products that share a normalized_name before adding the
-- constraint (keeps the oldest, repoints listings, deletes the rest). This lets
-- the migration succeed even if products were created before the constraint.
with ranked as (
  select id, normalized_name,
         row_number() over (partition by normalized_name order by created_at) as rn,
         first_value(id) over (
           partition by normalized_name order by created_at
         ) as keep_id
  from public.products
)
update public.listings l
set product_id = r.keep_id
from ranked r
where l.product_id = r.id and r.rn > 1;

delete from public.products p
using (
  select id from (
    select id, row_number() over (
      partition by normalized_name order by created_at
    ) as rn
    from public.products
  ) d where d.rn > 1
) dup
where p.id = dup.id;

alter table public.products
  drop constraint if exists products_normalized_name_key;
alter table public.products
  add constraint products_normalized_name_key unique (normalized_name);

create index if not exists listings_product_id_idx on public.listings (product_id);

-- ---------------------------------------------------------------------------
-- 2. Aggregated product view: one row per product, over active listings only.
-- ---------------------------------------------------------------------------

-- security_invoker makes the view run with the querying user's RLS, so the
-- existing authenticated-only read policies on products/listings apply and anon
-- still sees nothing (consistent with the listings table).
create or replace view public.product_summary
with (security_invoker = true) as
select
  p.id                      as product_id,
  p.category                as category,
  p.brand                   as brand,
  p.model                   as model,
  p.normalized_name         as normalized_name,
  p.attributes              as attributes,
  count(l.id)::int          as offer_count,
  -- EUR-normalized when price_eur is populated (collector + migration 0003),
  -- falling back to the raw price so the view still works before a refresh.
  min(coalesce(l.price_eur, l.price)) as min_price_eur,
  max(coalesce(l.price_eur, l.price)) as max_price_eur,
  max(l.first_seen_at)      as first_seen_at,
  max(l.last_seen_at)       as last_seen_at,
  -- The cheapest offer's image represents the product on its card.
  (array_agg(l.image_url order by coalesce(l.price_eur, l.price) asc nulls last)
     filter (where l.image_url is not null))[1] as image_url,
  array_remove(array_agg(distinct l.country_code), null) as country_codes,
  array_remove(array_agg(distinct l.condition), null)    as conditions
from public.products p
join public.listings l on l.product_id = p.id and l.is_active = true
group by p.id;

grant select on public.product_summary to authenticated, service_role;
