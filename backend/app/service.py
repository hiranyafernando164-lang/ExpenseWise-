import calendar
import csv
import io
from datetime import date, datetime

from fastapi import HTTPException

from . import ml
from .categories import CATEGORIES, EXPENSE_CATEGORIES

FIXED_COSTS = {"Rent", "Bills & Utilities"}


def get_profile(conn, uid: int) -> dict:
    r = conn.execute("SELECT * FROM profiles WHERE id=?", (uid,)).fetchone()
    if not r:
        raise HTTPException(404, "Profile not found")
    return dict(r)


def month_of(m: str | None) -> str:
    m = m or date.today().strftime("%Y-%m")
    try:
        datetime.strptime(m, "%Y-%m")
    except ValueError:
        raise HTTPException(422, "Month must look like 2026-03")
    return m


def shift_month(m: str, delta: int) -> str:
    y, mo = int(m[:4]), int(m[5:])
    idx = y * 12 + mo - 1 + delta
    return f"{idx // 12}-{idx % 12 + 1:02d}"


def user_examples(conn, uid: int) -> tuple:
    rows = conn.execute("SELECT description, category FROM transactions WHERE user_id=? AND auto=0 ORDER BY id DESC LIMIT 300", (uid,)).fetchall()
    return tuple((r["description"], r["category"]) for r in rows if r["category"] != "Income")


def classify(conn, uid: int, description: str, kind: str) -> tuple[str, float]:
    return ml.predict_category(description, kind, user_examples(conn, uid))


def insert_tx(conn, uid, day, description, amount, kind, category=None):
    auto, conf = 0, 1.0
    if category is None:
        category, conf = classify(conn, uid, description, kind)
        auto = 1
    elif category not in CATEGORIES or (kind == "income") != (category == "Income"):
        raise HTTPException(422, "Category doesn't match the transaction type.")
    cur = conn.execute("INSERT INTO transactions (user_id,date,description,amount,kind,category,auto,confidence) VALUES (?,?,?,?,?,?,?,?)",
                       (uid, day, description.strip(), round(amount, 2), kind, category, auto, round(conf, 3)))
    return cur.lastrowid, category, conf, bool(auto)


def tx_row(r) -> dict:
    d = dict(r)
    d["auto"] = bool(d["auto"])
    return d


def month_bounds(m: str):
    y, mo = int(m[:4]), int(m[5:])
    return calendar.monthrange(y, mo)[1]


def totals_by_month(conn, uid: int, kind: str = "expense") -> dict:
    rows = conn.execute("SELECT substr(date,1,7) m, SUM(amount) s FROM transactions WHERE user_id=? AND kind=? GROUP BY m ORDER BY m", (uid, kind)).fetchall()
    return {r["m"]: round(r["s"], 2) for r in rows}


def category_month(conn, uid: int, m: str) -> dict:
    rows = conn.execute("SELECT category, SUM(amount) s FROM transactions WHERE user_id=? AND kind='expense' AND substr(date,1,7)=? GROUP BY category", (uid, m)).fetchall()
    return {r["category"]: round(r["s"], 2) for r in rows}


def category_history(conn, uid: int, current: str, months: int = 5) -> dict:
    """Average monthly spend per category over the complete months before `current`."""
    prev = [shift_month(current, -i) for i in range(1, months + 1)]
    rows = conn.execute(f"SELECT substr(date,1,7) m, category, SUM(amount) s FROM transactions WHERE user_id=? AND kind='expense' AND substr(date,1,7) IN ({','.join('?' * len(prev))}) GROUP BY m, category",
                        (uid, *prev)).fetchall()
    acc: dict[str, list[float]] = {}
    for r in rows:
        acc.setdefault(r["category"], []).append(r["s"])
    n_months = len({r["m"] for r in rows})
    return {c: sum(v) / max(n_months, 1) for c, v in acc.items()} if n_months else {}


def projected(category: str, spent: float, elapsed: float, avg_prev: float | None) -> float:
    """Where this month's spend in a category is heading.

    Fixed costs (rent, bills) are expected to land at their usual amount. Variable categories blend the current run rate
    with the usual monthly spend, trusting the run rate more as the month goes on.
    """
    if elapsed >= 1:
        return spent
    if category in FIXED_COSTS:
        return max(spent, avg_prev or spent)
    run = spent / elapsed if elapsed >= 0.15 else spent
    if avg_prev is None:
        return max(spent, run)
    w = min(1.0, elapsed / 0.5)
    return max(spent, w * run + (1 - w) * avg_prev)


def elapsed_fraction(m: str, today: date | None = None) -> float:
    today = today or date.today()
    cur = today.strftime("%Y-%m")
    if m < cur:
        return 1.0
    if m > cur:
        return 0.0
    return today.day / month_bounds(m)


def parse_date(s: str) -> str:
    s = s.strip()
    for fmt in ("%Y-%m-%d", "%d/%m/%Y"):
        try:
            return datetime.strptime(s, fmt).date().isoformat()
        except ValueError:
            pass
    raise ValueError(f"unrecognised date '{s}'")


def import_csv(conn, uid: int, text: str) -> dict:
    reader = csv.DictReader(io.StringIO(text.strip()))
    if not reader.fieldnames:
        raise HTTPException(422, "The file is empty.")
    cols = {(c or "").strip().lower(): c for c in reader.fieldnames}
    pick = lambda *names: next((cols[n] for n in names if n in cols), None)
    c_date, c_desc, c_amt = pick("date"), pick("description", "merchant", "details", "name"), pick("amount", "value")
    c_cat, c_type = pick("category"), pick("type", "kind")
    if not (c_date and c_desc and c_amt):
        raise HTTPException(422, "The file needs date, description and amount columns.")
    rows = list(reader)
    has_negative = any(str(r.get(c_amt, "")).strip().startswith("-") for r in rows)
    res = {"imported": 0, "duplicates": 0, "auto_categorised": 0, "errors": []}
    for i, r in enumerate(rows, start=2):
        try:
            day = parse_date(r[c_date])
            desc = (r[c_desc] or "").strip()
            raw = float(str(r[c_amt]).replace(",", "").replace("$", "").strip())
            if not desc or raw == 0:
                raise ValueError("missing description or zero amount")
            t = (r.get(c_type) or "").strip().lower() if c_type else ""
            kind = "income" if t in ("income", "credit") else "expense" if t in ("expense", "debit") else ("income" if raw > 0 and has_negative else "expense")
            amount = abs(raw)
            if conn.execute("SELECT 1 FROM transactions WHERE user_id=? AND date=? AND description=? AND amount=?", (uid, day, desc, round(amount, 2))).fetchone():
                res["duplicates"] += 1
                continue
            cat = (r.get(c_cat) or "").strip() if c_cat else ""
            cat = next((c for c in CATEGORIES if c.lower() == cat.lower()), None) if cat else None
            if cat and (kind == "income") != (cat == "Income"):
                cat = None
            _, _, _, auto = insert_tx(conn, uid, day, desc, amount, kind, cat)
            res["imported"] += 1
            res["auto_categorised"] += int(auto)
        except (ValueError, KeyError) as e:
            if len(res["errors"]) < 10:
                res["errors"].append(f"Row {i}: {e}")
    conn.commit()
    return res
