import httpx

from connectors.base import SearchQuery
from connectors.feed import FeedConnector, _parse_price

FIELD_MAP = {
    "external_id": "id",
    "title": "name",
    "url": "link",
    "price": "price",
    "currency": "currency",
    "image_url": "image",
    "category": "cat",
}

CSV_FEED = (
    "id,name,link,price,currency,image,cat\n"
    "1,NVIDIA RTX 4070 Gaming OC,https://shop.de/1,529.99,EUR,https://img/1.jpg,gpu\n"
    "2,Apple MacBook Air M2,https://shop.de/2,\"1.199,00\",EUR,https://img/2.jpg,laptop\n"
    "3,Broken Row Without Price,https://shop.de/3,,EUR,,other\n"
)

XML_FEED = (
    "<products>"
    "<product><id>10</id><name>Sony PlayStation 5</name>"
    "<link>https://shop.nl/10</link><price>499.00</price>"
    "<currency>EUR</currency><image>https://img/10.jpg</image></product>"
    "<product><id>11</id><name>Xbox Series X</name>"
    "<link>https://shop.nl/11</link><price>499.00</price></product>"
    "</products>"
)


def _connector(body: str, *, fmt: str = "csv", **kwargs) -> FeedConnector:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, text=body)

    client = httpx.Client(transport=httpx.MockTransport(handler))
    return FeedConnector(
        "testshop",
        "https://feed.example.com/feed",
        fmt=fmt,
        field_map=FIELD_MAP,
        country_code="DE",
        http=client,
        **kwargs,
    )


def test_csv_feed_parses_and_maps_fields():
    conn = _connector(CSV_FEED)
    items = conn.search(SearchQuery(query="", limit=100))
    assert len(items) == 2  # the row without a price is skipped
    rtx = items[0]
    assert rtx.external_id == "1"
    assert rtx.price == 529.99
    assert rtx.country_code == "DE"
    assert rtx.category_hint == "gpu"
    assert rtx.seller == "testshop"


def test_csv_feed_parses_european_price():
    conn = _connector(CSV_FEED)
    items = conn.search(SearchQuery(query="macbook", limit=100))
    assert len(items) == 1
    assert items[0].price == 1199.00


def test_search_filters_by_all_tokens_and_price():
    conn = _connector(CSV_FEED)
    assert conn.search(SearchQuery(query="rtx 4070", limit=100))
    assert not conn.search(SearchQuery(query="rtx radeon", limit=100))
    assert not conn.search(SearchQuery(query="rtx", max_price=100, limit=100))


def test_xml_feed_parses_item_tag():
    conn = _connector(XML_FEED, fmt="xml", xml_item_tag="product")
    items = conn.search(SearchQuery(query="playstation", limit=100))
    assert len(items) == 1
    assert items[0].external_id == "10"
    assert items[0].price == 499.00


def test_parse_price_handles_formats():
    assert _parse_price("1234.56") == 1234.56
    assert _parse_price("1.234,56") == 1234.56
    assert _parse_price("1234,56") == 1234.56
    assert _parse_price("€ 99,90") == 99.90
    assert _parse_price("1,299.00 EUR") == 1299.00
    assert _parse_price("") is None
    assert _parse_price(None) is None
