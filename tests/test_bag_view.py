"""The bag page: brew order, ratio, method labels, and what the public page leaves out. Run under Node."""
import json

from jsrun import run_js

# The page helpers that sit outside the test blocks, reduced to what the assertions need.
STUBS = """
globalThis.fmtDay = (d) => d || "";
globalThis.money = (p, c) => (p == null ? "" : `${c} ${p}`);
globalThis.grams = (g) => (g ? `${g} g` : "");
globalThis.place = (b) => b.shop || "";
globalThis.icon = () => "";
globalThis.backLink = (href, label) => `<a href="${href}">${label}</a>`;
globalThis.statusPill = (s) => `<span>${s}</span>`;
globalThis.photoPicker = () => `<input type="file">`;
"""
POUR = {"water": "Water (g)", "time": "Brew time"}
SHOT = {"water": "Yield (g)", "time": "Shot time"}


def js(expression):
    return run_js(f"(() => {{{STUBS}return {expression};}})()", "util", "scale", "bag")


def review(method, rating, **more):
    return {"method": method, "rating": rating, "flavor_list": [], **more}


def bag(**more):
    return {
        "id": 3, "status": "open", "opened_on": "2026-01-02", "roast_age_today": 1, "price": 21, "currency": "EUR",
        "notes": "secret barista tip", "online": 0, "city": "Springfield", "map": "roaster", "shop": "Corner Cafe",
        "photos": [{"id": 1, "file": "a.jpg"}, {"id": 2, "file": "b.jpg"}],
        "coffee": {"id": 4, "name": "<Guji>", "roaster_notes": "cocoa"},
        "roaster": {"id": 5, "name": "Low Tide"}, "other_bags": [],
        "reviews": [review("V60", 9, dose_g=20, water_g=320), review("Moka pot", None)], **more,
    }


def page(b, admin):
    opts = {"admin": admin, "methods": ["Drip", "V60"], "used": []}
    return js(f"bdPage({json.dumps(b)}, {{...{json.dumps(opts)}, labelsFor: () => ({json.dumps(POUR)})}})")


def test_brews_highest_first_unrated_last_and_zero_is_rated():
    reviews = [review("Moka", None), review("Drip", 0), review("V60", 8.5), review("Chemex", 8.5), review("Keg", None)]
    assert [r["method"] for r in js(f"bdSort({json.dumps(reviews)})")] == ["V60", "Chemex", "Drip", "Moka", "Keg"]


def test_ratio():
    assert js("[bdRatio(20, 320), bdRatio(15, 230), bdRatio(18, 36), bdRatio(null, 36), bdRatio(18, null), bdRatio(0, 36)]") == [
        "1:16", "1:15.3", "1:2", "", "", ""]


def test_six_columns_with_the_method_labels():
    r = {"dose_g": 18, "water_g": 36, "grind": "4", "temp": "93 °C", "brew_time": "28 s"}
    assert js(f"bdCells({json.dumps(r)}, {json.dumps(SHOT)})") == [
        ["Coffee in", "18 g"], ["Yield", "36 g"], ["Ratio", "1:2"], ["Grind", "4"], ["Temp", "93 °C"], ["Shot time", "28 s"]]
    assert [k for k, _ in js(f"bdCells({{}}, {json.dumps(POUR)})")] == [
        "Coffee in", "Water", "Ratio", "Grind", "Temp", "Brew time"]


def test_other_methods_most_used_first_without_reviewed_ones():
    used = [{"name": "Chemex", "n": 5}, {"name": "drip", "n": 2}]
    got = js(f"bdOtherMethods(['Drip', 'V60', 'Chemex', 'Moka'], {json.dumps(used)}, [{{method: 'v60'}}], 2)")
    assert got == ["Chemex", "Drip"]


def test_unrated_does_not_look_like_zero():
    zero, none = (js(f"reviewCard({json.dumps(review('Drip', v))}, {{bagId: 1, labels: {json.dumps(POUR)}}})") for v in (0, None))
    assert "<b>0</b>" in zero and "Not rated" not in zero and 'class="mk none' not in zero
    assert 'class="mk none rt"' in none and "Not rated" in none


def test_editor_page_has_controls_and_private_fields():
    html = page(bag(), True)
    for text in ('href="#/bag/3/review"', 'href="#/bag/3/review?method=V60"', 'data-status="finish"', "#/bag/3/edit",
                 'data-del="1"', 'data-cover="2"', 'type="file"', "EUR 21", "secret barista tip", "on the map"):
        assert text in html
    assert "&lt;Guji&gt;" in html and "<Guji>" not in html


def test_public_page_has_no_controls_price_or_notes():
    # even if the private fields reached the browser, the public page would not draw them
    html = page(bag(), False)
    for text in ("/review", "/edit", "data-status", "data-del", "data-cover", 'type="file"', "Remove", "Make cover",
                 "EUR", "Paid", "secret barista tip", "on the map"):
        assert text not in html
    assert "V60" in html and "Not rated" in html


def test_one_status_change_per_status():
    for status, act in (("sealed", "open"), ("open", "finish"), ("finished", "unfinish")):
        html = page(bag(status=status, reviews=[]), True)
        assert html.count("data-status=") == 1 and f'data-status="{act}"' in html
