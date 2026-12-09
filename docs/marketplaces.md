# Marketplaces & data sources

pricingCover collects listings only through **authorized APIs and affiliate
product feeds**. It never scrapes sites that forbid it or that run anti-bot
protection (Kleinanzeigen, Marktplaats, Leboncoin, Vinted, Wallapop, Bazoš, …).
That is a deliberate project rule, not a technical limit.

How a source reaches us matters more than its brand:

- **Buyer-side product API** — you can search everyone's offers (what we want).
- **Affiliate product feed** — the merchant publishes a CSV/XML catalog for
  partners; one feed = one shop, read by the generic `FeedConnector`.
- **Seller-side API** — built for merchants to manage their own stock; needs a
  seller account and gives limited value for price discovery.

## Catalog

### Tier 0 — keyless Shopify storefronts (work immediately)
Every Shopify store publishes a public `/products.json` — real products, no API
key, no account, not scraping. The `ShopifyConnector` reads it; add a shop with a
`{"type":"shopify","domain":"https://…"}` entry in `sources.json`. This is the
fastest way to real data while API credentials are pending.

| slug | shop | country | status |
|------|------|---------|--------|
| `thepihut` | The Pi Hut | GB | **active** |
| `pimoroni` | Pimoroni | GB | **active** |

(Any Shopify electronics shop works — check `https://<shop>/products.json`.)

### Tier 1 — buyer-side product APIs
| slug | service | countries | access | status |
|------|---------|-----------|--------|--------|
| `ebay` | eBay Browse API | DE/FR/IT/ES/… | OAuth2 client-credentials, free | **active** |
| `aliexpress` | AliExpress Open Platform (affiliate) | EU | app key + affiliate account | planned |
| `amazon` | Amazon Product Advertising API 5.0 | DE/FR/IT/ES/NL | affiliate acct + min. sales | planned (gated) |
| `allegro` | Allegro REST API | PL | OAuth2 | planned |
| `rakuten` | Rakuten Advertising | FR/DE | affiliate | planned |
| `kelkoo` | Kelkoo Publisher API | EU | publisher | planned |
| `idealo` | Idealo / Geizhals partner feed | DE/AT | partnership | planned |

### Tier 2 — affiliate product feeds (via `FeedConnector`)
Pulled through a network (Awin, Tradedoubler, Daisycon, Webgains, Adtraction).
One network account unlocks many shops; add each by appending to `sources.json`.

`mediamarkt-de`, `saturn-de`, `coolblue-nl`, `alternate-de`, `conrad-de`,
`cyberport-de`, `notebooksbilliger-de`, `mindfactory-de`, `backmarket-de`
(refurbished), `refurbed-at` (refurbished), `cdiscount-fr`, `fnac-fr`,
`galaxus-de`.

### Tier 3 — seller-side marketplace APIs (need a seller account)
`bol-nl`, `kaufland-de`, `otto-de`, `emag-ro`.

### Excluded — classifieds with no authorized access
Kleinanzeigen (DE), Marktplaats (NL), 2dehands/2ememain (BE), Leboncoin (FR),
Vinted (EU), Wallapop (ES), Bazoš (CZ). No official API and active anti-bot —
collecting them would break their terms and this project's rule.

## Adding an affiliate-feed shop (no code)

1. Get the product-feed URL from your affiliate network dashboard.
2. Ensure the shop exists in the `marketplaces` table (see
   `database/migrations/0002_marketplaces.sql`) with a matching `slug`.
3. Copy `collector/sources.example.json` to `collector/sources.json` and add an
   entry mapping our listing fields to the feed's columns/tags.
4. Flip the marketplace to `is_active = true` and run the collector.

`sources.json` is gitignored because feed URLs can embed network API keys.

## Adding an API connector (code)

Implement the `Connector` protocol (`slug` + `search(SearchQuery) ->
list[RawListing]`) in `collector/connectors/`, register it in
`main.py:build_service`, and gate it on its credentials like `EbayConnector`
does. `AliExpressConnector` and `AllegroConnector` are the next candidates.
