"""The app frame (rail and tab bar destinations) and the shared rating scale, run under Node."""
import json

import pytest
from jsrun import run_js


def lanes(marks, width=226):
    return run_js(f"scaleLanes({json.dumps(marks)}, {width})", "util", "scale")


def mark(method, rating):
    return {"method": method, "rating": rating}


def nav(path, admin=True, editor=False):
    return run_js(f"navModel({json.dumps(path)}, {json.dumps({'admin': admin, 'editor': editor})})", "nav")


def current(model):
    return [x["label"] for x in model["items"] + model["adds"] if x["current"]]


def test_marks_far_apart_share_a_lane():
    assert [m["lane"] for m in lanes([mark("V60", 9), mark("Drip", 3)])] == [0, 0]


def test_overlapping_marks_stack_best_first():
    placed = lanes([mark("Drip", 8), mark("V60", 8.5), mark("Chemex", 8)])
    assert [(m["method"], m["lane"]) for m in placed] == [("V60", 0), ("Drip", 1), ("Chemex", 2)]


def test_unrated_parks_last_and_is_not_zero():
    placed = lanes([mark("Moka", None), mark("Drip", 0), {"method": "V60"}])
    assert [(m["method"], m["rated"]) for m in placed] == [("Drip", True), ("Moka", False), ("V60", False)]
    assert len({m["lane"] for m in placed}) == 3  # zero and both unrated marks would all collide
    assert all(m["flip"] for m in placed)


def test_label_side_at_the_ends():
    placed = lanes([mark("V60", 10), mark("Drip", 0)])
    assert [(m["rating"], m["flip"], m["lane"]) for m in placed] == [(10, False, 0), (0, True, 0)]


@pytest.mark.parametrize("rating,gold", [(9, True), (10, True), (8.5, False), (0, False)])
def test_gold_only_from_nine(rating, gold):
    html = run_js(f"scaleMarks([{json.dumps(mark('V60', rating))}])", "util", "scale")
    assert ('class="mk gold' in html) is gold
    assert f"<b>{rating}</b>" in html
    assert "not rated" not in html


def test_scale_has_text_equivalent_and_escapes():
    html = run_js(f"scale({json.dumps([mark('<b>x', None), mark('V60', 9)])})", "util", "scale")
    assert '<span class="sr">Brews: &lt;b&gt;x not rated, V60 9 out of 10</span>' in html
    assert "<b>x" not in html
    assert 'class="mk none rt"' in html and "<b>–</b>" in html


def test_axis_and_grid():
    out = run_js("[scaleAxis(), scaleGrid()]", "util", "scale")
    assert out[0].count("<u ") == 6 and ">10</u>" in out[0]
    assert out[1].count("<i ") == 6


def test_admin_destinations():
    model = nav("")
    assert [x["label"] for x in model["items"]] == ["Feed", "Coffees", "Roasters", "Map", "Stats", "More"]
    assert [x["href"] for x in model["adds"]] == ["#/brew", "#/add"]


@pytest.mark.parametrize("editor,last", [(False, "Sign in"), (True, "Edit")])
def test_public_destinations(editor, last):
    model = nav("", admin=False, editor=editor)
    assert [x["label"] for x in model["items"]] == ["Feed", "Coffees", "Roasters", "Stats", last]
    assert model["items"][-1]["href"] == "/admin#/"
    assert model["adds"] == []


@pytest.mark.parametrize("path,label", [
    ("", "Feed"), ("coffees", "Coffees"), ("coffee/3", "Coffees"), ("coffee/3/edit", "Coffees"),
    ("bag/3", "Coffees"), ("bag/3/edit", "Coffees"), ("roasters", "Roasters"), ("roaster/2", "Roasters"),
    ("roaster/2/edit", "Roasters"), ("map", "Map"), ("stats", "Stats"), ("more", "More"),
    ("add", "＋ Bag"), ("brew", "＋ Brew"), ("bag/3/review", "＋ Brew"),
])
def test_one_current_destination_on_nested_routes(path, label):
    assert current(nav(path)) == [label]


def test_public_nested_routes():
    assert current(nav("bag/3", admin=False)) == ["Coffees"]
    assert current(nav("roaster/2", admin=False)) == ["Roasters"]
