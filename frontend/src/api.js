const BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

async function req(path, options) {
  const res = await fetch(BASE + path, { headers: { "Content-Type": "application/json" }, ...options });
  if (!res.ok) {
    const text = await res.text();
    const err = new Error(text);
    err.status = res.status;
    try {
      const d = JSON.parse(text).detail;
      err.detail = typeof d === "string" ? d : Array.isArray(d) ? d.map((x) => x.msg.replace(/^Value error, /, "")).join(" ") : "";
    } catch { err.detail = ""; }
    throw err;
  }
  return res.json();
}
const send = (method, path, body) => req(path, { method, body: JSON.stringify(body) });
const qs = (o) => { const p = new URLSearchParams(Object.entries(o).filter(([, v]) => v !== "" && v != null)); const s = p.toString(); return s ? `?${s}` : ""; };

export const api = {
  meta: () => req("/meta"),
  createProfile: (p) => send("POST", "/profiles", p),
  profile: (id) => req(`/profiles/${id}`),
  demo: (id) => send("POST", `/demo/${id}`, {}),
  summary: (id, month) => req(`/summary/${id}${qs({ month })}`),
  trend: (id, month) => req(`/trend/${id}${qs({ month, months: 6 })}`),
  forecast: (id) => req(`/forecast/${id}`),
  anomalies: (id) => req(`/anomalies/${id}`),
  alerts: (id) => req(`/alerts/${id}`),
  budgets: (id, month) => req(`/budgets/${id}${qs({ month })}`),
  setBudget: (id, category, limit) => send("PUT", `/budgets/${id}`, { category, limit }),
  transactions: (id, f) => req(`/transactions/${id}${qs(f)}`),
  addTx: (t) => send("POST", "/transactions", t),
  fixCategory: (id, user_id, category) => send("PATCH", `/transactions/${id}`, { user_id, category }),
  removeTx: (id, uid) => req(`/transactions/${id}?user_id=${uid}`, { method: "DELETE" }),
  suggest: (user_id, description, kind) => send("POST", "/suggest-category", { user_id, description, kind }),
  editTx: (id, user_id, patch) => send("PATCH", `/transactions/${id}`, { user_id, ...patch }),
  subscriptions: (id) => req(`/subscriptions/${id}`),
  health: (id) => req(`/health-score/${id}`),
  patterns: (id) => req(`/patterns/${id}`),
  goals: (id) => req(`/goals/${id}`),
  addGoal: (g) => send("POST", "/goals", g),
  contribute: (id, user_id, amount) => send("POST", `/goals/${id}/contribute`, { user_id, amount }),
  deleteGoal: (id, uid) => req(`/goals/${id}?user_id=${uid}`, { method: "DELETE" }),
  exportUrl: (id) => `${BASE}/export/${id}`,
  importCsv: (user_id, csv) => send("POST", "/import", { user_id, csv }),
};
export const OFFLINE = "We can't connect right now. Check your internet connection and we'll keep trying.";
