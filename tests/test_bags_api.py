"""GET /api/bags and /admin/api/bags. Each test has its own empty database."""
import datetime as dt
import json
import os
import sys
import tempfile
from pathlib import Path

import pytest

# Never the real data folder, whichever test file imports the app first.
os.environ["DATA_DIR"] = tempfile.mkdtemp(prefix="coffee-test-")
os.environ.pop("ANTHROPIC_API_KEY", None)

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import app as coffee  # noqa: E402

TODAY = dt.date(2026, 6, 30)
BAG_KEYS = {"id", "status", "purchased_on", "roast_date", "roast_age_today", "opened_on", "finished_on", "shop",
            "city", "country", "online", "trip", "photo", "coffee", "roaster", "reviews"}
COFFEE_KEYS = {"id", "name", "origin", "region", "process", "roast_level", "varietal", "producer", "roaster_notes"}
ROASTER_KEYS = {"id", "name", "city"}
REVIEW_KEYS = {"id", "method", "rating", "brewed_on", "flavors", "notes"}


@pytest.fixture
def c(tmp_path, monkeypatch):
    monkeypatch.setattr(coffee, "DATA_DIR", tmp_path)
    monkeypatch.setattr(coffee, "PHOTO_DIR", tmp_path / "photos")
    monkeypatch.setattr(coffee, "DB_PATH", tmp_path / "roasted.db")
    monkeypatch.setattr(coffee, "PUBLIC_VIEW", True)
    monkeypatch.setattr(coffee, "geocode_place", lambda *a: None)  # no network in tests
    monkeypatch.setattr(coffee, "today", TODAY.isoformat)
    coffee.init_db()
    return coffee.app.test_client()


def add_bag(c, name="Guji", **bag):
    r = c.post("/admin/api/bags", json={"roaster": {"name": "Example Roasters", "city": "Portland"},
                                        "coffee": {"name": name}, "bag": {"purchased_on": "2026-06-01", **bag}})
    assert r.status_code == 201, r.get_json()
    return r.get_json()["id"]


def add_review(c, bag_id, method, **data):
    r = c.put(f"/admin/api/bags/{bag_id}/reviews", json={"method": method, **data})
    assert r.status_code == 201, r.get_json()


def sql(statement, *args):
    con = coffee.connect()
    con.execute(statement, args)
    con.commit()
    con.close()


def keys_in(value):
    if isinstance(value, dict):
        for k, v in value.items():
            yield k
            yield from keys_in(v)
    elif isinstance(value, list):
        for v in value:
            yield from keys_in(v)


def test_public_list_has_no_private_fields(c):
    bid = add_bag(c, price="$4242", currency="XTS", notes="secret-bag-note", lat=12.3456, lng=65.4321,
                  city="Portland")
    add_review(c, bid, "V60", rating=8, notes="public review note")
    sql("UPDATE bags SET added_by='secret-adder@example.com', geo_tried=1")
    sql("UPDATE roasters SET lat=23.4567, lng=76.5432, geo_tried=1, notes='secret-roaster-note'")
    sql("UPDATE reviews SET reviewed_by='secret-reviewer@example.com'")

    body = c.get("/api/bags", headers={"Cf-Ray": "x"}).get_json()
    assert set(body) == {"bags", "total"}
    bag = body["bags"][0]
    assert set(bag) == BAG_KEYS
    assert set(bag["coffee"]) == COFFEE_KEYS
    assert set(bag["roaster"]) == ROASTER_KEYS
    assert set(bag["reviews"][0]) == REVIEW_KEYS
    assert bag["reviews"][0]["notes"] == "public review note"  # a review's notes are public
    assert not {"price", "currency", "lat", "lng", "added_by", "geo_tried", "reviewed_by"} & set(keys_in(body))
    assert [k for k in keys_in(body) if k == "notes"] == ["notes"]  # only that review's
    text = json.dumps(body)
    for secret in ("secret-", "4242", "XTS", "12.3456", "65.4321", "23.4567", "76.5432"):
        assert secret not in text, secret

    # the admin list adds the bag's notes and nothing else
    admin = c.get("/admin/api/bags").get_json()["bags"][0]
    assert admin.pop("notes") == "secret-bag-note"
    assert admin == bag


def test_status_and_roast_age(c):
    roasted = (TODAY - dt.timedelta(days=20)).isoformat()
    sealed = add_bag(c, "Sealed", roast_date=roasted, purchased_on="2026-06-03")
    opened = add_bag(c, "Open", roast_date=roasted, purchased_on="2026-06-02", opened_on="2026-06-05")
    done = add_bag(c, "Done", roast_date=roasted, purchased_on="2026-06-01", opened_on="2026-06-05",
                   finished_on="2026-06-20")
    body = c.get("/api/bags").get_json()
    assert body["total"] == 3
    assert [(b["id"], b["status"], b["roast_age_today"]) for b in body["bags"]] == [
        (sealed, "sealed", 20), (opened, "open", 20), (done, "finished", None)]


def test_newest_purchase_first(c):
    old = add_bag(c, purchased_on="2026-01-01")
    new = add_bag(c, purchased_on="2026-05-01")
    mid = add_bag(c, purchased_on="2026-03-01")
    assert [b["id"] for b in c.get("/api/bags").get_json()["bags"]] == [new, mid, old]


def test_reviews_best_first_and_unrated_null(c):
    bid = add_bag(c)
    add_review(c, bid, "V60", rating=6)
    add_review(c, bid, "Drip")
    add_review(c, bid, "Cold brew", rating=9)
    add_review(c, bid, "French press", rating=0)
    reviews = c.get("/api/bags").get_json()["bags"][0]["reviews"]
    assert [(v["method"], v["rating"]) for v in reviews] == [
        ("Cold brew", 9), ("V60", 6), ("French press", 0), ("Drip", None)]


def test_photo_and_bag_without_photo_or_reviews(c):
    assert c.get("/api/bags").get_json() == {"bags": [], "total": 0}
    bare = add_bag(c, purchased_on="2026-01-01")
    pictured = add_bag(c, purchased_on="2026-02-01")
    sql("INSERT INTO photos(bag_id, file, pos) VALUES (?, 'second.jpg', 1)", pictured)
    sql("INSERT INTO photos(bag_id, file, pos) VALUES (?, 'first.jpg', 0)", pictured)
    first, second = c.get("/api/bags").get_json()["bags"]
    assert first["photo"] == "first.jpg"
    assert second["id"] == bare and second["photo"] is None and second["reviews"] == []


def test_query_count_does_not_grow(c, monkeypatch):
    queries, connect = [], coffee.connect

    def traced():
        con = connect()
        con.set_trace_callback(queries.append)
        return con

    def count():
        with monkeypatch.context() as m:
            m.setattr(coffee, "connect", traced)
            queries.clear()
            assert c.get("/api/bags").status_code == 200
        return len(queries)

    def fill(n):
        for i in range(n):
            bid = add_bag(c, f"Coffee {i}")
            add_review(c, bid, "V60", rating=7)
            sql("INSERT INTO photos(bag_id, file) VALUES (?, 'p.jpg')", bid)

    fill(1)
    one = count()
    fill(8)
    assert count() == one == 3


def test_private_catalog(c, monkeypatch):
    add_bag(c)
    monkeypatch.setattr(coffee, "PUBLIC_VIEW", False)
    assert c.get("/api/bags").status_code == 403
    assert c.get("/admin/api/bags").status_code == 200
    assert c.get("/admin/api/bags", headers={"Cf-Ray": "x"}).status_code == 401
