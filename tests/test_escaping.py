"""Typed-in text is escaped before it is drawn, and only http and https links are followed. Run under Node."""
import json

import pytest

from jsrun import run_js

HOSTILE = "<img src=x onerror=alert(1)>"
# The page helpers that sit outside the test blocks. fmtDay hands back a date it cannot read as it is, like the real one.
STUBS = """
globalThis.fmtDay = (d) => d || "";
globalThis.img = () => "";
globalThis.BEAN = "";
globalThis.rate = () => "";
globalThis.ageText = () => "";
"""


def js(expression):
    return run_js(f"(() => {{{STUBS}return {expression};}})()", "util", "feed")


def brew(**more):
    return {"bag_id": 3, "coffee_name": "Guji", "roaster_name": "Low Tide", "method": "V60", "rating": 8,
            "brewed_on": "2026-01-02", "flavor_list": [], **more}


def shelf_bag(**more):
    return {"id": 3, "coffee_name": "Guji", "roaster_name": "Low Tide", "status": "open", "roast_date": "2026-01-02",
            "methods_done": [], **more}


def test_esc_covers_text_and_quoted_attributes():
    assert run_js("""esc(`Tom & "Sam's" <b>`)""", "util") == "Tom &amp; &quot;Sam&#39;s&quot; &lt;b&gt;"
    assert run_js("[esc(null), esc(undefined), esc(0), esc(7.5)]", "util") == ["", "", "0", "7.5"]


@pytest.mark.parametrize("url", ["https://example.com", "http://example.com/a?b=1&c=2", "HTTPS://Example.com"])
def test_web_links_keep_http_and_https(url):
    assert run_js(f"webHref({json.dumps(url)})", "util") == url


@pytest.mark.parametrize("url", ["javascript:alert(1)", "JavaScript:alert(1)", " javascript:alert(1)", "java\tscript:alert(1)",
                                 "data:text/html,<script>alert(1)</script>", "vbscript:x", "//example.com", "example.com",
                                 "", None])
def test_web_links_drop_every_other_scheme(url):
    assert run_js(f"webHref({json.dumps(url)})", "util") == ""


@pytest.mark.parametrize("field", ["coffee_name", "roaster_name", "method", "origin", "process", "grind", "notes", "brewed_on"])
def test_feed_row_escapes_every_text_field(field):
    html = js(f"checkIn({json.dumps(brew(**{field: HOSTILE}))})")
    assert "<img" not in html and "&lt;img src=x onerror=alert(1)&gt;" in html


def test_feed_row_escapes_tasting_notes():
    html = js(f"checkIn({json.dumps(brew(flavor_list=[HOSTILE]))})")
    assert "<img" not in html and "&lt;img" in html


@pytest.mark.parametrize("field", ["coffee_name", "roaster_name", "roast_date"])
def test_shelf_card_escapes_every_text_field(field):
    html = js(f"shelfCard({json.dumps(shelf_bag(**{field: HOSTILE}))})")
    assert "<img" not in html and "&lt;img src=x onerror=alert(1)&gt;" in html


def test_shelf_card_escapes_reviewed_methods():
    html = js(f"shelfCard({json.dumps(shelf_bag(methods_done=[HOSTILE]))})")
    assert "<img" not in html and "&lt;img" in html


def test_ordinary_text_is_escaped_once():
    html = js(f"""checkIn({json.dumps(brew(coffee_name='Tom & "Sam\'s" <b>', notes="R&D"))})""")
    assert "Tom &amp; &quot;Sam&#39;s&quot; &lt;b&gt;" in html and "R&amp;D" in html
    assert "&amp;amp;" not in html and "&amp;lt;" not in html and "&amp;quot;" not in html
