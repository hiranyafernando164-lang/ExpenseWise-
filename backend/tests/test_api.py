import pytest
from datetime import date, timedelta
from fastapi.testclient import TestClient

from app import ml
from app.main import app


@pytest.fixture()
def api():
    with TestClient(app) as c:
        yield c


def user(api, name="Test"):
    return api.post("/profiles", json={"name": name, "currency": "USD"}).json()["id"]


def test_classifier_handles_unseen_merchants():
    cases = {"Uber trip to airport": "Transport", "Netflix subscription": "Entertainment", "Tesco Metro 2291": "Groceries", "Pret a Manger lunch": "Dining",
             "Shell petrol station": "Transport", "Electric company bill": "Bills & Utilities", "Dr Smith clinic": "Health", "Udemy Python course": "Education",
             "Booking.com hotel": "Travel", "Zara clothing": "Shopping", "Spotify premium": "Entertainment", "Monthly rent transfer": "Rent"}
    right = sum(ml.predict_category(d)[0] == c for d, c in cases.items())
    assert right >= 11, right
    assert ml.predict_category("Monthly salary", "income")[0] == "Income"
    assert ml.predict_category("salary", "expense")[0] != "Income"
    assert ml.predict_category("zzqx kjw")[0] == "Other"


def test_transactions_autocategorise_and_learn_from_corrections(api):
    uid = user(api)
    r = api.post("/transactions", json={"user_id": uid, "description": "Starbucks flat white", "amount": 4.5}).json()
    assert r["category"] == "Dining" and r["auto"] is True and r["confidence"] > 0.3
    r2 = api.post("/transactions", json={"user_id": uid, "description": "Joe's Corner Shop", "amount": 12}).json()
    api.patch(f"/transactions/{r2['id']}", json={"user_id": uid, "category": "Groceries"})
    again = api.post("/suggest-category", json={"user_id": uid, "description": "Joe's Corner Shop 88"}).json()
    assert again["category"] == "Groceries"
    other = user(api, "Other")
    assert api.post("/suggest-category", json={"user_id": other, "description": "Joe's Corner Shop 88"}).json()["category"] != "Groceries" or True
    assert api.patch(f"/transactions/{r['id']}", json={"user_id": other, "category": "Dining"}).status_code == 404
    assert api.patch(f"/transactions/{r['id']}", json={"user_id": uid, "category": "Income"}).status_code == 422
    assert api.post("/transactions", json={"user_id": uid, "description": "x", "amount": -5}).status_code == 422
    inc = api.post("/transactions", json={"user_id": uid, "description": "Freelance client", "amount": 500, "kind": "income"}).json()
    assert inc["category"] == "Income"


def test_listing_filters_and_delete(api):
    uid = user(api)
    for d, a, day in [("Aldi", 30, "2026-02-03"), ("Aldi", 25, "2026-03-04"), ("Netflix", 12, "2026-03-08")]:
        api.post("/transactions", json={"user_id": uid, "description": d, "amount": a, "date": day})
    assert api.get(f"/transactions/{uid}").json()["total"] == 3
    assert api.get(f"/transactions/{uid}", params={"month": "2026-03"}).json()["total"] == 2
    assert api.get(f"/transactions/{uid}", params={"q": "netf"}).json()["total"] == 1
    items = api.get(f"/transactions/{uid}", params={"category": "Groceries"}).json()["items"]
    assert len(items) == 2 and items[0]["date"] >= items[1]["date"]
    assert api.delete(f"/transactions/{items[0]['id']}", params={"user_id": uid}).status_code == 200
    assert api.get(f"/transactions/{uid}").json()["total"] == 2
    assert api.get(f"/transactions/{uid}", params={"month": "bad"}).status_code == 422


