from connectors.ebay import EbayConnector, _condition_from_text

SAMPLE_ITEM = {
    "itemId": "v1|1234567890|0",
    "title": "NVIDIA GeForce RTX 4070 Graphics Card",
    "itemWebUrl": "https://www.ebay.de/itm/1234567890",
    "price": {"value": "529.99", "currency": "EUR"},
    "image": {"imageUrl": "https://i.ebayimg.com/images/g/abc/s-l500.jpg"},
    "conditionId": "1000",
    "condition": "New",
    "itemLocation": {"city": "Berlin", "country": "DE"},
    "seller": {"username": "techseller"},
}


def test_parse_item_maps_fields():
    raw = EbayConnector._parse_item(SAMPLE_ITEM)
    assert raw is not None
    assert raw.external_id == "v1|1234567890|0"
    assert raw.title.startswith("NVIDIA GeForce RTX 4070")
    assert raw.price == 529.99
    assert raw.currency == "EUR"
    assert raw.condition == "new"
    assert raw.country_code == "DE"
    assert raw.location == "Berlin, DE"
    assert raw.seller == "techseller"
    assert raw.image_url.endswith(".jpg")


def test_parse_item_without_price_is_skipped():
    assert EbayConnector._parse_item({"itemId": "x", "title": "t"}) is None


def test_condition_from_text():
    assert _condition_from_text("Seller refurbished") == "refurbished"
    assert _condition_from_text("For parts or not working") == "for_parts"
    assert _condition_from_text("Brand New") == "new"
    assert _condition_from_text("Used - Very Good") == "used"
    assert _condition_from_text(None) is None
