"""Higher level analytics: recurring payments, financial health score, spending patterns and savings goals.

Everything here is pure (data in, dict out) so it is easy to test; main.py loads the rows from SQLite.
"""
import calendar
import re
import statistics
from datetime import date, datetime, timedelta

from .ml import clean

# label, typical days between charges, allowed drift in days
FREQUENCIES = [("weekly", 7, 2), ("every 2 weeks", 14, 2), ("monthly", 30.4, 5), ("quarterly", 91, 9), ("yearly", 365, 14)]
BILL_CATEGORIES = {"Rent", "Bills & Utilities"}
GOAL_ICONS = ["travel", "home", "car", "laptop", "education", "shield", "gift", "wedding", "health", "savings"]


def _key(description: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z ]", " ", clean(description))).strip()


def _frequency(median_days: float):
    for label, days, tol in FREQUENCIES:
        if abs(median_days - days) <= tol:
            return label, days, tol
    return None, None, None


def _add_months(d: date, n: int) -> date:
    m = d.month - 1 + n
    y, m = d.year + m // 12, m % 12 + 1
    return date(y, m, min(d.day, calendar.monthrange(y, m)[1]))


def _d(s: str) -> date:
    return datetime.strptime(s, "%Y-%m-%d").date()


def detect_subscriptions(expenses: list[dict], today: date | None = None) -> dict:
    """Find payments that repeat on a regular schedule with a steady amount.

    A merchant counts as recurring when it has 3+ charges (2 for yearly), the gaps between charges cluster around
    weekly / monthly / quarterly / yearly, and the amounts are stable (coefficient of variation below 25%).
    """
    today = today or date.today()
    groups: dict[str, list[dict]] = {}
    for e in expenses:
        k = _key(e["description"])
        if k:
            groups.setdefault(k, []).append(e)

    items = []
    for rows in groups.values():
        rows = sorted(rows, key=lambda r: r["date"])
        seen, uniq = set(), []
        for r in rows:  # one charge per day
            if r["date"] not in seen:
                seen.add(r["date"])
                uniq.append(r)
        if len(uniq) < 2:
            continue
        days = [_d(r["date"]) for r in uniq]
        gaps = [(b - a).days for a, b in zip(days, days[1:])]
        median = statistics.median(gaps)
        label, typical, tol = _frequency(median)
        if label is None or (len(uniq) < 3 and label != "yearly"):
            continue
        near = sum(abs(g - median) <= max(tol, 0.15 * median) for g in gaps) / len(gaps)
        amounts = [r["amount"] for r in uniq]
        mean = statistics.mean(amounts)
        cv = statistics.pstdev(amounts) / mean if mean else 1
        if near < 0.7 or cv > 0.25:
            continue

        last = uniq[-1]
        interval = round(median)
        active = (today - days[-1]).days <= interval * 1.5 + 3
        months = {"monthly": 1, "quarterly": 3, "yearly": 12}.get(label)
        step = (lambda d: _add_months(d, months)) if months else (lambda d: d + timedelta(days=interval))
        nxt = step(days[-1])
        while active and nxt < today:
            nxt = step(nxt)
        earlier = statistics.median(amounts[:-1]) if len(amounts) > 2 else amounts[0]
        change = round(100 * (last["amount"] - earlier) / earlier) if earlier else 0
        monthly = last["amount"] * 30.44 / interval
        items.append({
            "merchant": last["description"], "category": last["category"], "amount": round(last["amount"], 2), "frequency": label,
            "interval_days": interval, "count": len(uniq), "first_date": uniq[0]["date"], "last_date": last["date"],
            "next_date": nxt.isoformat() if active else None, "active": active, "kind": "bill" if last["category"] in BILL_CATEGORIES else "subscription",
            "monthly_cost": round(monthly, 2), "annual_cost": round(monthly * 12, 2), "variable": cv > 0.06,
            "price_change_pct": change if abs(change) >= 5 else 0,
        })
    items.sort(key=lambda i: (not i["active"], -i["monthly_cost"]))
    active = [i for i in items if i["active"]]
    horizon = (today + timedelta(days=30)).isoformat()
    upcoming = sorted((i for i in active if i["next_date"] and i["next_date"] <= horizon), key=lambda i: i["next_date"])
    subs = [i for i in active if i["kind"] == "subscription"]
    return {
        "items": items, "upcoming": upcoming[:8],
        "monthly_total": round(sum(i["monthly_cost"] for i in active), 2),
        "subscription_monthly": round(sum(i["monthly_cost"] for i in subs), 2),
        "subscription_annual": round(sum(i["annual_cost"] for i in subs), 2),
        "bill_monthly": round(sum(i["monthly_cost"] for i in active if i["kind"] == "bill"), 2),
        "active_count": len(active),
    }


def _clamp(v: float, lo: float = 0.0, hi: float = 100.0) -> float:
    return max(lo, min(hi, v))