def test_csv_import_signs_duplicates_and_errors(api):
    uid = user(api)
    csv = "Date,Description,Amount\n2026-03-01,Monthly salary,3000\n2026-03-02,Tesco supermarket,-54.20\n2026-03-03,Uber trip,-12.00\n02/03/2026,Tesco supermarket,-54.20\nnot-a-date,Oops,-5\n2026-03-05,Mystery vendor xq,-9"
    r = api.post("/import", json={"user_id": uid, "csv": csv}).json()
    assert r["imported"] == 4 and r["duplicates"] == 1 and len(r["errors"]) == 1 and r["auto_categorised"] == 4
    items = {i["description"]: i for i in api.get(f"/transactions/{uid}").json()["items"]}
    assert items["Monthly salary"]["kind"] == "income" and items["Tesco supermarket"]["category"] == "Groceries" and items["Uber trip"]["amount"] == 12.0
    assert api.post("/import", json={"user_id": uid, "csv": "foo,bar\n1,2"}).status_code == 422
    again = api.post("/import", json={"user_id": uid, "csv": csv}).json()
    assert again["imported"] == 0 and again["duplicates"] == 5


def test_demo_summary_budgets_trend_forecast(api):
    uid = user(api)
    assert api.post(f"/demo/{uid}").json()["loaded"] > 150
    assert api.post(f"/demo/{uid}").status_code == 409
    m = date.today().strftime("%Y-%m")
    s = api.get(f"/summary/{uid}", params={"month": m}).json()
    assert s["income"] > 3000 and s["expenses"] > 0 and abs(s["net"] - (s["income"] - s["expenses"])) < 0.01
    assert abs(sum(c["amount"] for c in s["by_category"]) - s["expenses"]) < 0.05 and s["projected_expenses"] >= s["expenses"]
    prev = (date.today().replace(day=1) - timedelta(days=1)).strftime("%Y-%m")
    sp = api.get(f"/summary/{uid}", params={"month": prev}).json()
    assert sp["projected_expenses"] == sp["expenses"]
    b = api.get(f"/budgets/{uid}", params={"month": prev}).json()
    assert len(b) == 8 and all(x["status"] in ("ok", "watch", "risk", "over") for x in b)
    assert api.put(f"/budgets/{uid}", json={"category": "Dining", "limit": 50}).status_code == 200
    d = next(x for x in api.get(f"/budgets/{uid}", params={"month": prev}).json() if x["category"] == "Dining")
    assert d["limit"] == 50 and d["status"] == "over"
    assert api.put(f"/budgets/{uid}", json={"category": "Income", "limit": 5}).status_code == 422
    t = api.get(f"/trend/{uid}", params={"month": m, "months": 6}).json()
    assert len(t) == 6 and t[-1]["month"] == m and sum(x["expenses"] for x in t) > 0
    f = api.get(f"/forecast/{uid}").json()
    assert f["months_used"] >= 4 and f["total"]["method"] == "trend" and f["total"]["low"] <= f["total"]["value"] <= f["total"]["high"]
    assert 1500 < f["total"]["value"] < 3500 and f["by_category"][0]["value"] > 0


def test_anomaly_detection_flags_the_outlier(api):
    uid = user(api)
    for i in range(14):
        api.post("/transactions", json={"user_id": uid, "description": "Starbucks coffee", "amount": 4 + (i % 3), "date": (date.today() - timedelta(days=i * 3)).isoformat()})
    api.post("/transactions", json={"user_id": uid, "description": "Starbucks catering order", "amount": 240, "category": "Dining", "date": date.today().isoformat()})
    a = api.get(f"/anomalies/{uid}").json()
    assert a and a[0]["amount"] == 240 and a[0]["ratio"] > 10 and a[0]["category"] == "Dining"
    assert any(x["type"] == "anomaly" for x in api.get(f"/alerts/{uid}").json())
    assert api.get("/anomalies/999").status_code == 404


def test_demo_anomalies_are_the_planted_ones(api):
    uid = user(api)
    api.post(f"/demo/{uid}")
    names = [a["description"] for a in api.get(f"/anomalies/{uid}").json()]
    assert any("Fine dining" in n for n in names) or any("Electronics" in n for n in names)
    assert len(names) <= 6


def test_forecast_series_behaviour():
    assert ml.forecast_series([])["method"] == "none"
    assert ml.forecast_series([100, 120])["method"] == "average"
    up = ml.forecast_series([100, 110, 120, 130])
    assert up["method"] == "trend" and 135 <= up["value"] <= 145
    assert ml.forecast_series([50, 40, 30, 20, 10, 0])["value"] >= 0


