import httpx

from connectors.base import SearchQuery
from connectors.woocommerce import WooCommerceConnector, _price

PAGE_1 = [
    {
        "id": 501,
        "name": "Raspberry Pi Smart Display",
        "permalink": "https://shop.example.com/product/pi-display/",
        "short_description": "<p>A nice <b>display</b>.</p>",
        "prices": {"price": "3373", "currency_code": "EUR", "currency_minor_unit": 2},
        "images": [{"src": "https://img/display.jpg"}],
        "type": "simple",
    },
    {
        "id": 502,
        "name": "Jumper Wires",
        "permalink": "https://shop.example.com/product/jumper-wires/",
        "prices": {"price": "199", "currency_code": "EUR", "currency_minor_unit": 2},
        "images": [],
    },
]


def _connector(pages: list[list]) -> WooCommerceConnector:
    calls = {"n": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        idx = calls["n"]
        calls["n"] += 1
        return httpx.Response(200, json=pages[idx] if idx < len(pages) else [])

    client = httpx.Client(transport=httpx.MockTransport(handler))
    return WooCommerceConnector(
        "testwoo", "https://shop.example.com", country_code="IT", http=client
    )


def test_maps_product_and_scales_minor_units():
    conn = _connector([PAGE_1])
    items = conn.search(SearchQuery(query="raspberry display", limit=100))
    assert len(items) == 1
    d = items[0]
    assert d.external_id == "501"
    assert d.price == 33.73  # 3373 minor units / 100
    assert d.currency == "EUR"
    assert d.country_code == "IT"
    assert d.url == "https://shop.example.com/product/pi-display/"
    assert d.image_url == "https://img/display.jpg"
    assert "nice display" in (d.description or "")


def test_search_filters_by_price():
    conn = _connector([PAGE_1])
    assert len(conn.search(SearchQuery(query="", limit=100))) == 2
    cheap = conn.search(SearchQuery(query="", max_price=5, limit=100))
    assert len(cheap) == 1 and cheap[0].external_id == "502"


def test_price_scaling():
    assert _price({"price": "3373", "currency_code": "EUR", "currency_minor_unit": 2}) == (
        33.73,
        "EUR",
    )
    assert _price({"price": "0", "currency_minor_unit": 2})[0] is None
    assert _price({})[0] is None
