"""Matching, sorting, and grouping on the Coffees page's bag list, run under Node."""
import json

import pytest
from jsrun import run_js


def bag(name, status="open", bought="2026-01-01", reviews=(), roaster="Roaster", **coffee):
    return {"status": status, "purchased_on": bought, "roaster": {"name": roaster, "city": None},
            "coffee": {"name": name, **coffee},
            "reviews": [{"method": m, "rating": r} for m, r in reviews]}


def js(expression):
    return run_js(expression, "util", "scale", "list")


def names(bags, sort="recent", method=""):
    return [b["coffee"]["name"] for b in js(f"blSort({json.dumps(bags)}, {json.dumps(sort)}, {json.dumps(method)})")]


def matches(b, **filters):
    return js(f"blMatch({json.dumps(b)}, {json.dumps(filters)})")


@pytest.mark.parametrize("query", ["cafe", "CAFÉ", "narino", "Nariño cafe", ""])
def test_search_ignores_accents_and_case(query):
    assert matches(bag("Café Nariño"), q=query)


@pytest.mark.parametrize("query", ["alex", "portland", "huila", "natural", "finca", "gesha", "shop", "springfield",
                                   "japan", "spring trip", "jasmine", "private", "v60", "cherry", "sour"])
def test_search_covers_every_field(query):
    b = bag("Kiriga", roaster="Alex & Co", origin="Kenya", region="Huila", process="natural", producer="Finca Uno",
            varietal="Gesha", roaster_notes="jasmine")
    b["roaster"]["city"] = "Portland"
    b.update(shop="Corner Shop", city="Springfield", country="Japan", trip="Spring trip", notes="private",
             reviews=[{"method": "V60", "rating": 8, "flavors": "cherry", "notes": "a bit sour"}])
    assert matches(b, q=query)


def test_every_word_must_match():
    assert not matches(bag("Kiriga", origin="Kenya"), q="kiriga decaf")


def test_filters():
    b = bag("Blend", origin="Brazil, Colombia", process="Washed", reviews=[("V60", 7)])
    assert matches(b, origin="Brazil") and matches(b, origin="colombia")
    assert not matches(b, origin="Peru") and not matches(b, origin="Col")
    assert matches(b, process="washed", method="v60", status="open")
    assert not matches(b, process="natural")
    assert not matches(b, method="Drip")
    assert not matches(b, status="sealed")


def test_origins_split_and_listed_once():
    assert js('blOrigins("Brazil, Colombia and Perú / Kenya")') == ["Brazil", "Colombia", "Perú", "Kenya"]
    assert js("blOrigins(null)") == []
    assert js('blUniq(["Peru", "Kenya", "Perú", "", null])') == ["Kenya", "Perú"]


def test_open_first_then_recently_bought():
    bags = [bag("done", "finished", "2026-03-01"), bag("new-seal", "sealed", "2026-04-01"),
            bag("old-open", bought="2026-01-01"), bag("new-open", bought="2026-02-01")]
    assert names(bags, "open") == ["new-open", "old-open", "new-seal", "done"]
    assert names(bags, "recent") == ["new-seal", "done", "new-open", "old-open"]


def test_missing_purchase_date_sorts_last():
    bags = [bag("undated", bought=None), bag("dated")]
    assert names(bags, "recent") == names(bags, "open") == ["dated", "undated"]


def test_rating_puts_unrated_below_zero():
    bags = [bag("unrated", reviews=[("V60", None)]), bag("zero", reviews=[("V60", 0)]), bag("none"),
            bag("top", reviews=[("Drip", 3), ("V60", 9)])]
    assert names(bags, "rating")[:2] == ["top", "zero"]
    assert js(f"{json.dumps(bags)}.map((b) => blScore(b))") == [-1, 0, -1, 9]


def test_rating_with_a_method_ranks_by_that_method():
    bags = [bag("a", reviews=[("V60", 5), ("Drip", 10)]), bag("b", reviews=[("V60", 8), ("Drip", 2)])]
    assert names(bags, "rating") == ["a", "b"]
    assert names(bags, "rating", "v60") == ["b", "a"]


def test_name_and_roaster_sorts():
    bags = [bag("Zebra", roaster="Alpha"), bag("Éclair", roaster="Cedar"), bag("apple", roaster="Birch")]
    assert names(bags, "name") == ["apple", "Éclair", "Zebra"]
    assert names(bags, "roaster") == ["Zebra", "apple", "Éclair"]


def groups(bags, sort="open", status=""):
    out = js(f"blGroups({json.dumps(bags)}, {json.dumps(sort)}, {json.dumps(status)})")
    return [(g["label"], len(g["bags"])) for g in out]


def test_groups_with_counts_only_for_open_first():
    bags = [bag("a"), bag("b"), bag("c", "finished")]
    assert groups(bags) == [("Open", 2), ("Finished", 1)]  # no empty Sealed group
    assert groups(bags, "recent") == [("", 3)]
    assert groups(bags[:2], "open", "open") == [("", 2)]
    assert groups([]) == groups([], "name") == []
