import { useCallback, useEffect, useState } from "react";
import { api, OFFLINE } from "./api";
import { Banner, Header, Onboarding, Toast } from "./components";
import { Budgets, ImportDialog, Insights, Overview, Transactions } from "./pages";
import { Bills, EditDialog, Goals } from "./pages2";

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };
const NOW = new Date().toISOString().slice(0, 7);

export default function App() {
  const [user, setUser] = useState(() => read("ew_user", null));
  const [tab, setTab] = useState(() => read("ew_tab", "overview"));
  const [month, setMonth] = useState(NOW);
  const [meta, setMeta] = useState(null);
  const [d, setD] = useState({ summary: null, trend: null, forecast: null, alerts: [], budgets: null, anomalies: [], health: null, patterns: null, subs: null, goals: null });
  const [txs, setTxs] = useState(null);
  const [filters, setFilters] = useState({ q: "", category: "", all: false });
  const [limit, setLimit] = useState(50);
  const [importing, setImporting] = useState(false);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(false);
  const [toast, setToast] = useState("");

  const signOut = useCallback(() => { try { localStorage.removeItem("ew_user"); } catch { /* ignore */ } setUser(null); setD({ summary: null, trend: null, forecast: null, alerts: [], budgets: null, anomalies: [], health: null, patterns: null, subs: null, goals: null }); setTxs(null); }, []);
  const fail = useCallback((e) => {
    if (e.status === 404 && /Profile not found/.test(e.message)) return signOut();
    if (e.name === "TypeError") return setOffline(true);
    setError(e.detail || "Something went wrong. Please try again.");
  }, [signOut]);
  const goTab = (t) => { setTab(t); save("ew_tab", t); window.scrollTo({ top: 0 }); };

  const loadAll = useCallback(() => {
    if (!user) return;
    Promise.all([api.summary(user.id, month), api.trend(user.id, month), api.forecast(user.id), api.alerts(user.id), api.budgets(user.id, month), api.anomalies(user.id), api.health(user.id), api.patterns(user.id), api.subscriptions(user.id), api.goals(user.id)])
      .then(([summary, trend, forecast, alerts, budgets, anomalies, health, patterns, subs, goals]) => { setD({ summary, trend, forecast, alerts, budgets, anomalies, health, patterns, subs, goals }); setOffline(false); }).catch(fail);
  }, [user, month, fail]);
  const loadTx = useCallback(() => {
    if (!user) return;
    api.transactions(user.id, { month: filters.all ? "" : month, category: filters.category, q: filters.q, limit }).then((r) => { setTxs(r); setOffline(false); }).catch(fail);
  }, [user, month, filters, limit, fail]);
  const refresh = useCallback(() => { loadAll(); loadTx(); }, [loadAll, loadTx]);

  useEffect(() => { api.meta().then(setMeta).catch(() => {}); }, []);
  useEffect(loadAll, [loadAll]);
  useEffect(() => { const t = setTimeout(loadTx, 200); return () => clearTimeout(t); }, [loadTx]);
  useEffect(() => { if (!offline) return; const t = setInterval(refresh, 6000); return () => clearInterval(t); }, [offline, refresh]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 2600); return () => clearTimeout(t); }, [toast]);

  const create = async (p, demo) => {
    try {
      const u = await api.createProfile(p);
      if (demo) await api.demo(u.id);
      const mini = { id: u.id, name: u.name, currency: u.currency };
      save("ew_user", mini); setUser(mini); setMonth(NOW); setError(""); setOffline(false);
    } catch (e) { e.name === "TypeError" ? setError(OFFLINE) : fail(e); }
  };
  const addTx = async (t) => { const r = await api.addTx(t); setToast(r.auto ? `Added to ${r.category}` : "Transaction added"); refresh(); };
  const fixTx = async (t, category) => { try { await api.fixCategory(t.id, user.id, category); setToast(`Moved to ${category}. Learned for next time.`); refresh(); } catch (e) { fail(e); } };
  const removeTx = async (t) => { try { await api.removeTx(t.id, user.id); setToast("Transaction deleted"); refresh(); } catch (e) { fail(e); } };
  const editTx = async (t, patch) => { await api.editTx(t.id, user.id, patch); setToast("Transaction updated"); refresh(); };
  const addGoal = async (g) => { await api.addGoal({ user_id: user.id, ...g }); setToast(`Goal created: ${g.name}`); loadAll(); };
  const contribute = async (g, amount) => { try { const r = await api.contribute(g.id, user.id, amount); setToast(r.status === "done" ? `${g.name} reached!` : amount > 0 ? "Added to your goal" : "Withdrawn"); loadAll(); } catch (e) { fail(e); } };
  const deleteGoal = async (g) => { if (!window.confirm(`Delete the goal "${g.name}"?`)) return; try { await api.deleteGoal(g.id, user.id); setToast("Goal deleted"); loadAll(); } catch (e) { fail(e); } };
  const exportCsv = () => { const a = document.createElement("a"); a.href = api.exportUrl(user.id); a.download = "expensewise.csv"; document.body.appendChild(a); a.click(); a.remove(); };
  const setBudget = async (category, lim) => { try { await api.setBudget(user.id, category, lim); setToast(lim === 0 ? "Budget removed" : `${category} budget saved`); loadAll(); } catch (e) { fail(e); } };
  const importCsv = async (csv) => { const r = await api.importCsv(user.id, csv); refresh(); return r; };
  const pickCategory = (c) => { setFilters({ ...filters, category: c, q: "" }); goTab("transactions"); };

  if (!user) return (<><Header /><main className="page"><Onboarding meta={meta} onCreate={create} error={error} /></main></>);
  const cats = meta?.categories || [];
  return (
    <>
      <Header user={user} tab={tab} onTab={goTab} onSwitch={signOut} />
      <main className="page" key={tab}>
        {offline && <Banner onClose={() => setOffline(false)}>{OFFLINE}</Banner>}
        {error && <Banner onClose={() => setError("")}>{error}</Banner>}
        {tab === "overview" && <Overview d={d} currency={user.currency} month={month} setMonth={setMonth} max={NOW} goTx={pickCategory} goBudgets={() => goTab("budgets")} goBills={() => goTab("bills")} />}
        {tab === "transactions" && <Transactions user={user} currency={user.currency} categories={cats} txs={txs} filters={filters} setFilters={setFilters} month={month} setMonth={setMonth} max={NOW} onAdd={addTx} onFix={fixTx} onRemove={removeTx} onEdit={setEditing} onExport={exportCsv} onImport={() => setImporting(true)} more={() => setLimit(limit + 50)} />}
        {tab === "budgets" && <Budgets budgets={d.budgets} currency={user.currency} categories={cats} onSet={setBudget} month={month} setMonth={setMonth} max={NOW} />}
        {tab === "bills" && <Bills subs={d.subs} currency={user.currency} />}
        {tab === "goals" && <Goals goals={d.goals} currency={user.currency} onAdd={addGoal} onContribute={contribute} onDelete={deleteGoal} />}
        {tab === "insights" && <Insights forecast={d.forecast} anomalies={d.anomalies} currency={user.currency} />}
      </main>
      {editing && <EditDialog tx={editing} categories={cats} currency={user.currency} onSave={editTx} onClose={() => setEditing(null)} />}
      {importing && <ImportDialog onImport={importCsv} onClose={() => setImporting(false)} />}
      <Toast message={toast} />
    </>
  );
}