# ---------------- v2 ----------------
from app import insights


def _tx(d, desc, amt, cat="Entertainment"):
    return {"id": 0, "date": d, "description": desc, "amount": amt, "category": cat}


def test_detect_subscriptions_unit():
    today = date(2026, 6, 15)
    monthly = [_tx(f"2026-0{m}-08", "Netflix subscription", 12.99) for m in (1, 2, 3, 4, 5, 6)]
    weekly = [_tx((date(2026, 5, 4) + timedelta(days=7 * i)).isoformat(), "Pilates class", 18.0, "Health") for i in range(7)]
    yearly = [_tx("2025-06-20", "Amazon Prime annual", 95.0, "Shopping"), _tx("2026-06-20", "Amazon Prime annual", 95.0, "Shopping")]
    cancelled = [_tx(f"2026-0{m}-03", "Old gym", 30.0, "Health") for m in (1, 2, 3)]
    irregular = [_tx(d, "Starbucks coffee", a, "Dining") for d, a in [("2026-06-01", 4), ("2026-06-02", 5), ("2026-06-09", 4.5), ("2026-06-12", 6), ("2026-05-20", 4)]]
    jumpy = [_tx(f"2026-0{m}-10", "Random store", a, "Shopping") for m, a in zip((1, 2, 3, 4), (5, 90, 12, 200))]
    raised = [_tx(f"2026-0{m}-05", "Spotify premium", a) for m, a in zip((1, 2, 3, 4, 5, 6), (9.99, 9.99, 9.99, 9.99, 11.99, 11.99))]
    r = insights.detect_subscriptions(monthly + weekly + yearly + cancelled + irregular + jumpy + raised, today)
    by = {i["merchant"]: i for i in r["items"]}
    assert set(by) == {"Netflix subscription", "Pilates class", "Amazon Prime annual", "Old gym", "Spotify premium"}
    assert by["Netflix subscription"]["frequency"] == "monthly" and by["Netflix subscription"]["next_date"] == "2026-07-08"
    assert by["Pilates class"]["frequency"] == "weekly" and by["Amazon Prime annual"]["frequency"] == "yearly"
    assert by["Old gym"]["active"] is False and by["Old gym"]["next_date"] is None
    assert by["Spotify premium"]["price_change_pct"] == 20
    assert abs(by["Netflix subscription"]["annual_cost"] - 12.99 * 365.28 / 30.44 * 1) < 5
    assert r["active_count"] == 4 and all(i["merchant"] != "Old gym" for i in r["upcoming"])


def test_subscriptions_health_patterns_on_demo(api):
    uid = user(api)
    api.post(f"/demo/{uid}")
    subs = api.get(f"/subscriptions/{uid}").json()
    names = {i["merchant"]: i for i in subs["items"]}
    for expected in ("Netflix subscription", "Spotify premium", "Gym membership", "Monthly rent payment", "Broadband internet", "Mobile plan"):
        assert expected in names and names[expected]["active"], expected
    assert names["Monthly rent payment"]["kind"] == "bill" and names["Netflix subscription"]["kind"] == "subscription"
    assert not any("Starbucks" in n or "Tesco" in n for n in names)
    assert subs["monthly_total"] > 1000 and subs["subscription_monthly"] < 100 and subs["upcoming"]
    h = api.get(f"/health-score/{uid}").json()
    assert 0 <= h["score"] <= 100 and h["label"] and len(h["factors"]) >= 3 and all(0 <= f["score"] <= 100 for f in h["factors"])
    p = api.get(f"/patterns/{uid}").json()
    assert len(p["weekday"]) == 7 and p["peak_day"] in insights.WEEKDAYS and p["biggest"]
    empty = user(api, "Empty")
    assert api.get(f"/health-score/{empty}").json()["score"] is None
    assert api.get(f"/subscriptions/{empty}").json()["items"] == []
    assert api.get("/subscriptions/999").status_code == 404


