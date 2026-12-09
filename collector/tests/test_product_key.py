"""Tests for the product-identity parser used to group listings across shops."""

from __future__ import annotations

import pytest

from services.product_key import parse_product


def key(title: str) -> str | None:
    p = parse_product(title)
    return p.key if p else None


@pytest.mark.parametrize(
    "title, expected_key",
    [
        # iPhone — storage is part of identity, colour/grade/brand-prefix are not.
        ("Apple iPhone 14 Pro 128 GB Schwarz", "apple iphone 14 pro 128gb"),
        ("iPhone 14 Pro 128GB", "apple iphone 14 pro 128gb"),
        ("Apple iPhone 14 Pro Max 256 GB Space Schwarz", "apple iphone 14 pro max 256gb"),
        ("Apple iPhone 11  64 GB Weiß", "apple iphone 11 64gb"),
        ("Apple iPhone Air 256 GB Lichtgold", "apple iphone air 256gb"),
        ("iPhone Duo 2TB", "apple iphone duo 2tb"),
        # Samsung Galaxy phones, including foldables with messy casing.
        ("Samsung Galaxy S23 128 GB Rosa", "samsung galaxy s23 128gb"),
        ("Samsung Galaxy S20 FE 128 GB Rot", "samsung galaxy s20 fe 128gb"),
        ("Galaxy A57 5G 512GB", "samsung galaxy a57 512gb"),
        ("Samsung Galaxy Z Fold8 Ultra Dual-SIM 1 TB Cream", "samsung galaxy z fold8 ultra 1tb"),
        ("Galaxy Z Fold8 Ultra 1TB", "samsung galaxy z fold8 ultra 1tb"),
        # Google Pixel, including the Fold with no number.
        ("Google Pixel 8 Pro 1TB", "google pixel 8 pro 1tb"),
        ("Google Pixel 7 Pro 5G 256GB", "google pixel 7 pro 256gb"),
        ("Google Pixel Fold 512GB", "google pixel fold 512gb"),
        # OnePlus + Xiaomi (in the collector's seed queries).
        ("OnePlus 15R 256 GB Charcoal Black", "oneplus 15r 256gb"),
        ("OnePlus Nord CE6 Dual SIM 256 GB Fresh Blue", "oneplus nord ce6 256gb"),
        ("Xiaomi 17 Ultra 512 GB Schwarz", "xiaomi 17 ultra 512gb"),
        ("Xiaomi Redmi 12 5G 128 GB Schwarz", "xiaomi redmi 12 128gb"),
        # MacBooks — Apple Silicon: size + chip + RAM + storage, no year/colour.
        ("Refurbished MacBook Pro 16\" M3 Max 2023 48GB/1TB", "apple macbook pro 16 m3 max 48gb 1tb"),
        ("Refurbished MacBook Air 13\" M2 2022 8GB/256GB", "apple macbook air 13 m2 8gb 256gb"),
        # iPad — chip or generation + screen + storage + connectivity.
        (
            "Apple iPad Pro 6. Gen M2 (2022) 12.9\", 256 GB, Wi-Fi Silber",
            "apple ipad pro 12.9 m2 256gb wifi",
        ),
        ("Outlet - Apple iPad 9. Gen (2021), 64 GB, Wi-Fi Silber", "apple ipad gen9 64gb wifi"),
        # Watches — case size + connectivity, colour dropped.
        ("Apple Watch Series 9 45 mm Schwarz", "apple watch series 9 45mm"),
        ("Apple Watch Ultra 2", "apple watch ultra 2"),
        ("Samsung Galaxy Watch6 Classic 47mm Bluetooth + Cellular", "samsung galaxy watch 6 classic 47mm cellular"),
        ("Samsung Galaxy Watch Ultra 47mm Bluetooth", "samsung galaxy watch ultra 47mm bluetooth"),
    ],
)
def test_parse_product_key(title: str, expected_key: str) -> None:
    assert key(title) == expected_key


def test_same_product_different_shops_groups_together() -> None:
    """The core property: differently-worded titles for one product share a key."""
    a = key("Apple iPhone 18 Pro Max 256 GB Burgunder")
    b = key("iPhone 18 Pro Max 256GB")
    assert a == b is not None


def test_different_storage_does_not_group() -> None:
    assert key("iPhone 14 Pro 128GB") != key("iPhone 14 Pro 256GB")


def test_colour_is_not_part_of_identity() -> None:
    assert key("Samsung Galaxy S23 128 GB Rosa") == key("Samsung Galaxy S23 256 GB Lime".replace("256", "128"))


def test_accessories_and_unknowns_return_none() -> None:
    assert parse_product("Samsung Galaxy Buds+") is None
    assert parse_product("MagSafe Batterie") is None
    assert parse_product("USB-C Kabel 2m") is None


def test_parse_product_sets_category_and_brand() -> None:
    p = parse_product("Apple iPhone 14 Pro 128 GB Schwarz")
    assert p is not None
    assert p.category == "smartphones"
    assert p.brand == "Apple"
    assert p.model == "iPhone 14 Pro"
    assert p.attributes["storage_gb"] == 128