def health_score(income: dict, expenses: dict, fixed: dict, budgets: list[dict], this_month: str) -> dict:
    """0 to 100 score from savings rate, budget discipline, spending stability and fixed cost burden."""
    done = [m for m in sorted(expenses) if m < this_month][-3:] or [m for m in sorted(expenses) if m <= this_month][-1:]
    factors = []

    inc = sum(income.get(m, 0) for m in done)
    exp = sum(expenses.get(m, 0) for m in done)
    if inc > 0:
        rate = 100 * (inc - exp) / inc
        factors.append({"key": "savings", "label": "Savings rate", "weight": 35, "score": round(_clamp(rate / 20 * 100)),
                        "detail": f"You keep {rate:.0f}% of your income. 20% or more is a strong habit.",
                        "tip": "Move a fixed amount to savings on payday." if rate < 20 else "Keep it up. Consider a savings goal for the surplus."})

    if budgets:
        pts = {"ok": 1.0, "watch": 0.85, "risk": 0.5, "over": 0.0}
        score = 100 * sum(pts.get(b["status"], 0.5) for b in budgets) / len(budgets)
        over = sum(b["status"] == "over" for b in budgets)
        factors.append({"key": "budgets", "label": "Budget discipline", "weight": 30, "score": round(score),
                        "detail": f"{over} of {len(budgets)} budgets are over this month." if over else f"All {len(budgets)} budgets are within limits.",
                        "tip": "Review the over-budget categories or raise the limit if it is unrealistic." if over else "Your limits look well matched to your habits."})

    series = [expenses[m] for m in sorted(expenses) if m < this_month][-6:]
    if len(series) >= 3 and statistics.mean(series) > 0:
        cv = statistics.pstdev(series) / statistics.mean(series)
        factors.append({"key": "stability", "label": "Spending stability", "weight": 15, "score": round(_clamp(100 - cv * 250)),
                        "detail": f"Monthly spending varies by about {cv * 100:.0f}%.",
                        "tip": "Look for one-off large purchases that push a month up." if cv > 0.2 else "Predictable spending makes budgeting easier."})

    fx = sum(fixed.get(m, 0) for m in done)
    if inc > 0 and fx > 0:
        ratio = fx / inc
        factors.append({"key": "fixed", "label": "Fixed costs", "weight": 20, "score": round(_clamp((0.8 - ratio) / 0.3 * 100)),
                        "detail": f"Rent and bills take {ratio * 100:.0f}% of your income.",
                        "tip": "Under 50% leaves comfortable room for saving." if ratio > 0.5 else "Fixed costs are comfortably low."})

    if not factors:
        return {"score": None, "label": "Not enough data", "factors": []}
    total_w = sum(f["weight"] for f in factors)
    score = round(sum(f["score"] * f["weight"] for f in factors) / total_w)
    label = "Excellent" if score >= 80 else "Good" if score >= 65 else "Fair" if score >= 50 else "Needs attention"
    return {"score": score, "label": label, "factors": factors}


WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


def patterns(expenses: list[dict], today: date | None = None, window_days: int = 90) -> dict:
    """Weekday spending, category movers versus last month and the biggest purchase this month."""
    today = today or date.today()
    start = today - timedelta(days=window_days - 1)
    totals = [0.0] * 7
    counts = [0] * 7
    for i in range(window_days):  # how many of each weekday fall in the window
        counts[(start + timedelta(days=i)).weekday()] += 1
    cur = today.strftime("%Y-%m")
    prev = (today.replace(day=1) - timedelta(days=1)).strftime("%Y-%m")
    this_cat: dict[str, float] = {}
    prev_cat: dict[str, float] = {}
    biggest = None
    for e in expenses:
        day = _d(e["date"])
        if start <= day <= today:
            totals[day.weekday()] += e["amount"]
        m = e["date"][:7]
        if m == cur:
            this_cat[e["category"]] = this_cat.get(e["category"], 0) + e["amount"]
            if biggest is None or e["amount"] > biggest["amount"]:
                biggest = {"description": e["description"], "amount": round(e["amount"], 2), "date": e["date"], "category": e["category"]}
        elif m == prev:
            prev_cat[e["category"]] = prev_cat.get(e["category"], 0) + e["amount"]
    weekday = [{"day": WEEKDAYS[i], "average": round(totals[i] / counts[i], 2) if counts[i] else 0.0} for i in range(7)]
    peak = max(weekday, key=lambda w: w["average"]) if any(w["average"] for w in weekday) else None
    # Compare like with like: this month so far against the same share of last month.
    movers = []
    share = today.day / calendar.monthrange(today.year, today.month)[1]
    for c in set(this_cat) | set(prev_cat):
        before = prev_cat.get(c, 0) * share
        now = this_cat.get(c, 0)
        if before >= 20 or now >= 20:
            movers.append({"category": c, "change": round(now - before, 2), "now": round(now, 2), "expected": round(before, 2)})
    movers.sort(key=lambda m: -abs(m["change"]))
    return {"weekday": weekday, "peak_day": peak["day"] if peak else None, "movers": movers[:4], "biggest": biggest}


def goal_view(g: dict, avg_monthly_saving: float, today: date | None = None) -> dict:
    """Progress, deadline maths and a plain-language status for a savings goal."""
    today = today or date.today()
    saved, target = g["saved"], g["target"]
    remaining = max(0.0, target - saved)
    out = {**g, "remaining": round(remaining, 2), "pct": min(100, round(100 * saved / target)) if target else 0,
           "monthly_needed": None, "months_left": None, "days_left": None}
    if remaining == 0:
        out["status"] = "done"
        return out
    if not g.get("deadline"):
        out["status"] = "no_deadline"
        return out
    days_left = (_d(g["deadline"]) - today).days
    out["days_left"] = days_left
    if days_left <= 0:
        out["status"] = "overdue"
        return out
    months = max(days_left / 30.44, 0.25)
    need = remaining / months
    out["months_left"] = round(months, 1)
    out["monthly_needed"] = round(need, 2)
    out["status"] = "on_track" if avg_monthly_saving > 0 and need <= avg_monthly_saving else "stretch"
    return out
