-- pricingCover — EUR-normalized price
--
-- Listings are stored in each shop's own currency (GBP, CHF, ...), which made
-- "sort by price" and the min/max price filter compare across currencies as if
-- 1 GBP == 1 EUR. price_eur holds the amount converted to EUR at collection
-- time (ECB reference rates) so those comparisons are correct.
--
-- The collector fills price_eur on its next run (see collector/services/rates.py
-- and the price_eur handling in CollectorService._persist). Existing rows stay
-- null until that run re-upserts them, so apply this and then run:
--     cd collector && .venv/bin/python main.py refresh
--
-- Safe to run multiple times.

alter table public.listings
  add column if not exists price_eur numeric(12, 2);

create index if not exists listings_price_eur_idx
  on public.listings (price_eur);
