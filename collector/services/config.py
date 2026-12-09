"""Load collector configuration from environment variables (and .env files)."""

from __future__ import annotations

import json
import logging
import os
from dataclasses import dataclass
from pathlib import Path

log = logging.getLogger(__name__)


def _load_dotenv() -> None:
    """Load .env from the repo root and from collector/, if python-dotenv exists."""
    try:
        from dotenv import load_dotenv
    except ImportError:
        return
    repo_root = Path(__file__).resolve().parents[2]
    load_dotenv(repo_root / ".env")
    load_dotenv(Path(__file__).resolve().parents[1] / ".env")


@dataclass(frozen=True)
class Settings:
    supabase_url: str
    supabase_service_key: str
    ebay_client_id: str
    ebay_client_secret: str
    ebay_env: str
    ebay_marketplace_id: str
    interval_minutes: int
    max_results: int

    @property
    def ebay_oauth_url(self) -> str:
        if self.ebay_env == "sandbox":
            return "https://api.sandbox.ebay.com/identity/v1/oauth2/token"
        return "https://api.ebay.com/identity/v1/oauth2/token"

    @property
    def ebay_api_base(self) -> str:
        if self.ebay_env == "sandbox":
            return "https://api.sandbox.ebay.com/buy/browse/v1"
        return "https://api.ebay.com/buy/browse/v1"


@dataclass(frozen=True)
class FeedSource:
    """One affiliate product feed (CSV/XML) mapped onto listing fields."""

    slug: str
    name: str
    feed_url: str
    field_map: dict[str, str]
    fmt: str = "csv"
    country_code: str | None = None
    delimiter: str = ","
    xml_item_tag: str = "item"


@dataclass(frozen=True)
class ShopifySource:
    """One Shopify storefront, read keyless via its public /products.json."""

    slug: str
    name: str
    domain: str
    currency: str = "EUR"
    country_code: str | None = None
    default_condition: str = "new"
    exclude_accessories: bool = False


@dataclass(frozen=True)
class WooSource:
    """One WooCommerce shop, read keyless via its public Store API."""

    slug: str
    name: str
    domain: str
    country_code: str | None = None


def _read_sources_file(path: Path | None) -> list[dict]:
    sources_path = path or Path(__file__).resolve().parents[1] / "sources.json"
    if not sources_path.exists():
        return []
    try:
        return json.loads(sources_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        log.warning("Could not read sources from %s: %s", sources_path, exc)
        return []


def load_sources(
    path: Path | None = None,
) -> tuple[list[FeedSource], list[ShopifySource], list[WooSource]]:
    """Read all data sources from collector/sources.json (optional).

    Entries are typed by `type` ("shopify", "woocommerce" or "feed", default
    "feed"). Keeping this declarative means adding a shop is a config edit, not a
    code change. Missing file => no extra sources (eBay still works).
    """
    feeds: list[FeedSource] = []
    shopify: list[ShopifySource] = []
    woo: list[WooSource] = []
    for entry in _read_sources_file(path):
        if not isinstance(entry, dict) or "slug" not in entry:
            continue
        kind = entry.get("type", "feed")
        try:
            if kind == "shopify":
                shopify.append(
                    ShopifySource(
                        slug=entry["slug"],
                        name=entry["name"],
                        domain=entry["domain"],
                        currency=entry.get("currency", "EUR"),
                        country_code=entry.get("country_code"),
                        default_condition=entry.get("default_condition", "new"),
                        exclude_accessories=entry.get("exclude_accessories", False),
                    )
                )
            elif kind == "woocommerce":
                woo.append(
                    WooSource(
                        slug=entry["slug"],
                        name=entry["name"],
                        domain=entry["domain"],
                        country_code=entry.get("country_code"),
                    )
                )
            else:
                feeds.append(
                    FeedSource(
                        slug=entry["slug"],
                        name=entry["name"],
                        feed_url=entry["feed_url"],
                        field_map=entry["field_map"],
                        fmt=entry.get("format", "csv"),
                        country_code=entry.get("country_code"),
                        delimiter=entry.get("delimiter", ","),
                        xml_item_tag=entry.get("xml_item_tag", "item"),
                    )
                )
        except KeyError as exc:
            log.warning("Skipping invalid source %r (missing %s)", entry.get("slug"), exc)
    return feeds, shopify, woo


def _require(name: str) -> str:
    value = os.environ.get(name)
    if not value:
        raise RuntimeError(
            f"Missing required environment variable: {name}. "
            "Copy .env.example to .env and fill it in."
        )
    return value


def load_settings() -> Settings:
    _load_dotenv()
    return Settings(
        supabase_url=_require("SUPABASE_URL").rstrip("/"),
        supabase_service_key=_require("SUPABASE_SERVICE_ROLE_KEY"),
        ebay_client_id=os.environ.get("EBAY_CLIENT_ID", ""),
        ebay_client_secret=os.environ.get("EBAY_CLIENT_SECRET", ""),
        ebay_env=os.environ.get("EBAY_ENV", "production"),
        ebay_marketplace_id=os.environ.get("EBAY_MARKETPLACE_ID", "EBAY_DE"),
        interval_minutes=int(os.environ.get("COLLECTOR_INTERVAL_MINUTES", "60")),
        max_results=int(os.environ.get("COLLECTOR_MAX_RESULTS", "100")),
    )
