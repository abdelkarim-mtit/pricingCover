from services.normalize import infer_category, normalized_name


def test_normalized_name_strips_punctuation_and_case():
    assert (
        normalized_name("Apple iPhone 14 Pro (128GB) - Space Black!")
        == "apple iphone 14 pro 128gb space black"
    )


def test_infer_category_prefers_explicit_hint():
    assert infer_category("something unrelated", hint="laptops") == "laptops"


def test_infer_category_from_keywords():
    assert infer_category("NVIDIA GeForce RTX 4070 Graphics Card") == "gpus"
    assert infer_category("Apple MacBook Pro 14 M3") == "laptops"
    assert infer_category("Sony PlayStation 5 Console") == "consoles"
    assert infer_category("Samsung 2TB NVMe SSD") == "components"


def test_infer_category_falls_back_to_other():
    assert infer_category("Mystery gadget 9000") == "other"
