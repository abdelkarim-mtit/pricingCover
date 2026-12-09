-- pricingCover — marketplace catalog
--
-- Seeds the sources we can collect from, grouped by how we reach them. Only
-- rows with a working connector + credentials are is_active = true; the rest are
-- staged (is_active = false) so they appear once you wire them up, without
-- cluttering active filters. All access is via authorized APIs or affiliate
-- feeds — no scraping of anti-bot-protected sites (see docs/marketplaces.md).
--
-- Safe to run multiple times (on conflict do nothing).

insert into public.marketplaces (slug, name, base_url, country_code, is_active)
values
  -- Tier 0 — keyless Shopify storefronts (public /products.json, no account) -
  -- These work out of the box; used to validate the pipeline with real data.
  ('thepihut',       'The Pi Hut',         'https://thepihut.com',       'GB', true),
  ('pimoroni',       'Pimoroni',           'https://shop.pimoroni.com',  'GB', true),

  -- Tier 1 — buyer-side product APIs ----------------------------------------
  ('ebay',           'eBay',               'https://www.ebay.de',        'DE', true),
  ('aliexpress',     'AliExpress',         'https://www.aliexpress.com', null, false),
  ('amazon',         'Amazon',             'https://www.amazon.de',      'DE', false),
  ('allegro',        'Allegro',            'https://allegro.pl',         'PL', false),
  ('rakuten',        'Rakuten',            'https://www.rakuten.com',    'FR', false),
  ('kelkoo',         'Kelkoo',             'https://www.kelkoo.de',      'DE', false),
  ('idealo',         'Idealo',             'https://www.idealo.de',      'DE', false),

  -- Tier 2 — affiliate product feeds (FeedConnector; one row per shop) -------
  ('mediamarkt-de',      'MediaMarkt DE',      'https://www.mediamarkt.de',      'DE', false),
  ('saturn-de',          'Saturn DE',          'https://www.saturn.de',          'DE', false),
  ('coolblue-nl',        'Coolblue NL',        'https://www.coolblue.nl',        'NL', false),
  ('alternate-de',       'Alternate DE',       'https://www.alternate.de',       'DE', false),
  ('conrad-de',          'Conrad DE',          'https://www.conrad.de',          'DE', false),
  ('cyberport-de',       'Cyberport DE',       'https://www.cyberport.de',       'DE', false),
  ('notebooksbilliger-de','notebooksbilliger DE','https://www.notebooksbilliger.de','DE', false),
  ('mindfactory-de',     'Mindfactory DE',     'https://www.mindfactory.de',     'DE', false),
  ('backmarket-de',      'Back Market DE',     'https://www.backmarket.de',      'DE', false),
  ('refurbed-at',        'Refurbed',           'https://www.refurbed.de',        'AT', false),
  ('cdiscount-fr',       'Cdiscount FR',       'https://www.cdiscount.com',      'FR', false),
  ('fnac-fr',            'Fnac FR',            'https://www.fnac.com',           'FR', false),
  ('galaxus-de',         'Galaxus DE',         'https://www.galaxus.de',         'DE', false),

  -- Tier 3 — seller-side marketplace APIs (need a seller account) ------------
  ('bol-nl',         'bol.com',             'https://www.bol.com',       'NL', false),
  ('kaufland-de',    'Kaufland DE',         'https://www.kaufland.de',   'DE', false),
  ('otto-de',        'Otto DE',             'https://www.otto.de',       'DE', false),
  ('emag-ro',        'eMAG RO',             'https://www.emag.ro',       'RO', false)
on conflict (slug) do nothing;
