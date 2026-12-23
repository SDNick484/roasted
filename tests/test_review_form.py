"""The review form's rules (what is sent, prefill, drafts, renames, and In Store), run under Node."""
import json

import pytest
from jsrun import run_js

V60 = {"id": 4, "method": "V60", "rating": 9, "brewed_on": "2026-01-02", "notes": "sweet", "flavors": "jasmine",
       "dose_g": 20, "water_g": 320, "temp": "96 °C", "brew_time": "3:10", "grind": "22", "grinder": "Encore",
       "brewer": None, "recipe": None}
LAST = {"source": "last", "dose_g": 25, "water_g": 400, "grind": "24", "grinder": "Encore", "temp": "94 °C"}
TODAY = "2026-02-03"


def js(expression):
    return run_js(expression, "util", "review")


def j(value):
    return json.dumps(value)


def base(existing=None, prefill=None):
    return js(f"reviewBase({j(existing)}, {j(prefill)}, {j(TODAY)})")


def merged(start, edits):
    return js(f"mergeEdits({j(start)}, {j(edits)})")


def open_draft(kept, **ask):
    """openDraft() on a Map of drafts, with the keys still kept afterwards."""
    args = {"key": "1/v60", "bagId": 1, "isNew": False, **ask}
    return js(f"(() => {{ const m = new Map({j(list(kept.items()))}); return {{ ...openDraft(m, {j(args)}), left: [...m.keys()] }}; }})()")


# ---- what is sent

@pytest.mark.parametrize("rating", [0, None, 7.5])
def test_zero_and_not_rated_are_sent_as_they_are(rating):
    body = js(f"reviewPayload(mergeEdits({j(base())}, {j({'rating': rating})}), 'V60', null)")
    assert body["rating"] == rating and (body["rating"] is None) == (rating is None)
    assert "old_method" not in body


def test_a_new_review_is_not_rated_and_a_saved_zero_stays_zero():
    assert base()["rating"] is None
    assert base({**V60, "rating": 0})["rating"] == 0
    assert base({**V60, "rating": None})["rating"] is None


def test_clearing_a_rating_is_an_edit():
    start = base(V60)
    assert js(f"hasEdits({j(start)}, {j({'rating': None})}, null)") is True
    assert merged(start, {"rating": None})["rating"] is None


def test_half_point_steps():
    assert js("[stepRating(null, 0.5), stepRating(null, -0.5), stepRating(0, -0.5), stepRating(0, 0.5), stepRating(10, 0.5)]") == [7, 7, 0, 0.5, 10]


def test_renaming_a_review_sends_both_names():
    body = js(f"reviewPayload({j(base(V60))}, 'Chemex', {j(V60)})")
    assert (body["method"], body["old_method"], body["rating"], body["dose_g"]) == ("Chemex", "V60", 9, "20")
    assert js(f"hasEdits({j(base(V60))}, {{}}, 'Chemex')") is True


# ---- prefill

def test_prefill_fills_only_what_the_user_left_alone():
    edits = {"dose_g": "19", "temp": ""}  # typed, and emptied on purpose, before the last recipe arrived
    got = merged(base(None, LAST), edits)
    assert (got["dose_g"], got["temp"]) == ("19", "")
    assert (got["water_g"], got["grind"], got["brewed_on"], got["notes"]) == ("400", "24", TODAY, "")


def test_prefill_is_not_an_unsaved_edit():
    start = base(None, LAST)
    assert js(f"hasEdits({j(start)}, {{}}, null)") is False
    assert js(f"hasEdits({j(start)}, {j({'dose_g': '25'})}, null)") is False  # typed, but nothing differs
    assert js(f"hasEdits({j(start)}, {j({'temp': ''})}, null)") is True


def test_a_saved_review_ignores_the_last_recipe():
    got = base(V60, LAST)
    assert (got["dose_g"], got["brewer"], got["brewed_on"]) == ("20", "", "2026-01-02")


def test_prefill_notes_say_where_it_came_from():
    notes = [js(f"prefillNote({j({'source': s})}, 'V60')") for s in ("last", "preset", "default")]
    assert "last time you brewed V60" in notes[0] and "V60 preset" in notes[1] and "No earlier V60" in notes[2]
    assert js(f"recipeBrief({j(LAST)})") == "25 g to 400 g, grind 24"
    assert js(f"recipeBrief({j({**LAST, 'source': 'preset'})})") == ""


# ---- In Store

@pytest.mark.parametrize("name", ["In Store", " in store "])
def test_in_store_clears_the_grind_setting(name):
    assert merged(base(V60), {"grinder": name})["grind"] == ""
    assert merged(base(None, LAST), {"grinder": name})["grind"] == ""  # also when the prefill arrives later