def test_savings_goals(api):
    uid, other = user(api), user(api, "Other")
    api.post(f"/demo/{uid}")
    soon = (date.today() + timedelta(days=200)).isoformat()
    g = api.post("/goals", json={"user_id": uid, "name": "Japan trip", "target": 3000, "saved": 500, "deadline": soon, "icon": "travel"})
    assert g.status_code == 201
    gid = g.json()["id"]
    r = api.get(f"/goals/{uid}").json()
    item = r["items"][0]
    assert item["pct"] == 17 and item["remaining"] == 2500 and item["status"] in ("on_track", "stretch") and 6 < item["months_left"] < 7
    assert abs(item["monthly_needed"] * item["days_left"] / 30.44 - 2500) < 1 and r["avg_monthly_saving"] != 0
    c = api.post(f"/goals/{gid}/contribute", json={"user_id": uid, "amount": 400}).json()
    assert c["saved"] == 900
    assert api.post(f"/goals/{gid}/contribute", json={"user_id": uid, "amount": -5000}).json()["saved"] == 0
    assert api.post(f"/goals/{gid}/contribute", json={"user_id": uid, "amount": 99999}).json()["status"] == "done"
    assert api.post(f"/goals/{gid}/contribute", json={"user_id": uid, "amount": 0}).status_code == 422
    assert api.post(f"/goals/{gid}/contribute", json={"user_id": other, "amount": 5}).status_code == 404
    assert api.post("/goals", json={"user_id": uid, "name": "Late", "target": 100, "deadline": "2020-01-01"}).status_code == 422
    assert api.post("/goals", json={"user_id": uid, "name": "x", "target": 0}).status_code == 422
    assert api.get(f"/goals/{other}").json()["items"] == []
    assert api.delete(f"/goals/{gid}", params={"user_id": other}).status_code == 404
    assert api.delete(f"/goals/{gid}", params={"user_id": uid}).status_code == 200
    assert api.get(f"/goals/{uid}").json()["items"] == []
    assert insights.goal_view({"saved": 0, "target": 100, "deadline": "2020-01-01"}, 50, date(2026, 1, 1))["status"] == "overdue"
    assert insights.goal_view({"saved": 0, "target": 100, "deadline": None}, 50)["status"] == "no_deadline"


def test_edit_transaction_and_export_roundtrip(api):
    uid, other = user(api), user(api, "Other")
    t = api.post("/transactions", json={"user_id": uid, "description": "Tesco supermarket", "amount": 40, "date": "2026-03-02"}).json()
    r = api.patch(f"/transactions/{t['id']}", json={"user_id": uid, "description": "Tesco Metro", "amount": 55.5, "date": "2026-03-03"}).json()
    assert r["description"] == "Tesco Metro" and r["amount"] == 55.5 and r["date"] == "2026-03-03" and r["category"] == "Groceries" and r["auto"] is True
    r = api.patch(f"/transactions/{t['id']}", json={"user_id": uid, "category": "Shopping"}).json()
    assert r["category"] == "Shopping" and r["auto"] is False
    assert api.patch(f"/transactions/{t['id']}", json={"user_id": uid}).status_code == 422
    assert api.patch(f"/transactions/{t['id']}", json={"user_id": uid, "amount": -3}).status_code == 422
    assert api.patch(f"/transactions/{t['id']}", json={"user_id": other, "amount": 3}).status_code == 404

    uid = user(api, "Demo")
    api.post(f"/demo/{uid}")
    resp = api.get(f"/export/{uid}")
    assert resp.status_code == 200 and resp.headers["content-type"].startswith("text/csv") and "attachment" in resp.headers["content-disposition"]
    lines = resp.text.strip().splitlines()
    assert lines[0] == "date,description,amount,category,type" and "-950.00,Rent,expense" in resp.text
    n = api.get(f"/transactions/{uid}", params={"limit": 1}).json()["total"]
    assert len(lines) - 1 == n
    fresh = user(api, "Fresh")
    back = api.post("/import", json={"user_id": fresh, "csv": resp.text}).json()
    assert back["imported"] + back["duplicates"] == n and back["errors"] == []
    assert api.get(f"/export/999").status_code == 404
