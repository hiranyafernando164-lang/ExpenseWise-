import { useEffect, useState } from "react";
import { Avatar, CatIcon, Empty, GOAL_LABELS, GoalArt } from "./art";
import { Banner, colorOf, Icon, money } from "./components";

const fmtDate = (s, o = { day: "numeric", month: "short" }) => new Date(s + "T12:00:00").toLocaleDateString("en", o);
const daysUntil = (s) => Math.round((new Date(s + "T12:00:00") - new Date(new Date().toISOString().slice(0, 10) + "T12:00:00")) / 86400000);
const when = (s) => { const n = daysUntil(s); return n <= 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`; };

/* ---------- Overview widgets ---------- */
export function HealthCard({ h }) {
  if (!h) return <section className="panel"><div className="skeleton" style={{ height: 200 }} /></section>;
  const R = 52, C = 2 * Math.PI * R, s = h.score;
  const tone = s == null ? "" : s >= 80 ? "great" : s >= 65 ? "good" : s >= 50 ? "fair" : "low";
  return (
    <section className="panel health">
      <h3>Financial health</h3>
      {s == null ? <p className="empty">Add some income and spending to see your score.</p> : (
        <>
          <div className="health-top">
            <div className={`ring ${tone}`}>
              <svg viewBox="0 0 120 120" role="img" aria-label={`Score ${s} out of 100`}><circle cx="60" cy="60" r={R} className="ring-bg" /><circle cx="60" cy="60" r={R} className="ring-fg" strokeDasharray={`${(s / 100) * C} ${C}`} transform="rotate(-90 60 60)" /></svg>
              <div><strong>{s}</strong><small>of 100</small></div>
            </div>
            <div><span className={`badge ${tone}`}>{h.label}</span><p className="sub">Based on savings rate, budgets, spending stability and fixed costs.</p></div>
          </div>
          <ul className="factors">{h.factors.map((f) => (
            <li key={f.key} title={f.tip}><div><span>{f.label}</span><b>{f.score}</b></div><div className="mini"><i style={{ width: `${f.score}%` }} className={f.score >= 65 ? "" : f.score >= 40 ? "mid" : "low"} /></div><small>{f.detail}</small></li>
          ))}</ul>
        </>
      )}
    </section>
  );
}

export function WeekdayCard({ p, currency }) {
  if (!p || !p.peak_day) return null;
  const max = Math.max(...p.weekday.map((w) => w.average), 1);
  return (
    <section className="panel">
      <h3>When you spend</h3>
      <p className="sub">Average spend per day over the last 90 days. You spend most on <b>{p.peak_day}s</b>.</p>
      <div className="wk">{p.weekday.map((w) => (
        <div key={w.day} className={w.day === p.peak_day ? "wk-col peak" : "wk-col"}><span className="wk-v">{money(w.average, currency)}</span><div className="wk-bar"><i style={{ height: `${Math.max(4, (w.average / max) * 100)}%` }} /></div><small>{w.day}</small></div>
      ))}</div>
      {p.biggest && <p className="fc-note"><Icon name="alert" size={15} />Biggest purchase this month: <b>{p.biggest.description}</b>, {money(p.biggest.amount, currency)}</p>}
    </section>
  );
}

export function MoversCard({ p, currency }) {
  if (!p || !p.movers.length) return null;
  const max = Math.max(...p.movers.map((m) => Math.abs(m.change)), 1);
  return (
    <section className="panel">
      <h3>Biggest changes</h3>
      <p className="sub">This month so far compared with the same point last month.</p>
      <ul className="movers">{p.movers.map((m) => (
        <li key={m.category}><CatIcon category={m.category} size={34} /><div><strong>{m.category}</strong><small>{money(m.now, currency)} now, {money(m.expected, currency)} expected</small></div>
          <span className={m.change > 0 ? "chg up" : "chg down"}><Icon name="trend" size={13} />{m.change > 0 ? "+" : "-"}{money(Math.abs(m.change), currency)}</span></li>
      ))}</ul>
    </section>
  );
}

export function UpcomingCard({ subs, currency, goBills }) {
  const up = subs?.upcoming || [];
  return (
    <section className="panel">
      <div className="panel-head"><h3>Coming up</h3><button className="link" onClick={goBills}>All bills</button></div>
      {up.length === 0 ? <p className="empty">No upcoming bills detected yet.</p> : (
        <ul className="upc">{up.slice(0, 5).map((i) => (
          <li key={i.merchant}><CatIcon category={i.category} size={36} /><div><strong>{i.merchant}</strong><small>{when(i.next_date)} · {fmtDate(i.next_date)}</small></div><b>{money(i.amount, currency, 2)}</b></li>
        ))}</ul>
      )}
    </section>
  );
}

/* ---------- Bills & subscriptions ---------- */
export function Bills({ subs, currency }) {
  const [show, setShow] = useState("all");
  if (!subs) return <div className="skeleton tall" />;
  const m = (v, d = 0) => money(v, currency, d);
  const items = subs.items.filter((i) => show === "all" || (show === "ended" ? !i.active : i.active && i.kind === show));
  const raised = subs.items.filter((i) => i.active && i.price_change_pct > 0);
  const top = subs.items.find((i) => i.active && i.kind === "subscription");
  return (
    <div className="stack">
      <div><h2>Bills and subscriptions</h2><p className="sub">Found automatically from charges that repeat on a regular schedule with a steady amount.</p></div>
      {subs.items.length === 0 ? (
        <section className="panel"><Empty kind="subs" title="No recurring payments yet">Add a few months of transactions, or load the demo data, and ExpenseWise will spot subscriptions and bills for you.</Empty></section>
      ) : (
        <>
          <div className="tiles">
            <div className="tile t1"><small>Recurring per month</small><strong>{m(subs.monthly_total)}</strong><span>{subs.active_count} active payments</span></div>
            <div className="tile t2"><small>Subscriptions</small><strong>{m(subs.subscription_monthly, 2)}</strong><span>{m(subs.subscription_annual)} a year</span></div>
            <div className="tile t4"><small>Bills and rent</small><strong>{m(subs.bill_monthly)}</strong><span>per month</span></div>
          </div>
          {raised.length > 0 && <div className="alerts">{raised.slice(0, 2).map((i) => <article key={i.merchant} className="alert warn"><span className="ai"><Icon name="trend" size={18} /></span><div><strong>{i.merchant} went up {i.price_change_pct}%</strong><p>Now {m(i.amount, 2)} per {i.frequency === "monthly" ? "month" : i.frequency}. Check whether the new price is still worth it.</p></div></article>)}</div>}
          {top && <p className="fc-note"><Icon name="spark" size={15} />Your subscriptions cost about <b>{m(subs.subscription_annual)}</b> a year. The biggest is <b>{top.merchant}</b> at {m(top.annual_cost)} a year.</p>}
          <div className="seg wide" role="group" aria-label="Filter">{[["all", "All"], ["subscription", "Subscriptions"], ["bill", "Bills"], ["ended", "Ended"]].map(([k, l]) => <button key={k} className={show === k ? "on" : ""} aria-pressed={show === k} onClick={() => setShow(k)}>{l}</button>)}</div>
          <div className="subgrid">{items.map((i) => (
            <article key={i.merchant} className={i.active ? "sub-card" : "sub-card ended"}>
              <div className="sub-top"><CatIcon category={i.category} size={44} /><div><strong>{i.merchant}</strong><small>{i.category} · {i.frequency}</small></div><b>{m(i.amount, 2)}</b></div>
              <div className="sub-meta">
                <span><small>Per year</small><b>{m(i.annual_cost)}</b></span>
                <span><small>{i.active ? "Next charge" : "Last charge"}</small><b>{i.active ? fmtDate(i.next_date) : fmtDate(i.last_date)}</b></span>
                <span><small>Seen</small><b>{i.count}x</b></span>
              </div>
              <div className="sub-tags">{i.active ? <em className="tag ok">{when(i.next_date)}</em> : <em className="tag off">Possibly cancelled</em>}{i.variable && <em className="tag">Amount varies</em>}{i.price_change_pct !== 0 && <em className={i.price_change_pct > 0 ? "tag bad" : "tag ok"}>{i.price_change_pct > 0 ? "+" : ""}{i.price_change_pct}% price</em>}</div>
            </article>
          ))}</div>
        </>
      )}
    </div>
  );
}

/* ---------- Savings goals ---------- */
const STATUS = { done: ["Goal reached", "ok"], on_track: ["On track", "ok"], stretch: ["Needs a stretch", "warn"], overdue: ["Past deadline", "bad"], no_deadline: ["No deadline", ""] };

function GoalForm({ onAdd }) {
  const blank = { name: "", target: "", saved: "", deadline: "", icon: "savings" };
  const [f, setF] = useState(blank);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr("");
    try { await onAdd({ name: f.name.trim(), target: Number(f.target), saved: Number(f.saved) || 0, deadline: f.deadline || null, icon: f.icon }); setF(blank); }
    catch (x) { setErr(x.detail || "Couldn't save that goal."); } finally { setBusy(false); }
  };
  return (
    <form className="addform goalform" onSubmit={submit}>
      <div className="icon-pick" role="radiogroup" aria-label="Goal picture">{Object.keys(GOAL_LABELS).map((k) => (
        <button type="button" key={k} role="radio" aria-checked={f.icon === k} aria-label={GOAL_LABELS[k]} title={GOAL_LABELS[k]} className={f.icon === k ? "on" : ""} onClick={() => setF({ ...f, icon: k })}><GoalArt icon={k} size={44} /></button>
      ))}</div>
      <label className="grow">Goal name<input value={f.name} onChange={set("name")} placeholder="e.g. Japan trip" maxLength={60} /></label>
      <label>Target<input type="number" min="1" value={f.target} onChange={set("target")} placeholder="3000" /></label>
      <label>Already saved<input type="number" min="0" value={f.saved} onChange={set("saved")} placeholder="0" /></label>
      <label>Deadline (optional)<input type="date" min={tomorrow} value={f.deadline} onChange={set("deadline")} /></label>
      <button className="primary" disabled={busy || !f.name.trim() || !(Number(f.target) > 0)}><Icon name="plus" size={16} />Create goal</button>
      {err && <p className="field-error">{err}</p>}
    </form>
  );
}

function GoalCard({ g, currency, onContribute, onDelete }) {
  const [amt, setAmt] = useState("");
  const [busy, setBusy] = useState(false);
  const m = (v, d = 0) => money(v, currency, d);
  const [label, tone] = STATUS[g.status] || ["", ""];
  const add = async (sign) => { const n = Number(amt); if (!(n > 0)) return; setBusy(true); try { await onContribute(g, sign * n); setAmt(""); } finally { setBusy(false); } };
  return (
    <article className={`goal ${g.status}`}>
      <header><GoalArt icon={g.icon} size={60} /><div><h3>{g.name}</h3><small>{g.deadline ? `By ${fmtDate(g.deadline, { day: "numeric", month: "short", year: "numeric" })}` : "No deadline"}</small></div>{label && <em className={`st ${tone}`}>{label}</em>}<button className="icon-btn" onClick={() => onDelete(g)} aria-label={`Delete ${g.name}`}><Icon name="trash" size={16} /></button></header>
      <div className="goal-num"><strong>{m(g.saved)}</strong><span>of {m(g.target)}</span><b>{g.pct}%</b></div>
      <div className="progress"><i style={{ width: `${g.pct}%` }} /></div>
      <p className="goal-note">{g.status === "done" ? "You made it. Time to celebrate." : g.monthly_needed != null ? <>Save <b>{m(g.monthly_needed)}</b> a month to finish in {g.months_left} months. {g.status === "stretch" ? "That is more than you save now." : "That fits what you save now."}</> : g.status === "overdue" ? `The deadline passed with ${m(g.remaining)} still to go.` : `${m(g.remaining)} still to go.`}</p>
      {g.status !== "done" && (
        <div className="contrib"><input type="number" min="1" value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="Amount" aria-label={`Amount for ${g.name}`} onKeyDown={(e) => e.key === "Enter" && add(1)} />
          <button className="primary small" disabled={busy || !(Number(amt) > 0)} onClick={() => add(1)}>Add</button><button className="ghost small" disabled={busy || !(Number(amt) > 0)} onClick={() => add(-1)}>Withdraw</button></div>
      )}
    </article>
  );
}

export function Goals({ goals, currency, onAdd, onContribute, onDelete }) {
  if (!goals) return <div className="skeleton tall" />;
  const m = (v) => money(v, currency, 0);
  const overall = goals.total_target ? Math.round((100 * goals.total_saved) / goals.total_target) : 0;
  return (
    <div className="stack">
      <div><h2>Savings goals</h2><p className="sub">Give your money a purpose. Each goal shows how much to set aside every month to reach it on time.</p></div>
      {goals.items.length > 0 && (
        <div className="tiles">
          <div className="tile t1"><small>Saved so far</small><strong>{m(goals.total_saved)}</strong><span>of {m(goals.total_target)} across {goals.items.length} goals ({overall}%)</span></div>
          <div className="tile t2"><small>You currently save</small><strong>{goals.avg_monthly_saving > 0 ? m(goals.avg_monthly_saving) : "Nothing yet"}</strong><span>per month, average of the last 3 full months</span></div>
        </div>
      )}
      <GoalForm onAdd={onAdd} />
      {goals.items.length === 0 ? <section className="panel"><Empty kind="goals" title="No goals yet">Pick a picture, name your goal and set a target above. A deadline unlocks monthly saving advice.</Empty></section>
        : <div className="goal-grid">{goals.items.map((g) => <GoalCard key={g.id} g={g} currency={currency} onContribute={onContribute} onDelete={onDelete} />)}</div>}
    </div>
  );
}

/* ---------- Edit transaction ---------- */
export function EditDialog({ tx, categories, currency, onSave, onClose }) {
  const [f, setF] = useState({ description: tx.description, amount: String(tx.amount), date: tx.date, category: tx.category });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  useEffect(() => { const h = (e) => e.key === "Escape" && onClose(); window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, [onClose]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const options = categories.filter((c) => (tx.kind === "income") === (c === "Income"));
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr("");
    const patch = {};
    if (f.description.trim() !== tx.description) patch.description = f.description.trim();
    if (Number(f.amount) !== tx.amount) patch.amount = Number(f.amount);
    if (f.date !== tx.date) patch.date = f.date;
    if (f.category !== tx.category) patch.category = f.category;
    if (!Object.keys(patch).length) return onClose();
    try { await onSave(tx, patch); onClose(); } catch (x) { setErr(x.detail || "Couldn't save changes."); setBusy(false); }
  };
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="dialog" role="dialog" aria-modal="true" aria-labelledby="edt" onSubmit={submit}>
        <div className="drawer-head"><h2 id="edt">Edit transaction</h2><button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" /></button></div>
        <label>Description<input value={f.description} onChange={set("description")} autoFocus /></label>
        <div className="grid2"><label>Amount ({currency})<input type="number" min="0" step="0.01" value={f.amount} onChange={set("amount")} /></label><label>Date<input type="date" value={f.date} max={today} onChange={set("date")} /></label></div>
        <label>Category<select value={f.category} onChange={set("category")}>{options.map((c) => <option key={c}>{c}</option>)}</select></label>
        {err && <Banner>{err}</Banner>}
        <button className="primary" disabled={busy || !f.description.trim() || !(Number(f.amount) > 0)}>Save changes</button>
      </form>
    </div>
  );
}
