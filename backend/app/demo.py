"""Deterministic demo data: five months of realistic transactions with a few unusual ones."""
import calendar
import random
from datetime import date

FIXED = {"Rent": ("Monthly rent payment", 950.0, 3), "Bills & Utilities": [("Electricity bill", 74.0, 12), ("Broadband internet", 45.0, 15), ("Mobile plan", 25.0, 16)]}
VARIABLE = {
    "Groceries": (["Tesco supermarket", "Aldi", "Fresh market", "Lidl", "Whole Foods"], 9, 18, 88),
    "Dining": (["Starbucks coffee", "Pret a Manger", "Dominos pizza", "Uber Eats", "Sushi bar", "Nandos", "Cafe brunch"], 9, 7, 42),
    "Transport": (["Uber trip", "Bus fare", "Metro card top up", "Petrol station"], 11, 3, 34),
    "Shopping": (["Amazon order", "Zara", "IKEA", "Uniqlo"], 3, 24, 120),
    "Entertainment": (["Cinema tickets", "Steam games", "Concert tickets"], 2, 12, 38),
    "Health": (["Boots pharmacy", "Dentist visit"], 1, 14, 46),
    "Education": (["Udemy course", "Textbooks"], 1, 12, 48),
}
SUBS = [("Netflix subscription", 12.99, 8), ("Spotify premium", 9.99, 9), ("Gym membership", 32.0, 5)]
BUDGET_CATEGORIES = ["Groceries", "Dining", "Transport", "Shopping", "Entertainment", "Health", "Bills & Utilities", "Rent"]
TIGHT = {"Dining": 0.9}  # one category is deliberately a little tight so the alerts have something to show


def budgets_for(rows: list[dict], today: date) -> dict[str, float]:
    """Budgets set just above what the user typically spends, so the demo looks realistic."""
    cur = today.strftime("%Y-%m")
    months = {r["date"][:7] for r in rows if r["date"][:7] < cur}
    out = {}
    for cat in BUDGET_CATEGORIES:
        total = sum(r["amount"] for r in rows if r["category"] == cat and r["kind"] == "expense" and r["date"][:7] < cur)
        avg = total / max(len(months), 1)
        out[cat] = float(max(10, round(avg * 1.08 * TIGHT.get(cat, 1.0) / 10) * 10))
    return out


def _month_start(today: date, back: int) -> tuple[int, int]:
    m = today.month - 1 - back
    return today.year + m // 12, m % 12 + 1


def generate(today: date, seed: int = 7) -> list[dict]:
    rng = random.Random(seed)
    rows = []
    for back in range(5, -1, -1):
        y, m = _month_start(today, back)
        last = calendar.monthrange(y, m)[1]
        limit = today.day if back == 0 else last

        def add(day, desc, amount, kind, cat):
            if day <= limit:
                rows.append({"date": date(y, m, min(day, last)).isoformat(), "description": desc, "amount": round(amount, 2), "kind": kind, "category": cat})
        add(1, "Monthly salary", 3200.0, "income", "Income")
        if back in (4, 2, 0):
            add(20, "Freelance payment", rng.choice([380.0, 450.0, 520.0]), "income", "Income")
        add(FIXED["Rent"][2], FIXED["Rent"][0], FIXED["Rent"][1], "expense", "Rent")
        for desc, amt, day in FIXED["Bills & Utilities"]:
            add(day, desc, amt + (rng.uniform(-6, 9) if "Electricity" in desc else 0), "expense", "Bills & Utilities")
        for desc, amt, day in SUBS:
            add(day, desc, amt, "expense", "Entertainment" if "Gym" not in desc else "Health")
        for cat, (names, count, lo, hi) in VARIABLE.items():
            for _ in range(max(1, count + rng.randint(-2, 2))):
                add(rng.randint(1, last), rng.choice(names), rng.uniform(lo, hi), "expense", cat)
        if back == 3:
            add(14, "Emirates flight ticket", 286.0, "expense", "Travel"); add(15, "Booking.com hotel", 214.0, "expense", "Travel")
        if back == 1:
            add(17, "Electronics store laptop repair", 389.0, "expense", "Shopping")
        if back == 0:
            add(min(today.day, 9), "Fine dining anniversary dinner", 168.0, "expense", "Dining")
    return rows
