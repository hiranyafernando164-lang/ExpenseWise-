import { useEffect, useState } from "react";
import { api } from "./api";
import { Banner, colorOf, Donut, Icon, money, monthLabel, TrendChart } from "./components";
import { CatIcon, Empty } from "./art";
import { HealthCard, MoversCard, UpcomingCard, WeekdayCard } from "./pages2";

export function MonthNav({ month, onChange, max }) {
  const shift = (d) => { const i = +month.slice(0, 4) * 12 + +month.slice(5) - 1 + d; return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`; };
  return (
    <div className="monthnav">
      <button className="icon-btn" onClick={() => onChange(shift(-1))} aria-label="Previous month"><Icon name="left" /></button>
      <strong>{monthLabel(month)}</strong>
      <button className="icon-btn" onClick={() => onChange(shift(1))} disabled={month >= max} aria-label="Next month"><Icon name="right" /></button>
    </div>
  );
}

const Progress = ({ pct, projected, limit, status }) => (
  <div className={`progress ${status || ""}`} role="progressbar" aria-valuenow={Math.min(pct, 100)} aria-valuemin="0" aria-valuemax="100">
    <i style={{ width: `${Math.min(pct, 100)}%` }} />
    {projected > 0 && limit > 0 && <b style={{ left: `${Math.min((projected / limit) * 100, 100)}%` }} title="Projected by month end" />}
  </div>
);
const STATUS = { ok: "On track", watch: "Getting close", risk: "Likely to exceed", over: "Over budget" };

/* ---------------- Overview ---------------- */
export function Overview({ d, currency, month, setMonth, max, goTx, goBudgets, goBills }) {
  const { summary: s, trend, forecast, alerts, budgets, health, patterns, subs } = d;
  if (!s) return <div className="skeleton tall" />;
  const m = (v, dec = 0) => money(v, currency, dec);
  const pct = s.budget_total ? Math.round((100 * s.expenses) / s.budget_total) : 0;
  return (
    <div className="stack">
      <div className="head"><div><h2>Overview</h2><p className="sub">Your money at a glance.</p></div><MonthNav month={month} onChange={setMonth} max={max} /></div>
      <section className="hero">
        <div className="hero-main">
          <p className="eyebrow">Spent in {monthLabel(month, { month: "long" })}</p>
          <h1>{m(s.expenses)}</h1>
          {s.budget_total > 0 ? (
            <>
              <div className="hero-bar"><i style={{ width: `${Math.min(pct, 100)}%` }} />{s.projected_expenses > s.expenses && <b style={{ left: `${Math.min((s.projected_expenses / s.budget_total) * 100, 100)}%` }} />}</div>
              <p className="sub">{pct}% of your {m(s.budget_total)} budget{s.projected_expenses > s.expenses ? `. Heading for about ${m(s.projected_expenses)} by month end.` : "."}</p>
            </>
          ) : <p className="sub">Set budgets to see how you're tracking.</p>}
        </div>
        <div className="hero-stats">
          <div><small>Income</small><strong>{m(s.income)}</strong></div>
          <div><small>Saved</small><strong className={s.net < 0 ? "neg" : ""}>{m(s.net)}</strong><span>{s.savings_rate == null ? "No income yet" : `${s.savings_rate}% of income`}</span></div>
          <div><small>Daily average</small><strong>{m(s.avg_daily)}</strong><span>{s.vs_previous == null ? "" : `${s.vs_previous > 0 ? "+" : ""}${s.vs_previous}% vs last month`}</span></div>
        </div>
      </section>

      {alerts && alerts.length > 0 && (
        <section><h3 className="sec">Heads up</h3>
          <div className="alerts">{alerts.slice(0, 3).map((a, i) => <article key={i} className={`alert ${a.level}`}><span className="ai"><Icon name={a.type === "anomaly" ? "spark" : "alert"} size={18} /></span><div><strong>{a.title}</strong><p>{a.detail}</p></div></article>)}</div>
        </section>
      )}

      <div className="split">
        <section className="panel"><h3>Where your money went</h3>
          {s.by_category.length ? <Donut data={s.by_category} total={s.expenses} currency={currency} onPick={goTx} /> : <Empty kind="tx" title="Nothing spent yet">No spending recorded this month.</Empty>}
        </section>
        <section className="panel"><h3>Six month trend</h3>
          <p className="sub">Bars are spending, the line is income. The striped bar is next month's forecast.</p>
          {trend && <TrendChart trend={trend} forecast={forecast} currency={currency} />}
          {forecast?.total && <p className="fc-note"><Icon name="trend" size={15} />Next month: about <b>{m(forecast.total.value)}</b> (range {m(forecast.total.low)} to {m(forecast.total.high)})</p>}
        </section>
      </div>

      <div className="split even">
        <HealthCard h={health} />
        <UpcomingCard subs={subs} currency={currency} goBills={goBills} />
      </div>

      <div className="split even">
        <WeekdayCard p={patterns} currency={currency} />
        <MoversCard p={patterns} currency={currency} />
      </div>

      <div className="split even">
        <section className="panel"><div className="panel-head"><h3>Budgets</h3><button className="link" onClick={goBudgets}>Manage</button></div>
          {budgets && budgets.length ? budgets.slice(0, 4).map((b) => (
            <div key={b.category} className="brow"><div className="brow-top"><span><i className="dot" style={{ background: colorOf(b.category) }} />{b.category}</span><b>{m(b.spent)} <small>of {m(b.limit)}</small></b></div><Progress pct={b.pct} projected={b.projected} limit={b.limit} status={b.status} /></div>
          )) : <Empty kind="budget" title="No budgets yet">Set a monthly limit in the Budgets tab.</Empty>}
        </section>
        <section className="panel"><h3>Top spending</h3>
          {s.top_merchants.length ? <ul className="merch">{s.top_merchants.map((t) => <li key={t.description}><span>{t.description}{t.count > 1 && <small> x{t.count}</small>}</span><b>{m(t.amount)}</b></li>)}</ul> : <p className="empty">Nothing yet.</p>}
        </section>
      </div>
    </div>
  );
}

/* ---------------- Transactions ---------------- */
function AddForm({ user, categories, onAdd }) {
  const today = new Date().toISOString().slice(0, 10);
  const [f, setF] = useState({ description: "", amount: "", date: today, kind: "expense", category: "" });
  const [sug, setSug] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (f.description.trim().length < 3) { setSug(null); return; }
    const t = setTimeout(() => api.suggest(user.id, f.description, f.kind).then(setSug).catch(() => {}), 350);
    return () => clearTimeout(t);
  }, [f.description, f.kind, user.id]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const ok = f.description.trim() && Number(f.amount) > 0;
  const options = categories.filter((c) => (f.kind === "income") === (c === "Income"));
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr("");
    try { await onAdd({ user_id: user.id, description: f.description.trim(), amount: Number(f.amount), date: f.date, kind: f.kind, category: f.category || null }); setF({ ...f, description: "", amount: "", category: "" }); setSug(null); }
    catch (x) { setErr(x.detail || "Couldn't add that. Please try again."); } finally { setBusy(false); }
  };
  return (
    <form className="addform" onSubmit={submit}>
      <div className="seg" role="group" aria-label="Type">{[["expense", "Expense"], ["income", "Income"]].map(([v, l]) => <button type="button" key={v} className={f.kind === v ? "on" : ""} aria-pressed={f.kind === v} onClick={() => setF({ ...f, kind: v, category: "" })}>{l}</button>)}</div>
      <label className="grow">Description<input value={f.description} onChange={set("description")} placeholder="e.g. Starbucks flat white" /></label>
      <label>Amount<input type="number" min="0" step="0.01" value={f.amount} onChange={set("amount")} placeholder="0.00" /></label>
      <label>Date<input type="date" value={f.date} onChange={set("date")} max={today} /></label>
      <label>Category
        <select value={f.category} onChange={set("category")}><option value="">Auto{sug && !f.category ? `: ${sug.category}` : ""}</option>{options.map((c) => <option key={c}>{c}</option>)}</select>
      </label>
      <button className="primary" disabled={!ok || busy}><Icon name="plus" size={16} />Add</button>
      {sug && !f.category && <p className="suggest"><Icon name="spark" size={14} />Suggested category: <b style={{ color: colorOf(sug.category) }}>{sug.category}</b> ({Math.round(sug.confidence * 100)}% sure). Pick a category to override it, and the app learns from your choice.</p>}
      {err && <p className="field-error">{err}</p>}
    </form>
  );
}

export function Transactions({ user, currency, categories, txs, filters, setFilters, month, setMonth, max, onAdd, onFix, onRemove, onEdit, onImport, onExport, more }) {
  const set = (k) => (v) => setFilters({ ...filters, [k]: v });
  return (
    <div className="stack">
      <div className="head"><div><h2>Transactions</h2><p className="sub">Add spending, import a bank CSV, and correct categories. The model learns from every correction.</p></div>
        <div className="head-actions"><button className="ghost" onClick={onImport}><Icon name="upload" size={16} />Import</button><button className="ghost" onClick={onExport}><Icon name="download" size={16} />Export</button>{!filters.all && <MonthNav month={month} onChange={setMonth} max={max} />}</div></div>
      <AddForm user={user} categories={categories} onAdd={onAdd} />
      <div className="filters">
        <label className="search"><Icon name="search" size={16} /><input value={filters.q} onChange={(e) => set("q")(e.target.value)} placeholder="Search transactions" aria-label="Search transactions" /></label>
        <select value={filters.category} onChange={(e) => set("category")(e.target.value)} aria-label="Category"><option value="">All categories</option>{categories.map((c) => <option key={c}>{c}</option>)}</select>
        <label className="check"><input type="checkbox" checked={filters.all} onChange={(e) => set("all")(e.target.checked)} />All months</label>
      </div>
      <section className="panel table">
        {!txs ? <div className="skeleton tall" /> : txs.items.length === 0 ? <Empty kind="tx" title="No transactions found">Add one above, change the filters, or import a bank CSV.</Empty> : (
          <>
            <ul className="tx">
              {txs.items.map((t) => (
                <li key={t.id}>
                  <CatIcon category={t.category} size={36} /><span className="tx-date">{new Date(t.date + "T12:00:00").toLocaleDateString("en", { day: "numeric", month: "short" })}</span>
                  <span className="tx-desc"><strong>{t.description}</strong>{t.auto && <em title={`Predicted with ${Math.round(t.confidence * 100)}% confidence`}>AI</em>}</span>
                  <span className="tx-cat"><i style={{ background: colorOf(t.category) }} /><select value={t.category} onChange={(e) => onFix(t, e.target.value)} aria-label={`Category for ${t.description}`}>{categories.filter((c) => (t.kind === "income") === (c === "Income")).map((c) => <option key={c}>{c}</option>)}</select></span>
                  <b className={t.kind === "income" ? "pos" : ""}>{t.kind === "income" ? "+" : "-"}{money(t.amount, currency, 2)}</b>
                  <span className="tx-actions"><button className="icon-btn" onClick={() => onEdit(t)} aria-label={`Edit ${t.description}`}><Icon name="edit" size={16} /></button><button className="icon-btn" onClick={() => onRemove(t)} aria-label={`Delete ${t.description}`}><Icon name="trash" size={16} /></button></span>
                </li>
              ))}
            </ul>
            <div className="table-foot"><span>Showing {txs.items.length} of {txs.total}</span>{txs.items.length < txs.total && <button className="link" onClick={more}>Show more</button>}</div>
          </>
        )}
      </section>
    </div>
  );
}

/* ---------------- Budgets ---------------- */
function BudgetCard({ b, currency, onSet }) {
  const [v, setV] = useState(String(b.limit));
  useEffect(() => setV(String(b.limit)), [b.limit]);
  const commit = () => { const n = Number(v); if (n >= 0 && n !== b.limit) onSet(b.category, n); };
  return (
    <article className={`bcard ${b.status}`}>
      <header><span className="bc-name"><CatIcon category={b.category} size={34} />{b.category}</span><em className={`st ${b.status}`}>{STATUS[b.status]}</em></header>
      <div className="bnum"><strong>{money(b.spent, currency)}</strong><span>of</span>
        <label className="limit"><span className="sr">Monthly limit</span><input type="number" min="0" value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && e.target.blur()} aria-label={`${b.category} monthly limit`} /></label></div>
      <Progress pct={b.pct} projected={b.projected} limit={b.limit} status={b.status} />
      <small>{b.projected > b.spent ? `Projected ${money(b.projected, currency)} by month end` : `${b.pct}% used`}</small>
    </article>
  );
}

export function Budgets({ budgets, currency, categories, onSet, month, setMonth, max }) {
  const [cat, setCat] = useState("");
  const [amt, setAmt] = useState("");
  if (!budgets) return <div className="skeleton tall" />;
  const free = categories.filter((c) => c !== "Income" && !budgets.some((b) => b.category === c));
  const spent = budgets.reduce((n, b) => n + b.spent, 0), limit = budgets.reduce((n, b) => n + b.limit, 0);
  return (
    <div className="stack">
      <div className="head"><div><h2>Budgets</h2><p className="sub">Set a monthly limit per category. The small marker shows where you're heading by month end.</p></div><MonthNav month={month} onChange={setMonth} max={max} /></div>
      <div className="tiles">
        <div className="tile t1"><small>Budgeted spending</small><strong>{money(spent, currency)}</strong><span>of {money(limit, currency)} total</span></div>
        <div className="tile t2"><small>Categories on track</small><strong>{budgets.filter((b) => b.status === "ok").length} of {budgets.length}</strong><span>{budgets.filter((b) => b.status === "over").length} over budget</span></div>
      </div>
      {budgets.length === 0 && <p className="empty">No budgets yet. Add your first one below.</p>}
      <div className="bgrid">{budgets.map((b) => <BudgetCard key={b.category} b={b} currency={currency} onSet={onSet} />)}</div>
      {free.length > 0 && (
        <form className="addform slim" onSubmit={(e) => { e.preventDefault(); if (cat && Number(amt) > 0) { onSet(cat, Number(amt)); setCat(""); setAmt(""); } }}>
          <label className="grow">Add a budget<select value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Choose a category</option>{free.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Monthly limit<input type="number" min="1" value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="0" /></label>
          <button className="primary" disabled={!cat || !(Number(amt) > 0)}><Icon name="plus" size={16} />Add budget</button>
        </form>
      )}
    </div>
  );
}

/* ---------------- Insights ---------------- */
export function Insights({ forecast, anomalies, currency, goTx }) {
  if (!forecast) return <div className="skeleton tall" />;
  const m = (v) => money(v, currency);
  const maxC = Math.max(1, ...forecast.by_category.map((c) => c.high));
  const t = forecast.this_month;
  return (
    <div className="stack">
      <div><h2>Insights</h2><p className="sub">What the models see in your spending.</p></div>
      <div className="tiles">
        <div className="tile t1"><small>Next month forecast</small><strong>{m(forecast.total.value)}</strong><span>Range {m(forecast.total.low)} to {m(forecast.total.high)}</span></div>
        <div className="tile t2"><small>This month so far</small><strong>{m(t.spent)}</strong><span>Heading for about {m(t.projected)}</span></div>
        <div className="tile t3"><small>Unusual charges</small><strong>{anomalies.length}</strong><span>In the last six months</span></div>
        <div className="tile t4"><small>Forecast based on</small><strong>{forecast.months_used} months</strong><span>{forecast.total.method === "trend" ? "Linear trend" : "Simple average"}</span></div>
      </div>
      <div className="split">
        <section className="panel"><h3>Forecast by category</h3>
          <p className="sub">Expected spend next month with the likely range.</p>
          <ul className="fcl">{forecast.by_category.map((c) => (
            <li key={c.category}><span><i className="dot" style={{ background: colorOf(c.category) }} />{c.category}</span>
              <div className="rangebar"><i style={{ left: `${(c.low / maxC) * 100}%`, width: `${Math.max(2, ((c.high - c.low) / maxC) * 100)}%`, background: colorOf(c.category) }} /><b style={{ left: `${(c.value / maxC) * 100}%` }} /></div>
              <strong>{m(c.value)}</strong></li>
          ))}</ul>
        </section>
        <section className="panel"><h3>Unusual spending</h3>
          <p className="sub">An Isolation Forest flags charges far above your normal amount for their category.</p>
          {anomalies.length === 0 ? <p className="empty">Nothing unusual. Your spending is consistent.</p> : (
            <ul className="anoms">{anomalies.slice(0, 6).map((a) => (
              <li key={a.id}><span className="ai warn"><Icon name="alert" size={16} /></span><div><strong>{a.description}</strong><small>{new Date(a.date + "T12:00:00").toLocaleDateString("en", { day: "numeric", month: "short" })}, {a.category}. {a.reason} (typically {m(a.median)}).</small></div><b>{m(a.amount)}</b></li>
            ))}</ul>
          )}
        </section>
      </div>
    </div>
  );
}

/* ---------------- CSV import ---------------- */
const SAMPLE = "date,description,amount\n2026-03-01,Monthly salary,3000\n2026-03-02,Tesco supermarket,-54.20\n2026-03-03,Uber trip,-12.00\n2026-03-04,Netflix subscription,-12.99\n";
export function ImportDialog({ onImport, onClose }) {
  const [text, setText] = useState("");
  const [res, setRes] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { const h = (e) => e.key === "Escape" && onClose(); window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, [onClose]);
  const file = (e) => { const f = e.target.files?.[0]; if (f) f.text().then(setText); };
  const run = async () => { setBusy(true); setErr(""); try { setRes(await onImport(text)); } catch (e) { setErr(e.detail || "Couldn't read that file."); } finally { setBusy(false); } };
  const sample = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([SAMPLE], { type: "text/csv" })); a.download = "sample-transactions.csv"; a.click(); };
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="imp">
        <div className="drawer-head"><h2 id="imp">Import transactions</h2><button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" /></button></div>
        <p className="sub">Upload a CSV with <b>date</b>, <b>description</b> and <b>amount</b> columns. Negative amounts are treated as spending. Categories are filled in automatically, and duplicates are skipped.</p>
        <div className="import-row"><input type="file" accept=".csv,text/csv" onChange={file} aria-label="Choose a CSV file" /><button className="link" onClick={sample}>Download a sample</button></div>
        <label>Or paste CSV text<textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={SAMPLE} /></label>
        {err && <Banner>{err}</Banner>}
        {res && <div className="result"><b>{res.imported} imported</b>, {res.auto_categorised} categorised automatically, {res.duplicates} duplicates skipped{res.errors.length > 0 && <ul>{res.errors.map((x) => <li key={x}>{x}</li>)}</ul>}</div>}
        <button className="primary" disabled={text.trim().length < 10 || busy} onClick={run}>{busy ? "Importing" : "Import"}</button>
      </div>
    </div>
  );
}
