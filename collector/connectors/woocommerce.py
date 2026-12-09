"""WooCommerce Store API connector — keyless, real data.

WooCommerce ships a public Store API at ``/wp-json/wc/store/products`` (no key,
read-only, meant for storefronts). Many European electronics shops run on
WooCommerce, so this is a second keyless source type alongside Shopify.

Prices come in the shop's own currency and in *minor units* (cents) as strings,
with a ``currency_minor_unit`` to scale by — handled here.

Add a shop with ``{"type": "woocommerce", "domain": "https://..."}`` in
``sources.json``.
"""

from __future__ import annotations

import logging
import time
from typing import Any

import httpx

from connectors.base import RawListing, SearchQuery

log = logging.getLogger(__name__)

_CACHE_TTL_SECONDS = 15 * 60
# See shopify.py: after a failed load, skip this shop for the rest of the sweep
# instead of re-fetching it once per seed query.
_FAILURE_COOLDOWN_SECONDS = 5 * 60
_PAGE_SIZE = 100  # Store API max per_page


class WooCommerceConnector:
    def __init__(
        self,
        slug: str,
        domain: str,
        *,
        country_code: str | None = None,
        max_pages: int = 20,
        http: httpx.Client | None = None,
    ) -> None:
        self.slug = slug
        self._base = domain.rstrip("/")
        self._country_code = country_code
        self._max_pages = max_pages
        self._http = http or httpx.Client(
            timeout=30.0,
            follow_redirects=True,
            headers={"User-Agent": "pricingCover/0.1 (personal price tracker)"},
        )
        self._cache: tuple[float, list[RawListing]] | None = None
        self._failed_until: float = 0.0

    def close(self) -> None:
        self._http.close()

    # --- search --------------------------------------------------------------

    def search(self, query: SearchQuery) -> list[RawListing]:
        products = self._load()
        tokens = [t for t in query.query.lower().split() if t]

        results: list[RawListing] = []
        for item in products:
            if not _matches(item, tokens):
                continue
            if query.min_price is not None and item.price < query.min_price:
                continue
            if query.max_price is not None and item.price > query.max_price:
                continue
            results.append(item)
            if len(results) >= query.limit:
                break
        return results

    # --- catalog loading -----------------------------------------------------

    def _load(self) -> list[RawListing]:
        now = time.time()
        if self._cache is not None and now - self._cache[0] < _CACHE_TTL_SECONDS:
            return self._cache[1]
        if now < self._failed_until:
            # A recent load failed; serve nothing until the cooldown passes rather
            # than re-hammering the shop for every remaining seed query.
            return []

        listings: list[RawListing] = []
        try:
            for page in range(1, self._max_pages + 1):
                response = self._http.get(
                    f"{self._base}/wp-json/wc/store/products",
                    params={"per_page": _PAGE_SIZE, "page": page},
                )
                response.raise_for_status()
                products = response.json()
                if not isinstance(products, list) or not products:
                    break
                for product in products:
                    parsed = self._parse_product(product)
                    if parsed is not None:
                        listings.append(parsed)
        except Exception:
            self._failed_until = now + _FAILURE_COOLDOWN_SECONDS
            raise

        log.info("WooCommerce '%s': loaded %d products", self.slug, len(listings))
        self._cache = (now, listings)
        return listings

    def _parse_product(self, product: dict[str, Any]) -> RawListing | None:
        price, currency = _price(product.get("prices") or {})
        url = product.get("permalink")
        title = product.get("name")
        item_id = product.get("id")
        if price is None or not url or not title or item_id is None:
            return None

        images = product.get("images") or []
        image_url = images[0].get("src") if images else None
        description = _strip_html(product.get("short_description") or "")[:500] or None

        return RawListing(
            external_id=str(item_id),
            title=title,
            url=url,
            price=price,
            currency=currency,
            description=description,
            image_url=image_url,
            condition="new",
            country_code=self._country_code,
            seller=self.slug,
        )


def _price(prices: dict[str, Any]) -> tuple[float | None, str]:
    """WooCommerce gives price as minor units (cents) with a scale factor."""
    raw = prices.get("price")
    currency = prices.get("currency_code") or "EUR"
    if raw is None:
        return None, currency
    try:
        minor = int(prices.get("currency_minor_unit", 2))
        value = float(raw) / (10**minor)
    except (TypeError, ValueError):
        return None, currency
    return (round(value, 2) if value > 0 else None), currency


def _matches(item: RawListing, tokens: list[str]) -> bool:
    if not tokens:
        return True
    haystack = f"{item.title} {item.description or ''}".lower()
    return all(token in haystack for token in tokens)


def _strip_html(html: str) -> str:
    out: list[str] = []
    depth = 0
    for char in html:
        if char == "<":
            depth += 1
        elif char == ">":
            depth = max(0, depth - 1)
        elif depth == 0:
            out.append(char)
    return " ".join("".join(out).split())
