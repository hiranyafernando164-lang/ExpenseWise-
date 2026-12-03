"""Machine learning: category classifier, anomaly detection and spending forecast."""
import re
from functools import lru_cache

import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LinearRegression, LogisticRegression
from sklearn.pipeline import make_pipeline

from .categories import training_data

MIN_CONFIDENCE = 0.40
_BASE = training_data()


def clean(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[#*]?\d{2,}", " ", text.lower())).strip()


@lru_cache(maxsize=64)
def _fit(user_examples: tuple):
    texts = [clean(t) for t, _ in _BASE] + [clean(t) for t, _ in user_examples]
    labels = [c for _, c in _BASE] + [c for _, c in user_examples]
    weights = [1.0] * len(_BASE) + [4.0] * len(user_examples)
    model = make_pipeline(TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 4), sublinear_tf=True), LogisticRegression(C=20, max_iter=600))
    model.fit(texts, labels, logisticregression__sample_weight=weights)
    return model


def predict_category(description: str, kind: str = "expense", user_examples: tuple = ()) -> tuple[str, float]:
    """Return (category, confidence). Expenses can never be 'Income' and vice versa."""
    model = _fit(tuple(user_examples))
    proba = model.predict_proba([clean(description)])[0]
    classes = list(model.classes_)
    for i, c in enumerate(classes):
        if (kind == "income") != (c == "Income"):
            proba[i] = 0.0
    total = proba.sum()
    if total <= 0:
        return ("Income" if kind == "income" else "Other"), 0.0
    proba = proba / total
    best = int(proba.argmax())
    if kind == "income":
        return "Income", float(proba[best])
    return (str(classes[best]), float(proba[best])) if proba[best] >= MIN_CONFIDENCE else ("Other", float(proba[best]))


def find_anomalies(expenses: list[dict], min_ratio: float = 2.0) -> list[dict]:
    """Flag unusually large expenses compared with the user's typical spend in the same category.

    An Isolation Forest looks at (log amount, ratio to the category median) over all expenses; a flag needs both the
    forest to call the point an outlier and the amount to be at least `min_ratio` times the category median.
    """
    by_cat: dict[str, list[float]] = {}
    for e in expenses:
        by_cat.setdefault(e["category"], []).append(e["amount"])
    medians = {c: float(np.median(v)) for c, v in by_cat.items() if len(v) >= 5 and c != "Rent"}
    rows = [e for e in expenses if e["category"] in medians]
    if len(rows) < 12:
        return []
    X = np.array([[np.log1p(e["amount"]), np.log(e["amount"] / medians[e["category"]])] for e in rows])
    flags = IsolationForest(n_estimators=200, contamination=0.04, random_state=0).fit_predict(X)
    out = []
    for e, f in zip(rows, flags):
        ratio = e["amount"] / medians[e["category"]]
        if f == -1 and ratio >= min_ratio:
            out.append({**e, "median": round(medians[e["category"]], 2), "ratio": round(ratio, 1),
                        "reason": f"{ratio:.1f} times your usual {e['category']} spend"})
    return sorted(out, key=lambda a: a["ratio"] * a["amount"], reverse=True)


def forecast_series(values: list[float]) -> dict:
    """Predict the next value of a monthly series: linear trend with 3+ months, otherwise the average."""
    n = len(values)
    if n == 0:
        return {"value": 0.0, "low": 0.0, "high": 0.0, "method": "none"}
    if n < 3:
        v = float(np.mean(values))
        return {"value": round(v, 2), "low": round(v * 0.85, 2), "high": round(v * 1.15, 2), "method": "average"}
    t = np.arange(n).reshape(-1, 1)
    lr = LinearRegression().fit(t, values)
    v = max(0.0, float(lr.predict([[n]])[0]))
    spread = max(float(np.std(np.array(values) - lr.predict(t))), 0.08 * v)
    return {"value": round(v, 2), "low": round(max(0.0, v - spread), 2), "high": round(v + spread, 2), "method": "trend"}
