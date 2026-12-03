import { useState } from "react";
import { HeroArt } from "./art";

export const TABS = [["overview", "Overview", "pie"], ["transactions", "Activity", "list"], ["budgets", "Budgets", "target"], ["bills", "Bills", "repeat"], ["goals", "Goals", "flag"], ["insights", "Insights", "spark"]];
export { COLORS, colorOf } from "./colors";
import { colorOf } from "./colors";

export function money(v, cur = "USD", decimals = 0) {
  try { return new Intl.NumberFormat(undefined, { style: "currency", currency: cur, minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(v ?? 0); }
  catch { return `${cur} ${Number(v || 0).toFixed(decimals)}`; }
}
export const monthLabel = (m, opts = { month: "long", year: "numeric" }) => new Date(m + "-01T12:00:00").toLocaleDateString("en", opts);

export function Icon({ name, size = 18 }) {
  const p = {
    pie: "M12 3v9h9a9 9 0 1 1-9-9ZM15 3.5A9 9 0 0 1 20.5 9H15z", list: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
    target: "M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18ZM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8ZM12 12h.01", spark: "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 16l.7 1.8L21.5 18.5l-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z",
    plus: "M12 5v14M5 12h14", x: "M6 6l12 12M18 6 6 18", left: "M15 6l-6 6 6 6", right: "M9 6l6 6-6 6", upload: "M12 16V4M7 9l5-5 5 5M4 20h16",
    trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3", search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-4-4", alert: "M12 3 2 20h20zM12 10v4M12 17h.01",
    check: "M5 13l4 4L19 7", repeat: "M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3", flag: "M5 21V4M5 4h13l-2 4 2 4H5", download: "M12 4v12M7 11l5 5 5-5M4 20h16", edit: "M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4", calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4", heart: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z", trend: "M3 17l6-6 4 4 8-8M15 7h6v6",
  }[name];
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={p} /></svg>;
}

export function Logo() {
  return (
    <span className="logo">
      <svg viewBox="0 0 28 28" width="30" height="30" aria-hidden="true">
        <defs><linearGradient id="eg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#0F766E" /><stop offset="1" stopColor="#14B8A6" /></linearGradient></defs>
        <rect width="28" height="28" rx="9" fill="url(#eg)" />
        <path d="M6.5 19l4.5-5 3.5 3 6.5-7.5" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <circle cx="21" cy="9.5" r="2" fill="#FCD34D" />
      </svg>
      ExpenseWise
    </span>
  );
}

export function Header({ user, tab, onTab, onSwitch }) {
  return (
    <>
      <header className="topbar">
        <div className="topbar-in">
          <Logo />
          {user && <nav className="tabs" aria-label="Sections">{TABS.map(([k, l, ic]) => <button key={k} className={tab === k ? "tab on" : "tab"} aria-current={tab === k ? "page" : undefined} onClick={() => onTab(k)}><Icon name={ic} size={16} />{l}</button>)}</nav>}
          {user && <div className="who"><span className="avatar" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</span><span className="who-name">{user.name}</span><button className="link" onClick={onSwitch}>Switch</button></div>}
        </div>
      </header>
      {user && <nav className="bottom-nav" aria-label="Sections">{TABS.map(([k, l, ic]) => <button key={k} className={tab === k ? "bn on" : "bn"} aria-current={tab === k ? "page" : undefined} onClick={() => onTab(k)}><Icon name={ic} size={21} /><span>{l}</span></button>)}</nav>}
    </>
  );
}

export const Banner = ({ children, onClose }) => <div className="banner" role="alert"><span>{children}</span>{onClose && <button className="link" onClick={onClose}>Dismiss</button>}</div>;
export const Toast = ({ message }) => (message ? <div className="toast" role="status">{message}</div> : null);

export function Donut({ data, total, currency, onPick }) {
  const r = 70, C = 2 * Math.PI * r;
  const top = data.slice(0, 6);
  const rest = data.slice(6).reduce((n, d) => n + d.amount, 0);
  const items = rest > 0 ? [...top, { category: "Other", amount: rest, pct: Math.round((100 * rest) / (total || 1)) }] : top;
  let off = 0;
  return (
    <div className="donut-wrap">
      <div className="donut">
        <svg viewBox="0 0 180 180" role="img" aria-label="Spending by category">
          <g transform="rotate(-90 90 90)">
            <circle cx="90" cy="90" r={r} fill="none" stroke="var(--track)" strokeWidth="22" />
            {items.map((d) => { const len = (d.amount / (total || 1)) * C; const el = <circle key={d.category} cx="90" cy="90" r={r} fill="none" stroke={colorOf(d.category)} strokeWidth="22" strokeDasharray={`${Math.max(len - 2, 0)} ${C}`} strokeDashoffset={-off} />; off += len; return el; })}
          </g>
        </svg>
        <div className="donut-c"><small>Spent</small><strong>{money(total, currency)}</strong></div>
      </div>
      <ul className="legend">
        {items.map((d) => <li key={d.category}><button className="plain" onClick={() => onPick && onPick(d.category)}><i style={{ background: colorOf(d.category) }} />{d.category}</button><span>{money(d.amount, currency)}</span><b>{d.pct}%</b></li>)}
      </ul>
    </div>
  );
}

export function TrendChart({ trend, forecast, currency }) {
  const W = 560, H = 230, pad = { l: 8, r: 8, t: 14, b: 26 };
  const next = forecast?.total;
  const bars = trend.map((t) => ({ label: monthLabel(t.month, { month: "short" }), exp: t.expenses, inc: t.income }));
  const max = Math.max(1, ...bars.map((b) => Math.max(b.exp, b.inc)), next ? next.high : 0) * 1.08;
  const n = bars.length + (next ? 1 : 0), slot = (W - pad.l - pad.r) / n, bw = Math.min(46, slot * 0.56);
  const y = (v) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const x = (i) => pad.l + slot * i + slot / 2;
  return (
    <svg className="trend" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Monthly spending trend with next month forecast">
      {[0.25, 0.5, 0.75, 1].map((f) => <line key={f} x1={pad.l} x2={W - pad.r} y1={y(max * f / 1.08)} y2={y(max * f / 1.08)} className="grid" />)}
      {bars.map((b, i) => <g key={i}><rect x={x(i) - bw / 2} y={y(b.exp)} width={bw} height={Math.max(2, H - pad.b - y(b.exp))} rx="7" className="bar-exp"><title>{`${b.label}: ${money(b.exp, currency)} spent`}</title></rect><text x={x(i)} y={H - 8} className="xl">{b.label}</text></g>)}
      <polyline className="inc-line" points={bars.map((b, i) => `${x(i)},${y(b.inc)}`).join(" ")} />
      {bars.map((b, i) => b.inc > 0 && <circle key={i} cx={x(i)} cy={y(b.inc)} r="4" className="inc-dot"><title>{`${b.label}: ${money(b.inc, currency)} income`}</title></circle>)}
      {next && (() => { const i = bars.length; return <g><rect x={x(i) - bw / 2} y={y(next.value)} width={bw} height={Math.max(2, H - pad.b - y(next.value))} rx="7" className="bar-fc"><title>{`Forecast: ${money(next.value, currency)}`}</title></rect><line x1={x(i)} x2={x(i)} y1={y(next.high)} y2={y(next.low)} className="whisker" /><text x={x(i)} y={H - 8} className="xl fc">Next</text></g>; })()}
    </svg>
  );
}

export function Onboarding({ meta, onCreate, error }) {
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [busy, setBusy] = useState(false);
  const go = (demo) => async (e) => { e.preventDefault(); setBusy(true); try { await onCreate({ name: name.trim(), currency }, demo); } finally { setBusy(false); } };
  return (
    <section className="welcome">
      <div className="welcome-copy">
        <h1>Know where your money goes, before it's gone.</h1>
        <p className="lede">ExpenseWise sorts your spending automatically, finds your subscriptions, tracks savings goals, scores your financial health and forecasts next month.</p>
        <form className="form" onSubmit={go(true)}>
          <div className="grid2">
            <label>Your name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Alex Morgan" autoFocus /></label>
            <label>Currency<select value={currency} onChange={(e) => setCurrency(e.target.value)}>{(meta?.currencies || ["USD"]).map((c) => <option key={c}>{c}</option>)}</select></label>
          </div>
          {error && <Banner>{error}</Banner>}
          <button className="primary" disabled={!name.trim() || busy}>{busy ? "Setting up" : "Start with demo data"}</button>
          <button type="button" className="ghost" disabled={!name.trim() || busy} onClick={go(false)}>Start with an empty account</button>
          <p className="hint">Demo data gives you five months of sample transactions so you can explore every feature.</p>
        </form>
      </div>
      <div className="preview"><HeroArt /></div>
    </section>
  );
}
