import httpx
import pytest

from connectors.base import SearchQuery
from connectors.shopify import (
    ShopifyConnector,
    _condition_from_grade,
    _is_accessory,
    _strip_html,
)

MAKER_PAGE = {
    "products": [
        {
            "id": 111,
            "title": "Raspberry Pi 5 8GB",
            "handle": "raspberry-pi-5-8gb",
            "vendor": "Raspberry Pi",
            "product_type": "SBC",
            "body_html": "<p>The <b>fastest</b> Pi yet.</p>",
            "variants": [{"id": 1, "price": "89.90"}, {"id": 2, "price": "79.90"}],
            "images": [{"src": "https://img/pi5.jpg"}],
        }
    ]
}

# A refurbished phone shop: grade is encoded in the variant title.
REFURB_PAGE = {
    "products": [
        {
            "id": 222,
            "title": "Apple iPhone 13 128GB",
            "handle": "iphone-13-128gb",
            "vendor": "Apple",
            "product_type": "Smartphone",
            "variants": [
                {"id": 10, "title": "Blau / Neu", "price": "699.00"},
                {"id": 11, "title": "Blau / Sehr gut", "price": "519.00"},
                {"id": 12, "title": "Blau / Gebraucht", "price": "449.00"},
            ],
            "images": [{"src": "https://img/iphone.jpg"}],
        }
    ]
}


def _connector(pages: list[dict], **kwargs) -> ShopifyConnector:
    calls = {"n": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        idx = calls["n"]
        calls["n"] += 1
        return httpx.Response(200, json=pages[idx] if idx < len(pages) else {"products": []})

    client = httpx.Client(transport=httpx.MockTransport(handler))
    return ShopifyConnector(
        "testshop", "https://shop.example.com", currency="EUR", http=client, **kwargs
    )


def test_maker_product_collapses_to_one_new_listing():
    conn = _connector([MAKER_PAGE])
    items = conn.search(SearchQuery(query="raspberry", limit=100))
    assert len(items) == 1  # color/size variants collapse to one "new"
    pi = items[0]
    assert pi.external_id == "111-new"
    assert pi.price == 79.90  # cheapest variant
    assert pi.condition == "new"
    assert "fastest Pi yet" in (pi.description or "")


def test_refurb_product_splits_by_condition():
    conn = _connector([REFURB_PAGE], default_condition="refurbished")
    items = conn.search(SearchQuery(query="iphone", limit=100))
    by_cond = {i.condition: i.price for i in items}
    assert by_cond == {"new": 699.00, "refurbished": 519.00, "used": 449.00}
    assert all(i.external_id.startswith("222-") for i in items)


def test_search_filters_by_price_per_condition():
    conn = _connector([REFURB_PAGE], default_condition="refurbished")
    cheap = conn.search(SearchQuery(query="iphone", max_price=500, limit=100))
    assert {i.condition for i in cheap} == {"used"}


def test_condition_from_grade():
    assert _condition_from_grade("Blau / Gebraucht") == "used"
    assert _condition_from_grade("Silber / Sehr gut") == "refurbished"
    assert _condition_from_grade("Good Condition") == "refurbished"
    assert _condition_from_grade("Neu") == "new"
    assert _condition_from_grade("defekt / Bastler") == "for_parts"
    assert _condition_from_grade("Blau") is None  # no grade keyword


def test_is_accessory_catches_protectors_and_addons():
    # Real noise that was leaking in as cheap "smartphones"/"tablets".
    assert _is_accessory("Revendo Glass iPhone 18 Pro Max Privacy")
    assert _is_accessory("Gebraucht - Apple iPhone Air MagSafe Batterie")
    assert _is_accessory("Outlet - Apple Magic Keyboard für iPad Pro 11")
    assert _is_accessory("Outlet - Apple Smart Keyboard Folio iPad Pro 11, CH Layout")
    assert _is_accessory("Panzerglas Schutzfolie iPhone 15")


def test_is_accessory_keeps_real_devices():
    # The German screen spec "-glas" (single s) must survive: these are devices.
    assert not _is_accessory('Apple iPad Pro M5 (2025) 13", 1 TB, Nanotexturglas, Silber')
    assert not _is_accessory('Apple iPad Pro M4 (2024) 11", 512 GB, Standardglas')
    assert not _is_accessory('Apple MacBook Pro 14" Nanotextur Display, M6')
    assert not _is_accessory("Apple iPhone 13 128GB")


def test_strip_html():
    assert _strip_html("<p>Hello <b>world</b></p>") == "Hello world"


def test_failed_load_is_not_refetched_for_every_seed_query(monkeypatch):
    """A rate-limiting shop must be hit once per sweep, not once per seed query.

    Regression for the 429 storm: without the failure cooldown, each of the ~10
    refresh seed queries re-triggered the full catalog fetch (with retries),
    multiplying the load on an already-struggling shop.
    """
    import connectors.shopify as shopify_mod

    monkeypatch.setattr(shopify_mod.time, "sleep", lambda *a, **k: None)

    calls = {"n": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        calls["n"] += 1
        return httpx.Response(429, json={})

    client = httpx.Client(transport=httpx.MockTransport(handler))
    conn = ShopifyConnector("testshop", "https://shop.example.com", http=client)

    # First seed query: every attempt is rate-limited, so the load fails.
    with pytest.raises(httpx.HTTPStatusError):
        conn.search(SearchQuery(query="iphone", limit=100))
    after_first = calls["n"]
    assert after_first > 0

    # Remaining seed queries in the same sweep serve nothing without re-fetching.
    assert conn.search(SearchQuery(query="macbook", limit=100)) == []
    assert conn.search(SearchQuery(query="ipad", limit=100)) == []
    assert calls["n"] == after_first  # no further network requests