def test_in_store_leaves_a_deliberate_or_saved_grind():
    assert merged(base(V60), {"grinder": "In Store", "grind": "7"})["grind"] == "7"
    assert merged(base({**V60, "grinder": "In Store"}), {})["grind"] == "22"
    assert merged(base(V60), {"grinder": "Other"})["grind"] == "22"


# ---- drafts, and switching method or bag

DRAFT = {"key": "1/v60", "bagId": 1, "method": "V60", "edits": {"notes": "mine"}, "rename": None}
CHEMEX = {"key": "1/chemex", "bagId": 1, "method": "Chemex", "edits": {"notes": "new one"}, "rename": None}


def test_a_draft_is_offered_and_kept_until_answered():
    assert open_draft({"1/v60": DRAFT}) == {"offer": DRAFT, "left": ["1/v60"]}


def test_a_draft_the_user_asked_for_is_restored_once():
    assert open_draft({"1/v60": DRAFT}, resume="1/v60") == {"draft": DRAFT, "left": []}
    assert open_draft({}, resume="1/v60") == {"left": []}  # discarded in the meantime


def trail(is_new, key="1/chemex", bag=1):
    return {"key": key, "bagId": bag, "method": "Chemex", "isNew": is_new}


def test_edits_follow_a_new_review_to_another_new_method():
    got = open_draft({"1/chemex": CHEMEX}, key="1/drip", isNew=True, trail=trail(True))
    assert got == {"draft": CHEMEX, "left": []}


@pytest.mark.parametrize("ask", [
    {"key": "1/v60", "isNew": False, "trail": trail(True)},             # to a reviewed method
    {"key": "1/drip", "isNew": True, "trail": trail(False)},            # from a saved review
    {"key": "2/chemex", "bagId": 2, "isNew": True, "trail": trail(True)},  # to another bag
])
def test_edits_stay_behind_as_a_draft_otherwise(ask):
    assert open_draft({"1/chemex": CHEMEX}, **ask) == {"left": ["1/chemex"]}


def test_two_drafts_are_never_merged():
    drip = {**CHEMEX, "key": "1/drip"}
    got = open_draft({"1/chemex": CHEMEX, "1/drip": drip}, key="1/drip", isNew=True, trail=trail(True))
    assert got == {"offer": drip, "left": ["1/chemex", "1/drip"]}


def test_draft_keys_ignore_case_and_spaces():
    assert js("draftKey(1, ' V60 ') === draftKey(1, 'v60') && draftKey(1, 'V60') !== draftKey(2, 'V60')") is True


# ---- picker and small helpers

def test_picker_lists_most_used_first_then_reviews_by_rating():
    facets = {"methods": ["Drip", "V60", "Chemex", "Moka"], "used_methods": [{"name": "Chemex", "n": 5}, {"name": "v60", "n": 9}, {"name": "Moka", "n": 1}]}
    reviews = [{"method": "Espresso", "rating": None}, {"method": "Syphon", "rating": 0}, {"method": "v60", "rating": 8}]
    got = js(f"methodChoices({j(facets)}, {j(reviews)}, ['Origami', 'chemex'])")
    assert got["fresh"] == ["Chemex", "Moka", "Drip", "Origami"]
    assert [r["method"] for r in got["done"]] == ["v60", "Syphon", "Espresso"]


def test_hashes_keep_the_brew_route_and_escape_names():
    assert js("[reviewHash(3, 'A & B', false), reviewHash(3, 'V60', true), reviewHash(3, '', true), reviewHash(3, '', false)]") == [
        "#/bag/3/review?method=A%20%26%20B", "#/brew?bag=3&method=V60", "#/brew?bag=3", "#/bag/3/review"]


def test_weights_and_ratio():
    assert js("[ratioText('20', '320'), ratioText('18,5', '37'), ratioText('', '320'), ratioText('0', '320')]") == ["1:16.0", "1:2.0", "", ""]
    faults = js("['', '18,5', '0', '20g', '-1', '6000'].map((v) => gramsFault(v, 'Coffee in', '18') !== '')")
    assert faults == [False, False, False, True, True, True]


def test_quick_picks_toggle_without_touching_other_notes():
    assert js("toggleFlavor('Plum, cocoa', 'jasmine')") == "Plum, cocoa, jasmine"
    assert js("toggleFlavor('Plum, Cocoa', 'cocoa')") == "Plum"


def test_labels_follow_the_method():
    kinds = js("['Espresso', 'Cold brew', 'V60'].map((m) => methodKind(m).l)")
    assert [(k["water"], k["time"]) for k in kinds] == [("Yield (g)", "Shot time"), ("Water (g)", "Steep time"), ("Water (g)", "Brew time")]
