"""pricingCover collector entrypoint.

Usage:
    python main.py run-once           # run all active saved searches once
    python main.py schedule           # run active searches on a schedule
    python main.py search "rtx 4070"  # run a one-off ad-hoc search
"""

from __future__ import annotations

import argparse
import logging

from connectors.base import Connector
from connectors.ebay import EbayConnector
from connectors.feed import FeedConnector
from connectors.shopify import ShopifyConnector
from connectors.woocommerce import WooCommerceConnector
from scheduler.runner import start_scheduler
from services.collector import CollectorService
from services.config import Settings, load_settings, load_sources
from services.constants import REFRESH_SEED_QUERIES
from services.rates import EurRates
from services.supabase_client import SupabaseRest


def _price_eur_supported(db: SupabaseRest) -> bool:
    """True if listings.price_eur exists (migration 0003 applied)."""
    try:
        db.select("listings", {"select": "price_eur", "limit": "1"})
        return True
    except Exception:
        return False


def build_service(settings: Settings, db: SupabaseRest) -> CollectorService:
    connectors: dict[str, Connector] = {}

    # eBay Browse API (buyer-side official API). Only enable it if the
    # credentials actually authenticate — otherwise it would log a 401 on every
    # run. This keeps the activity feed clean until valid keys are in place.
    try:
        ebay = EbayConnector(
            settings.ebay_client_id,
            settings.ebay_client_secret,
            oauth_url=settings.ebay_oauth_url,
            api_base=settings.ebay_api_base,
            marketplace_id=settings.ebay_marketplace_id,
        )
        ebay._get_token()  # verify credentials once
        connectors["ebay"] = ebay
        logging.info("eBay connector enabled")
    except RuntimeError as exc:
        logging.warning("eBay connector disabled: %s", exc)
    except Exception as exc:  # invalid keys, network, etc.
        logging.warning("eBay connector disabled (credentials not accepted): %s", exc)

    feeds, shopify, woo = load_sources()

    # Shopify storefronts (keyless, public /products.json).
    for source in shopify:
        connectors[source.slug] = ShopifyConnector(
            source.slug,
            source.domain,
            currency=source.currency,
            country_code=source.country_code,
            default_condition=source.default_condition,
            exclude_accessories=source.exclude_accessories,
        )
        logging.info("Shopify connector enabled: %s", source.slug)

    # WooCommerce shops (keyless, public Store API).
    for source in woo:
        connectors[source.slug] = WooCommerceConnector(
            source.slug,
            source.domain,
            country_code=source.country_code,
        )
        logging.info("WooCommerce connector enabled: %s", source.slug)

    # Affiliate product feeds (one connector per shop in sources.json).
    for source in feeds:
        connectors[source.slug] = FeedConnector(
            source.slug,
            source.feed_url,
            fmt=source.fmt,
            field_map=source.field_map,
            country_code=source.country_code,
            delimiter=source.delimiter,
            xml_item_tag=source.xml_item_tag,
        )
        logging.info("Feed connector enabled: %s", source.slug)

    write_price_eur = _price_eur_supported(db)
    if not write_price_eur:
        logging.warning(
            "listings.price_eur not found — skipping EUR normalization. "
            "Apply database/migrations/0003_price_eur.sql, then re-run."
        )

    return CollectorService(
        db,
        connectors,
        max_results=settings.max_results,
        eur_rates=EurRates(),
        write_price_eur=write_price_eur,
    )


def main() -> None:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    )

    parser = argparse.ArgumentParser(prog="pricingcover-collector")
    subcommands = parser.add_subparsers(dest="command", required=True)
    subcommands.add_parser("run-once", help="Run all active saved searches once")
    subcommands.add_parser("schedule", help="Run active saved searches on a schedule")
    subcommands.add_parser(
        "refresh",
        help="Sweep every configured shop with the phone/MacBook seed queries",
    )
    subcommands.add_parser(
        "backfill-products",
        help="Link existing listings to products (one-time catch-up)",
    )
    subcommands.add_parser(
        "backfill-prices",
        help="Fill listings.price_eur from price + currency at current ECB rates "
        "(no shop calls; safe to re-run)",
    )
    ad_hoc = subcommands.add_parser("search", help="Run a one-off ad-hoc search")
    ad_hoc.add_argument("query", help="Search term")
    ad_hoc.add_argument("--category", default=None)
    ad_hoc.add_argument("--limit", type=int, default=None)
    ad_hoc.add_argument(
        "--source",
        action="append",
        help="Limit to these marketplace slugs (repeatable). "
        "Default: every configured source.",
    )

    args = parser.parse_args()
    settings = load_settings()

    with SupabaseRest(settings.supabase_url, settings.supabase_service_key) as db:
        service = build_service(settings, db)

        if args.command == "run-once":
            service.run_active_searches()
        elif args.command == "refresh":
            service.run_refresh(list(REFRESH_SEED_QUERIES))
        elif args.command == "backfill-products":
            result = service.backfill_products()
            logging.info("Backfill result: %s", result)
        elif args.command == "backfill-prices":
            result = service.backfill_prices()
            logging.info("Price backfill result: %s", result)
        elif args.command == "schedule":
            start_scheduler(service, settings.interval_minutes)
        elif args.command == "search":
            if args.limit:
                service.max_results = args.limit
            slugs = args.source or list(service.connectors.keys())
            if not slugs:
                logging.error("No sources configured. Set up eBay or sources.json.")
                return
            logging.info("Searching %s on: %s", args.query, ", ".join(slugs))
            result = service.run_search(
                {
                    "query": args.query,
                    "category": args.category,
                    "marketplaces": slugs,
                }
            )
            logging.info("Ad-hoc search result: %s", result)


if __name__ == "__main__":
    main()
