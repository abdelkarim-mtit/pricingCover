"""Shopify storefront connector — keyless, real data.

Every Shopify store exposes a public ``/products.json`` endpoint (the platform
publishes it on purpose, for exactly this kind of read). No API key, no account,
no scraping: one shop domain is enough. That makes it the easiest way to pull
real listings while API credentials (eBay, affiliate networks) are pending.

Add a shop with a ``{"type": "shopify", "slug": "...", "domain": "https://..."}``
entry in ``sources.json``. Prices are in the shop's own currency, so set
``currency`` per shop (Shopify does not put it in the feed).
"""

from __future__ import annotations

import logging
import time
from typing import Any

import httpx

from connectors.base import RawListing, SearchQuery

log = logging.getLogger(__name__)

_CACHE_TTL_SECONDS = 15 * 60
# After a failed catalog load (usually the shop rate-limiting us), don't retry it
# for the rest of a sweep — one failed shop must not get re-fetched once per seed
# query. A fresh process (next scheduled refresh) starts with a clean slate.
_FAILURE_COOLDOWN_SECONDS = 5 * 60
_PAGE_SIZE = 250  # Shopify's max per page


class ShopifyConnector:
    def __init__(
        self,
        slug: str,
        domain: str,
        *,
        currency: str = "EUR",
        country_code: str | None = None,
        default_condition: str = "new",
        exclude_accessories: bool = False,
        max_pages: int = 10,
        http: httpx.Client | None = None,
    ) -> None:
        self.slug = slug
        self._base = domain.rstrip("/")
        self._currency = currency
        self._country_code = country_code
        self._default_condition = default_condition
        self._exclude_accessories = exclude_accessories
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
                response = self._get_page(page)
                products = response.json().get("products") or []
                if not products:
                    break
                for product in products:
                    listings.extend(self._parse_product(product))
                time.sleep(0.4)  # be polite between pages
        except Exception:
            self._failed_until = now + _FAILURE_COOLDOWN_SECONDS
            raise

        log.info("Shopify '%s': loaded %d listings", self.slug, len(listings))
        self._cache = (now, listings)
        return listings

    def _get_page(self, page: int) -> httpx.Response:
        """GET one catalog page, retrying politely on rate limits."""
        url = f"{self._base}/products.json"
        params = {"limit": _PAGE_SIZE, "page": page}
        for attempt in range(3):
            response = self._http.get(url, params=params)
            if response.status_code in (429, 503) and attempt < 2:
                wait = 2 * (attempt + 1)
                log.warning("Shopify '%s' rate-limited; retrying in %ss", self.slug, wait)
                time.sleep(wait)
                continue
            response.raise_for_status()
            return response
        response.raise_for_status()
        return response

    def _parse_product(self, product: dict[str, Any]) -> list[RawListing]:
        """One product -> one listing per distinct condition grade.

        Refurbished shops put the grade in the variant title
        (e.g. "Sehr gut", "Gebraucht", "Good Condition"), so a single phone can
        appear as both used and refurbished at different prices. We keep the
        cheapest price per condition.
        """
        handle = product.get("handle")
        title = product.get("title")
        if not handle or not title:
            return []
        if self._exclude_accessories and _is_accessory(title):
            return []

        # cheapest price per condition across variants
        by_condition: dict[str, float] = {}
        for variant in product.get("variants") or []:
            try:
                price = float(variant.get("price"))
            except (TypeError, ValueError):
                continue
            if price <= 0:
                continue
            condition = (
                _condition_from_grade(variant.get("title"))
                or self._default_condition
            )
            if condition not in by_condition or price < by_condition[condition]:
                by_condition[condition] = price
        if not by_condition:
            return []

        images = product.get("images") or []
        image_url = images[0].get("src") if images else product.get("image", {}).get("src")
        description = _strip_html(product.get("body_html") or "")[:500] or None
        base_id = str(product.get("id") or handle)
        url = f"{self._base}/products/{handle}"
        seller = product.get("vendor") or self.slug

        # The shop's own product_type is too granular for our taxonomy, so we let
        # the normalizer infer the category from the title instead (hint=None).
        listings: list[RawListing] = []
        for condition, price in by_condition.items():
            listings.append(
                RawListing(
                    external_id=f"{base_id}-{condition}",
                    title=title,
                    url=url,
                    price=round(price, 2),
                    currency=self._currency,
                    description=description,
                    image_url=image_url,
                    condition=condition,
                    country_code=self._country_code,
                    seller=seller,
                )
            )
        return listings


# Grade keywords (German + English) -> our condition vocabulary. Order matters:
# check the most specific/worst first so "Gebraucht / Neu" reads as used, not new.
_GRADE_RULES: list[tuple[str, tuple[str, ...]]] = [
    ("for_parts", ("defekt", "defective", "for parts", "not working", "spares", "broken",
                   "bastler", "ersatzteil")),
    ("used", ("gebraucht", "used", "acceptable", "akzeptabel", "ausreichend", "fair")),
    ("refurbished", ("refurb", "wie neu", "like new", "sehr gut", "excellent", "pristine",
                     "great", "good", "gut", "generalüberholt")),
    ("new", ("brandneu", "brand new", "neuware", "neu", "new")),
]


def _condition_from_grade(text: str | None) -> str | None:
    if not text:
        return None
    low = text.lower()
    for condition, keywords in _GRADE_RULES:
        if any(keyword in low for keyword in keywords):
            return condition
    return None


# Titles containing these are accessories / spare parts, not devices.
# NOTE: match on English terms too — reBoxed (GB) and Revendo name protectors in
# English (e.g. "Revendo Glass … Privacy"). The double-s "glass" is deliberate:
# the German device spec "Standardglas"/"Nanotexturglas" (single s) is a real
# iPad screen option and must NOT be filtered, so we never add a bare "glas".
_ACCESSORY_KEYWORDS = (
    "case", "cover", "hülle", "huelle", "protector", "screen protector",
    "schutzglas", "panzerglas", "glass", "tempered", "privacy glass",
    "schutzfolie", "reparatur", "repair", "ersatzteil", "kabel", "cable", "charger",
    "ladegerät", "ladegeraet", "ladebuchse", "adapter", "bundle", "strap", "armband",
    "watch band", "watch strap", "halterung", "mount", "stylus", "pencil", "tasche",
    "sleeve", "dock", "ständer", "staender", "grip", "netzteil", "akku reparatur",
    "display reparatur", "magsafe", "magic keyboard", "smart keyboard",
    "keyboard folio", "powerbank", "power bank",
    "airpod", "earbud", "earphone", "headphone", "kopfhörer", "kopfhoerer",
)


def _is_accessory(title: str) -> bool:
    low = title.lower()
    return any(keyword in low for keyword in _ACCESSORY_KEYWORDS)


def _matches(item: RawListing, tokens: list[str]) -> bool:
    if not tokens:
        return True
    haystack = f"{item.title} {item.category_hint or ''}".lower()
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
