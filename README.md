# pricingCover

A **private, personal** electronics price-discovery tool for Europe. Search
marketplaces, compare listings, save favorites, and watch prices change over
time. Not a SaaS — there is no public sign-up, no billing, no multi-tenancy.
One admin account, your own data.

Default location: **Dresden, Germany**. Countries watched: Germany, France,
Belgium, Netherlands, Czech Republic. Currency: EUR.

## Architecture

Two small apps that share one Supabase database:

```
┌─────────────┐        ┌──────────────────┐        ┌──────────────┐
│  frontend   │  reads │     Supabase     │ writes │  collector   │
│ React+Vite  │───────▶│ Postgres + Auth  │◀───────│   Python     │
│  (Tamagui)  │  (RLS) │                  │(service│ (eBay API +  │
└─────────────┘        └──────────────────┘  role) │  scheduler)  │
                                                    └──────┬───────┘
                                                           │ official API
                                                     ┌─────▼──────┐
                                                     │    eBay    │
                                                     │ Browse API │
                                                     └────────────┘
```

- **frontend/** — React + TypeScript + Vite, styled with Tamagui, data via
  TanStack Query, validation via Zod, auth + data via Supabase. Runs locally
  (and can be deployed to Vercel if you want).
- **collector/** — Python process that runs your saved searches against the
  official eBay Browse API, normalizes and de-duplicates listings, tracks price
  changes, and records run logs. Runs locally on your machine.
- **database/** — SQL migrations for the Supabase schema (tables + RLS).

Only authorized, documented APIs are used. No scraping, no anti-bot bypassing.
Additional European sources (Kleinanzeigen, Marktplaats, Leboncoin, 2ememain,
Bazoš) may only be added through their permitted APIs/feeds.

## Prerequisites

- Node.js 20+ and npm
- Python 3.11+
- A free [Supabase](https://supabase.com) project
- An [eBay developer](https://developer.ebay.com) account (for the collector)

## 1. Set up Supabase (enables login)

1. Create a project at supabase.com.
2. Open **SQL Editor**, paste the contents of
   `database/migrations/0001_init.sql`, and run it. This creates the tables,
   row-level security, and a trigger that auto-creates your profile on sign-up.
3. Create your admin user: **Authentication → Users → Add user**, set an email
   and password, and tick **Auto Confirm User**. (There is no public sign-up by
   design — this is your single admin account.)

## 2. Run the frontend

```bash
cd frontend
cp .env.example .env         # then fill VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm install
npm run dev                  # http://localhost:5173
```

Find the URL and anon key in Supabase under **Settings → API**. Open the app and
log in with the admin account you created.

Frontend scripts:

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Type-check and build for production |
| `npm run preview` | Preview the production build |
| `npx vitest` | Run the unit tests |

## 3. Run the collector

```bash
cd collector
cp ../.env.example ../.env    # fill SUPABASE_* and EBAY_* values
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

python main.py run-once                 # run active saved searches once
python main.py schedule                 # run them on a schedule (default: hourly)
python main.py search "rtx 4070" --limit 50   # ad-hoc one-off search
```

The collector uses the Supabase **service-role** key (it bypasses RLS to write
shared data). Keep that key secret — it is never used by the frontend.

Create and manage saved searches from the app's **Monitoring** page; the
collector runs the ones marked active.

Collector tests:

```bash
cd collector && source .venv/bin/activate && pytest
```

## Features

1. **Dashboard** — summary stats, latest listings, lowest prices.
2. **Search** — filter by term, category, countries, condition, and price.
3. **Listing details** — full info, link to the marketplace, price trend.
4. **Favorites** — save listings for later.
5. **Monitoring** — saved searches the collector runs, plus run history.
6. **Price history** — how your favorites' prices move over time.
7. **Settings** — location, countries, currency, theme, and account.

## Project structure

```
pricingCover/
├── frontend/              # React + Vite + Tamagui app
│   └── src/
│       ├── components/    # reusable UI + app components
│       ├── pages/         # one screen per route
│       ├── hooks/         # TanStack Query hooks + auth
│       ├── services/      # Supabase data access
│       ├── theme/         # Tamagui config + light/dark provider
│       ├── config/        # app constants (countries, categories)
│       ├── types/         # Zod schemas + inferred types
│       └── lib/           # pure helpers
├── collector/             # Python collector
│   ├── connectors/        # marketplace connectors (eBay)
│   ├── services/          # config, Supabase client, normalize, orchestration
│   ├── scheduler/         # APScheduler runner
│   └── tests/             # pytest
├── database/migrations/   # Supabase SQL
├── .env.example           # collector env template
└── README.md
```

## Tech stack

**Frontend:** React, TypeScript, Vite, Tamagui, TanStack Query, Zod,
Supabase JS, React Router, Vitest.

**Collector:** Python, httpx, APScheduler, python-dotenv, pytest.

**Backend:** Supabase (PostgreSQL + Auth + Row Level Security).
