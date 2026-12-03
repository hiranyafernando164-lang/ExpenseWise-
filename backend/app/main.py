from contextlib import asynccontextmanager
import datetime as dt
from datetime import date, timedelta
from typing import Literal

import csv
import io

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field

from . import demo, insights, ml, service
from .categories import CATEGORIES, EXPENSE_CATEGORIES
from .db import get_conn, init_db

CURRENCIES = ["USD", "EUR", "GBP", "AUD", "CAD", "INR", "LKR", "JPY", "SGD"]


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(title="ExpenseWise API", version="2.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?", allow_methods=["*"], allow_headers=["*"])


class ProfileIn(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    currency: Literal["USD", "EUR", "GBP", "AUD", "CAD", "INR", "LKR", "JPY", "SGD"] = "USD"


class TxIn(BaseModel):
    user_id: int
    description: str = Field(min_length=1, max_length=120)
    amount: float = Field(gt=0, le=10_000_000)
    date: dt.date | None = None
    kind: Literal["expense", "income"] = "expense"
    category: str | None = None


class TxPatch(BaseModel):
    user_id: int
    category: str | None = None
    description: str | None = Field(None, min_length=1, max_length=120)
    amount: float | None = Field(None, gt=0, le=10_000_000)
    date: dt.date | None = None


class GoalIn(BaseModel):
    user_id: int
    name: str = Field(min_length=1, max_length=60)
    target: float = Field(gt=0, le=100_000_000)
    saved: float = Field(0, ge=0, le=100_000_000)
    deadline: dt.date | None = None
    icon: Literal["travel", "home", "car", "laptop", "education", "shield", "gift", "wedding", "health", "savings"] = "savings"


class ContributeIn(BaseModel):
    user_id: int
    amount: float = Field(ge=-100_000_000, le=100_000_000)


class SuggestIn(BaseModel):
    user_id: int
    description: str = Field(min_length=1, max_length=120)
    kind: Literal["expense", "income"] = "expense"


class ImportIn(BaseModel):
    user_id: int
    csv: str = Field(min_length=10, max_length=2_000_000)


class BudgetIn(BaseModel):
    category: str
    limit: float = Field(ge=0, le=10_000_000)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/meta")
def meta():
    return {"categories": CATEGORIES, "expense_categories": EXPENSE_CATEGORIES, "currencies": CURRENCIES}


@app.post("/profiles", status_code=201)
def create_profile(p: ProfileIn, conn=Depends(get_conn)):
    cur = conn.execute("INSERT INTO profiles (name, currency) VALUES (?,?)", (p.name.strip(), p.currency))
    conn.commit()
    return service.get_profile(conn, cur.lastrowid)


@app.get("/profiles/{uid}")
def get_profile(uid: int, conn=Depends(get_conn)):
    return service.get_profile(conn, uid)


@app.post("/demo/{uid}", status_code=201)
def load_demo(uid: int, conn=Depends(get_conn)):
    service.get_profile(conn, uid)
    if conn.execute("SELECT 1 FROM transactions WHERE user_id=?", (uid,)).fetchone():
        raise HTTPException(409, "Demo data can only be loaded into an empty account.")
    rows = demo.generate(date.today())
    for r in rows:
        service.insert_tx(conn, uid, r["date"], r["description"], r["amount"], r["kind"], r["category"])
    for cat, lim in demo.budgets_for(rows, date.today()).items():
        conn.execute("INSERT OR REPLACE INTO budgets (user_id, category, monthly_limit) VALUES (?,?,?)", (uid, cat, lim))
    conn.commit()
    return {"loaded": conn.execute("SELECT COUNT(*) c FROM transactions WHERE user_id=?", (uid,)).fetchone()["c"]}


@app.post("/suggest-category")
def suggest(s: SuggestIn, conn=Depends(get_conn)):
    service.get_profile(conn, s.user_id)
    cat, conf = service.classify(conn, s.user_id, s.description, s.kind)
    return {"category": cat, "confidence": round(conf, 3)}


@app.post("/transactions", status_code=201)
def add_tx(t: TxIn, conn=Depends(get_conn)):
    service.get_profile(conn, t.user_id)
    tid, cat, conf, auto = service.insert_tx(conn, t.user_id, (t.date or date.today()).isoformat(), t.description, t.amount, t.kind, t.category)
    conn.commit()
    return {"id": tid, "category": cat, "confidence": round(conf, 3), "auto": auto}


@app.get("/transactions/{uid}")
def list_tx(uid: int, month: str = "", category: str = "", kind: str = "", q: str = "", limit: int = Query(50, ge=1, le=500), offset: int = Query(0, ge=0), conn=Depends(get_conn)):
    service.get_profile(conn, uid)
    where, args = ["user_id=?"], [uid]
    if month:
        where.append("substr(date,1,7)=?"); args.append(service.month_of(month))
    if category:
        where.append("category=?"); args.append(category)
    if kind in ("expense", "income"):
        where.append("kind=?"); args.append(kind)
    if q.strip():
        where.append("LOWER(description) LIKE ?"); args.append(f"%{q.strip().lower()}%")
    w = " AND ".join(where)
    total = conn.execute(f"SELECT COUNT(*) c FROM transactions WHERE {w}", args).fetchone()["c"]
    rows = conn.execute(f"SELECT * FROM transactions WHERE {w} ORDER BY date DESC, id DESC LIMIT ? OFFSET ?", (*args, limit, offset)).fetchall()
    return {"total": total, "items": [service.tx_row(r) for r in rows]}


@app.patch("/transactions/{tid}")
def edit_tx(tid: int, p: TxPatch, conn=Depends(get_conn)):
    """Change a transaction's category (the model learns from it), description, amount or date."""
    row = conn.execute("SELECT * FROM transactions WHERE id=? AND user_id=?", (tid, p.user_id)).fetchone()
    if not row:
        raise HTTPException(404, "Transaction not found")
    if not any(v is not None for v in (p.category, p.description, p.amount, p.date)):
        raise HTTPException(422, "Nothing to change.")
    if p.category is not None and (p.category not in CATEGORIES or (row["kind"] == "income") != (p.category == "Income")):
        raise HTTPException(422, "Category doesn't match the transaction type.")
    sets, args = [], []
    if p.category is not None:
        sets += ["category=?", "auto=0", "confidence=1"]; args.append(p.category)
    if p.description is not None:
        sets.append("description=?"); args.append(p.description.strip())
    if p.amount is not None:
        sets.append("amount=?"); args.append(round(p.amount, 2))
    if p.date is not None:
        sets.append("date=?"); args.append(p.date.isoformat())
    conn.execute(f"UPDATE transactions SET {', '.join(sets)} WHERE id=?", (*args, tid))
    conn.commit()
    return service.tx_row(conn.execute("SELECT * FROM transactions WHERE id=?", (tid,)).fetchone())


@app.delete("/transactions/{tid}")
def delete_tx(tid: int, user_id: int, conn=Depends(get_conn)):
    cur = conn.execute("DELETE FROM transactions WHERE id=? AND user_id=?", (tid, user_id))
    conn.commit()
    if not cur.rowcount:
        raise HTTPException(404, "Transaction not found")
    return {"ok": True}


@app.post("/import")
def import_file(i: ImportIn, conn=Depends(get_conn)):
    service.get_profile(conn, i.user_id)
    return service.import_csv(conn, i.user_id, i.csv)


def _budget_rows(conn, uid: int, m: str) -> list[dict]:
    spent = service.category_month(conn, uid, m)
    hist = service.category_history(conn, uid, m)
    el = service.elapsed_fraction(m)
    out = []
    for r in conn.execute("SELECT category, monthly_limit FROM budgets WHERE user_id=? ORDER BY category", (uid,)):
        s, lim = spent.get(r["category"], 0.0), r["monthly_limit"]
        p = round(service.projected(r["category"], s, el, hist.get(r["category"])), 2) if el > 0 else 0.0
        status = "over" if s > lim else "risk" if p > lim * 1.02 else "watch" if s >= 0.8 * lim else "ok"
        out.append({"category": r["category"], "limit": lim, "spent": round(s, 2), "pct": round(100 * s / lim), "projected": p, "status": status})
    return sorted(out, key=lambda b: b["pct"], reverse=True)


@app.get("/budgets/{uid}")
def budgets(uid: int, month: str = "", conn=Depends(get_conn)):
    service.get_profile(conn, uid)
    return _budget_rows(conn, uid, service.month_of(month))


@app.put("/budgets/{uid}")
def set_budget(uid: int, b: BudgetIn, conn=Depends(get_conn)):
    service.get_profile(conn, uid)
    if b.category not in EXPENSE_CATEGORIES:
        raise HTTPException(422, "Choose an expense category.")
    if b.limit == 0:
        conn.execute("DELETE FROM budgets WHERE user_id=? AND category=?", (uid, b.category))
    else:
        conn.execute("INSERT INTO budgets (user_id,category,monthly_limit) VALUES (?,?,?) ON CONFLICT(user_id,category) DO UPDATE SET monthly_limit=excluded.monthly_limit", (uid, b.category, b.limit))
    conn.commit()
    return {"ok": True}


@app.get("/summary/{uid}")
def summary(uid: int, month: str = "", conn=Depends(get_conn)):
    service.get_profile(conn, uid)
    m = service.month_of(month)
    inc = service.totals_by_month(conn, uid, "income").get(m, 0.0)
    exp_by = service.totals_by_month(conn, uid, "expense")
    exp = exp_by.get(m, 0.0)
    prev = exp_by.get(service.shift_month(m, -1))
    cats = service.category_month(conn, uid, m)
    el = service.elapsed_fraction(m)
    hist = service.category_history(conn, uid, m)
    proj = round(sum(service.projected(c, s, el, hist.get(c)) for c, s in cats.items()), 2) if el > 0 else 0.0
    days = max(1, round(el * service.month_bounds(m)))
    daily = conn.execute("SELECT date, SUM(amount) s FROM transactions WHERE user_id=? AND kind='expense' AND substr(date,1,7)=? GROUP BY date ORDER BY date", (uid, m)).fetchall()
    merch = conn.execute("SELECT description, SUM(amount) s, COUNT(*) n FROM transactions WHERE user_id=? AND kind='expense' AND substr(date,1,7)=? GROUP BY description ORDER BY s DESC LIMIT 5", (uid, m)).fetchall()
    budget_total = conn.execute("SELECT COALESCE(SUM(monthly_limit),0) s FROM budgets WHERE user_id=?", (uid,)).fetchone()["s"]
    return {
        "month": m, "income": inc, "expenses": exp, "net": round(inc - exp, 2), "savings_rate": round(100 * (inc - exp) / inc) if inc else None,
        "avg_daily": round(exp / days, 2), "projected_expenses": proj, "budget_total": budget_total,
        "vs_previous": round(100 * (exp - prev) / prev) if prev else None,
        "by_category": [{"category": c, "amount": a, "pct": round(100 * a / exp) if exp else 0} for c, a in sorted(cats.items(), key=lambda kv: -kv[1])],
        "daily": [{"date": r["date"], "amount": round(r["s"], 2)} for r in daily],
        "top_merchants": [{"description": r["description"], "amount": round(r["s"], 2), "count": r["n"]} for r in merch],
    }


@app.get("/trend/{uid}")
def trend(uid: int, month: str = "", months: int = Query(6, ge=2, le=12), conn=Depends(get_conn)):
    service.get_profile(conn, uid)
    m = service.month_of(month)
    exp, inc = service.totals_by_month(conn, uid, "expense"), service.totals_by_month(conn, uid, "income")
    return [{"month": k, "expenses": exp.get(k, 0.0), "income": inc.get(k, 0.0)} for k in (service.shift_month(m, -i) for i in range(months - 1, -1, -1))]


@app.get("/forecast/{uid}")
def forecast(uid: int, conn=Depends(get_conn)):
    service.get_profile(conn, uid)
    cur = date.today().strftime("%Y-%m")
    exp = {k: v for k, v in service.totals_by_month(conn, uid, "expense").items() if k < cur}
    window = [service.shift_month(cur, -i) for i in range(6, 0, -1)]
    window = [k for k in window if k >= (min(exp) if exp else cur)]
    total = ml.forecast_series([exp.get(k, 0.0) for k in window])
    rows = conn.execute("SELECT substr(date,1,7) m, category, SUM(amount) s FROM transactions WHERE user_id=? AND kind='expense' AND substr(date,1,7) < ? GROUP BY m, category", (uid, cur)).fetchall()
    per: dict[str, dict] = {}
    for r in rows:
        per.setdefault(r["category"], {})[r["m"]] = r["s"]
    cats = [{"category": c, **ml.forecast_series([v.get(k, 0.0) for k in window])} for c, v in per.items()]
    cats.sort(key=lambda c: -c["value"])
    summ = summary(uid, cur, conn)
    return {"next_month": service.shift_month(cur, 1), "months_used": len(window), "total": total, "by_category": cats[:8],
            "this_month": {"month": cur, "spent": summ["expenses"], "projected": summ["projected_expenses"], "budget": summ["budget_total"]}}


@app.get("/anomalies/{uid}")
def anomalies(uid: int, conn=Depends(get_conn)):
    service.get_profile(conn, uid)
    cutoff = (date.today() - timedelta(days=190)).isoformat()
    rows = [dict(r) for r in conn.execute("SELECT id, date, description, category, amount FROM transactions WHERE user_id=? AND kind='expense' AND date>=?", (uid, cutoff))]
    return ml.find_anomalies(rows)


@app.get("/alerts/{uid}")
def alerts(uid: int, conn=Depends(get_conn)):
    service.get_profile(conn, uid)
    m = date.today().strftime("%Y-%m")
    out = []
    for b in _budget_rows(conn, uid, m):
        if b["status"] == "over":
            out.append({"type": "budget", "level": "bad", "title": f"{b['category']} is over budget", "detail": f"{b['spent']:.0f} spent of a {b['limit']:.0f} limit this month."})
        elif b["status"] == "risk":
            out.append({"type": "budget", "level": "warn", "title": f"{b['category']} is on track to go over", "detail": f"Heading for about {b['projected']:.0f} against a {b['limit']:.0f} limit."})
    recent = (date.today() - timedelta(days=45)).isoformat()
    for a in anomalies(uid, conn):
        if a["date"] >= recent:
            out.append({"type": "anomaly", "level": "warn", "title": f"Unusual {a['category']} spend: {a['description']}", "detail": f"{a['reason']} (typically {a['median']:.0f})."})
    s = summary(uid, m, conn)
    if s["vs_previous"] is not None and s["vs_previous"] >= 15 and s["projected_expenses"] > 0:
        out.append({"type": "trend", "level": "info", "title": "Spending is higher than last month", "detail": f"You have spent {s['vs_previous']}% more than all of last month so far."})
    if s["savings_rate"] is not None and 0 <= s["savings_rate"] < 10:
        out.append({"type": "savings", "level": "info", "title": "Low savings rate", "detail": f"You are saving {s['savings_rate']}% of income this month."})
    order = {"bad": 0, "warn": 1, "info": 2}
    return sorted(out, key=lambda a: order[a["level"]])[:6]


# ---------------- v2: recurring payments, health score, patterns, goals, export ----------------

def _expense_rows(conn, uid: int, days: int) -> list[dict]:
    cutoff = (date.today() - timedelta(days=days)).isoformat()
    return [dict(r) for r in conn.execute("SELECT id, date, description, category, amount FROM transactions WHERE user_id=? AND kind='expense' AND date>=?", (uid, cutoff))]


@app.get("/subscriptions/{uid}")
def subscriptions(uid: int, conn=Depends(get_conn)):
    service.get_profile(conn, uid)
    return insights.detect_subscriptions(_expense_rows(conn, uid, 800))


@app.get("/health-score/{uid}")
def health_score(uid: int, conn=Depends(get_conn)):
    service.get_profile(conn, uid)
    m = date.today().strftime("%Y-%m")
    fixed = {r["m"]: r["s"] for r in conn.execute("SELECT substr(date,1,7) m, SUM(amount) s FROM transactions WHERE user_id=? AND kind='expense' AND category IN ('Rent','Bills & Utilities') GROUP BY m", (uid,))}
    return insights.health_score(service.totals_by_month(conn, uid, "income"), service.totals_by_month(conn, uid, "expense"), fixed, _budget_rows(conn, uid, m), m)


@app.get("/patterns/{uid}")
def patterns(uid: int, conn=Depends(get_conn)):
    service.get_profile(conn, uid)
    return insights.patterns(_expense_rows(conn, uid, 130))


def _avg_monthly_saving(conn, uid: int) -> float:
    cur = date.today().strftime("%Y-%m")
    inc, exp = service.totals_by_month(conn, uid, "income"), service.totals_by_month(conn, uid, "expense")
    months = [m for m in sorted(set(inc) | set(exp)) if m < cur][-3:]
    return sum(inc.get(m, 0) - exp.get(m, 0) for m in months) / len(months) if months else 0.0


def _goal_rows(conn, uid: int) -> dict:
    avg = _avg_monthly_saving(conn, uid)
    goals = [insights.goal_view(dict(r), avg) for r in conn.execute("SELECT * FROM goals WHERE user_id=? ORDER BY (saved >= target), id", (uid,))]
    return {"items": goals, "avg_monthly_saving": round(avg, 2), "total_saved": round(sum(g["saved"] for g in goals), 2),
            "total_target": round(sum(g["target"] for g in goals), 2)}


@app.get("/goals/{uid}")
def list_goals(uid: int, conn=Depends(get_conn)):
    service.get_profile(conn, uid)
    return _goal_rows(conn, uid)


@app.post("/goals", status_code=201)
def add_goal(g: GoalIn, conn=Depends(get_conn)):
    service.get_profile(conn, g.user_id)
    if g.deadline and g.deadline <= date.today():
        raise HTTPException(422, "Choose a deadline in the future.")
    cur = conn.execute("INSERT INTO goals (user_id,name,target,saved,deadline,icon) VALUES (?,?,?,?,?,?)",
                       (g.user_id, g.name.strip(), g.target, min(g.saved, g.target) if g.saved else 0, g.deadline.isoformat() if g.deadline else None, g.icon))
    conn.commit()
    return {"id": cur.lastrowid}


@app.post("/goals/{gid}/contribute")
def contribute(gid: int, c: ContributeIn, conn=Depends(get_conn)):
    row = conn.execute("SELECT * FROM goals WHERE id=? AND user_id=?", (gid, c.user_id)).fetchone()
    if not row:
        raise HTTPException(404, "Goal not found")
    if c.amount == 0:
        raise HTTPException(422, "Enter an amount.")
    saved = round(min(max(row["saved"] + c.amount, 0), row["target"]), 2)
    conn.execute("UPDATE goals SET saved=? WHERE id=?", (saved, gid))
    conn.commit()
    return insights.goal_view(dict(conn.execute("SELECT * FROM goals WHERE id=?", (gid,)).fetchone()), _avg_monthly_saving(conn, c.user_id))


@app.delete("/goals/{gid}")
def delete_goal(gid: int, user_id: int, conn=Depends(get_conn)):
    cur = conn.execute("DELETE FROM goals WHERE id=? AND user_id=?", (gid, user_id))
    conn.commit()
    if not cur.rowcount:
        raise HTTPException(404, "Goal not found")
    return {"ok": True}


@app.get("/export/{uid}")
def export_csv(uid: int, conn=Depends(get_conn)):
    """All transactions as a CSV that the import dialog can read back (expenses are negative)."""
    service.get_profile(conn, uid)
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["date", "description", "amount", "category", "type"])
    for r in conn.execute("SELECT date, description, amount, kind, category FROM transactions WHERE user_id=? ORDER BY date, id", (uid,)):
        w.writerow([r["date"], r["description"], f"{r['amount'] if r['kind'] == 'income' else -r['amount']:.2f}", r["category"], r["kind"]])
    return Response(buf.getvalue(), media_type="text/csv", headers={"Content-Disposition": 'attachment; filename="expensewise-transactions.csv"'})
