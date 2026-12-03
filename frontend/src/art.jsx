/* Built-in SVG artwork: no external images, so it works offline and follows the theme. */
import { colorOf } from "./colors";

const G = {
  Groceries: "M5 7h14l-1.5 9a2 2 0 0 1-2 1.7H8.5a2 2 0 0 1-2-1.7L5 7ZM5 7 4 4H2M9 11v3M12 11v3M15 11v3",
  Dining: "M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 21V3c-2.2 1.2-3 3.6-3 6.5 0 1.8 1 2.5 3 2.5",
  Transport: "M5 16V9a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v7M3 16h18v2H3zM7.5 13h.01M16.5 13h.01M6 18v2M18 18v2",
  "Bills & Utilities": "M13 2 5 13h6l-1 9 8-11h-6l1-9Z",
  Rent: "M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6",
  Shopping: "M6 8h12l1 12H5L6 8ZM9 8a3 3 0 0 1 6 0",
  Entertainment: "M4 6h16v12H4zM10 9.5v5l4.5-2.5-4.5-2.5ZM8 3l4 3 4-3",
  Health: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10ZM12 9v5M9.5 11.5h5",
  Education: "M2 9l10-5 10 5-10 5L2 9ZM6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5M22 9v6",
  Travel: "M3 14l18-8-5 14-4-6-9 0ZM12 14l9-8",
  Other: "M12 3 3 8l9 5 9-5-9-5ZM3 13l9 5 9-5M3 17.5l9 5 9-5",
  Income: "M12 4v16M16 8c0-1.7-1.8-3-4-3s-4 1.3-4 3 1.8 2.6 4 3 4 1.3 4 3-1.8 3-4 3-4-1.3-4-3",
};

export function CatIcon({ category, size = 38 }) {
  const c = colorOf(category);
  return (
    <span className="cat-ic" style={{ width: size, height: size, background: `${c}22`, color: c }} aria-hidden="true">
      <svg viewBox="0 0 24 24" width={size * 0.55} height={size * 0.55} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={G[category] || G.Other} /></svg>
    </span>
  );
}

const PALETTE = ["#0F766E", "#6366F1", "#F59E0B", "#EC4899", "#3B82F6", "#10B981", "#F97316", "#8B5CF6"];
export function Avatar({ name, size = 38 }) {
  const n = (name || "?").trim();
  let h = 0; for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) % 997;
  const c = PALETTE[h % PALETTE.length];
  return <span className="cat-ic" style={{ width: size, height: size, background: `${c}22`, color: c, fontWeight: 800, fontSize: size * 0.42 }} aria-hidden="true">{n[0].toUpperCase()}</span>;
}

/* Goal illustrations: each one is a small scene on a tinted rounded square. */
const SCENES = {
  travel: { bg: ["#38BDF8", "#0EA5E9"], el: <><path d="M10 52c14-8 30-8 44 0" stroke="#fff" strokeOpacity=".5" strokeWidth="2" fill="none" strokeDasharray="3 4" /><path d="M16 38l34-14-8 24-8-9-9 4 2-10 20-11" fill="#fff" /><circle cx="48" cy="14" r="6" fill="#FDE68A" /></> },
  home: { bg: ["#34D399", "#059669"], el: <><path d="M10 32 32 13l22 19" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" /><rect x="16" y="32" width="32" height="22" rx="3" fill="#fff" /><rect x="28" y="40" width="9" height="14" rx="2" fill="#059669" /><rect x="40" y="16" width="5" height="9" fill="#fff" /></> },
  car: { bg: ["#F59E0B", "#EA580C"], el: <><path d="M9 40l5-12c1-2 3-3 5-3h26c2 0 4 1 5 3l5 12v10H9V40Z" fill="#fff" /><path d="M18 29h28l3 8H15l3-8Z" fill="#F59E0B" fillOpacity=".5" /><circle cx="20" cy="50" r="6" fill="#1F2937" /><circle cx="44" cy="50" r="6" fill="#1F2937" /><circle cx="20" cy="50" r="2.5" fill="#fff" /><circle cx="44" cy="50" r="2.5" fill="#fff" /></> },
  laptop: { bg: ["#818CF8", "#4F46E5"], el: <><rect x="14" y="16" width="36" height="25" rx="3" fill="#fff" /><rect x="18" y="20" width="28" height="17" rx="1.5" fill="#4F46E5" fillOpacity=".25" /><path d="M8 46h48l-4 6H12l-4-6Z" fill="#fff" /><path d="M22 33l5-6 4 4 6-7" stroke="#4F46E5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none" /></> },
  education: { bg: ["#A78BFA", "#7C3AED"], el: <><path d="M6 26 32 13l26 13-26 13L6 26Z" fill="#fff" /><path d="M16 33v11c0 4 7 8 16 8s16-4 16-8V33l-16 8-16-8Z" fill="#fff" fillOpacity=".8" /><path d="M56 27v16" stroke="#FDE68A" strokeWidth="3" strokeLinecap="round" /></> },
  shield: { bg: ["#2DD4BF", "#0F766E"], el: <><path d="M32 8 14 15v15c0 12 8 20 18 26 10-6 18-14 18-26V15L32 8Z" fill="#fff" /><path d="M23 32l7 7 12-14" stroke="#0F766E" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" fill="none" /></> },
  gift: { bg: ["#F472B6", "#DB2777"], el: <><rect x="12" y="26" width="40" height="28" rx="3" fill="#fff" /><rect x="10" y="20" width="44" height="10" rx="3" fill="#fff" fillOpacity=".9" /><rect x="29" y="20" width="6" height="34" fill="#FDE68A" /><path d="M32 20c-4-9-14-8-12-3 1 3 8 3 12 3Zm0 0c4-9 14-8 12-3-1 3-8 3-12 3Z" fill="#FDE68A" /></> },
  wedding: { bg: ["#FB7185", "#E11D48"], el: <><circle cx="24" cy="38" r="13" stroke="#fff" strokeWidth="5" fill="none" /><circle cx="40" cy="38" r="13" stroke="#FDE68A" strokeWidth="5" fill="none" /><path d="M32 14l4 5-4 5-4-5 4-5Z" fill="#fff" /></> },
  health: { bg: ["#4ADE80", "#16A34A"], el: <><path d="M32 54S10 41 10 26a12 12 0 0 1 22-6 12 12 0 0 1 22 6c0 15-22 28-22 28Z" fill="#fff" /><path d="M32 24v16M24 32h16" stroke="#16A34A" strokeWidth="4.5" strokeLinecap="round" /></> },
  savings: { bg: ["#FBBF24", "#D97706"], el: <><ellipse cx="32" cy="38" rx="20" ry="15" fill="#fff" /><circle cx="46" cy="33" r="2" fill="#D97706" /><path d="M14 33c-6-2-8 5-3 7M24 51v5M40 51v5" stroke="#fff" strokeWidth="4" strokeLinecap="round" /><rect x="26" y="26" width="12" height="3" rx="1.5" fill="#D97706" /><circle cx="32" cy="12" r="7" fill="#FDE68A" stroke="#fff" strokeWidth="2" /><path d="M32 9v6" stroke="#D97706" strokeWidth="2" strokeLinecap="round" /></> },
};
export const GOAL_LABELS = { travel: "Travel", home: "Home", car: "Car", laptop: "Tech", education: "Education", shield: "Safety net", gift: "Gift", wedding: "Wedding", health: "Health", savings: "General" };
export function GoalArt({ icon, size = 64 }) {
  const s = SCENES[icon] || SCENES.savings;
  const id = `g-${icon}`;
  return (
    <svg className="goal-art" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={s.bg[0]} /><stop offset="1" stopColor={s.bg[1]} /></linearGradient></defs>
      <rect width="64" height="64" rx="18" fill={`url(#${id})`} />{s.el}
    </svg>
  );
}

/* Welcome page hero: a phone with a dashboard, floating coins and a plant. */
export function HeroArt() {
  return (
    <svg className="hero-art" viewBox="0 0 520 440" role="img" aria-label="Illustration of a phone showing a spending dashboard surrounded by coins and a plant">
      <defs>
        <linearGradient id="ha-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#0F766E" /><stop offset="1" stopColor="#14B8A6" /></linearGradient>
        <linearGradient id="ha-c" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FDE68A" /><stop offset="1" stopColor="#F59E0B" /></linearGradient>
        <linearGradient id="ha-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#14B8A6" /><stop offset="1" stopColor="#0F766E" /></linearGradient>
      </defs>
      <circle cx="260" cy="225" r="190" fill="url(#ha-g)" opacity=".14" />
      <circle cx="260" cy="225" r="135" fill="url(#ha-g)" opacity=".12" />
      <g className="float-a">
        <rect x="170" y="40" width="190" height="360" rx="34" fill="#0B1F24" />
        <rect x="178" y="48" width="174" height="344" rx="28" fill="var(--surface)" />
        <rect x="236" y="54" width="58" height="9" rx="4.5" fill="#0B1F24" />
        <rect x="190" y="78" width="150" height="86" rx="18" fill="url(#ha-g)" />
        <text x="204" y="102" fontSize="10" fontWeight="700" fill="#BDF5EA" fontFamily="Manrope,sans-serif">SPENT IN MARCH</text>
        <text x="204" y="136" fontSize="28" fontWeight="800" fill="#fff" fontFamily="Manrope,sans-serif">$1,842</text>
        <rect x="204" y="147" width="122" height="6" rx="3" fill="#fff" opacity=".28" /><rect x="204" y="147" width="88" height="6" rx="3" fill="#FDE68A" />
        <g transform="translate(190 178)">
          <rect width="150" height="82" rx="16" fill="var(--surface-2)" />
          {[18, 34, 26, 48, 38, 58].map((h, i) => <rect key={i} x={14 + i * 22} y={68 - h} width="13" height={h} rx="5" fill={i === 5 ? "none" : "url(#ha-b)"} stroke={i === 5 ? "#14B8A6" : "none"} strokeWidth="2" strokeDasharray="3 3" />)}
        </g>
        {[["#10B981", "Groceries", "-$54"], ["#F97316", "Netflix", "-$13"], ["#3B82F6", "Uber", "-$12"]].map(([c, n, a], i) => (
          <g key={n} transform={`translate(190 ${276 + i * 36})`}>
            <rect width="30" height="30" rx="10" fill={c} opacity=".2" /><circle cx="15" cy="15" r="5" fill={c} />
            <text x="40" y="19" fontSize="11" fontWeight="700" fill="var(--ink)" fontFamily="Manrope,sans-serif">{n}</text>
            <text x="150" y="19" fontSize="11" fontWeight="800" fill="var(--ink)" textAnchor="end" fontFamily="Manrope,sans-serif">{a}</text>
          </g>
        ))}
      </g>
      <g className="float-b"><circle cx="408" cy="110" r="38" fill="url(#ha-c)" /><circle cx="408" cy="110" r="29" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="3" /><text x="408" y="121" fontSize="30" fontWeight="800" textAnchor="middle" fill="#B45309" fontFamily="Manrope,sans-serif">$</text></g>
      <g className="float-c"><circle cx="98" cy="170" r="26" fill="url(#ha-c)" /><circle cx="98" cy="170" r="19" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="2.5" /><text x="98" y="179" fontSize="21" fontWeight="800" textAnchor="middle" fill="#B45309" fontFamily="Manrope,sans-serif">$</text></g>
      <g className="float-c" style={{ animationDelay: "-2s" }}>
        <rect x="372" y="228" width="124" height="62" rx="18" fill="var(--surface)" stroke="var(--line)" /><circle cx="400" cy="259" r="14" fill="#D5F5E8" /><path d="M393 260l5 5 10-11" stroke="#047857" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <text x="422" y="255" fontSize="10" fontWeight="700" fill="var(--muted)" fontFamily="Manrope,sans-serif">Health score</text><text x="422" y="273" fontSize="16" fontWeight="800" fill="var(--ink)" fontFamily="Manrope,sans-serif">82 / 100</text>
      </g>
      <g className="float-b" style={{ animationDelay: "-3s" }}>
        <rect x="26" y="262" width="126" height="62" rx="18" fill="var(--surface)" stroke="var(--line)" />
        <circle cx="54" cy="293" r="14" fill="#FEF0CC" /><path d="M54 285v9l5 3" stroke="#B45309" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <text x="76" y="289" fontSize="10" fontWeight="700" fill="var(--muted)" fontFamily="Manrope,sans-serif">Netflix in</text><text x="76" y="307" fontSize="16" fontWeight="800" fill="var(--ink)" fontFamily="Manrope,sans-serif">3 days</text>
      </g>
      <g><ellipse cx="438" cy="396" rx="50" ry="9" fill="#0B1F24" opacity=".12" /><path d="M412 350h52l-6 44h-40l-6-44Z" fill="#F59E0B" /><path d="M438 350c-30-6-34-40-22-58 14 8 22 28 22 58Zm0 0c26-8 30-44 14-60-12 12-14 36-14 60Zm0 0c2-26 0-48-6-70 12 4 16 34 6 70Z" fill="#10B981" /><path d="M438 350c0-30-1-50-4-62" stroke="#047857" strokeWidth="3" fill="none" /></g>
      <g><ellipse cx="82" cy="396" rx="42" ry="8" fill="#0B1F24" opacity=".12" /><rect x="52" y="372" width="60" height="22" rx="6" fill="url(#ha-c)" /><rect x="58" y="352" width="48" height="22" rx="6" fill="url(#ha-c)" opacity=".85" /><rect x="64" y="332" width="36" height="22" rx="6" fill="url(#ha-c)" opacity=".7" /></g>
    </svg>
  );
}

const EMPTY = {
  tx: <><rect x="34" y="30" width="92" height="104" rx="14" fill="var(--surface)" stroke="var(--line)" strokeWidth="2" /><path d="M50 58h60M50 76h60M50 94h36" stroke="var(--track)" strokeWidth="8" strokeLinecap="round" /><circle cx="118" cy="118" r="26" fill="#14B8A6" /><path d="M118 106v24M106 118h24" stroke="#fff" strokeWidth="5" strokeLinecap="round" /></>,
  subs: <><circle cx="80" cy="80" r="52" fill="var(--surface-2)" /><path d="M80 48a32 32 0 1 1-30 21" stroke="#14B8A6" strokeWidth="8" fill="none" strokeLinecap="round" /><path d="M42 58l9 14 14-8" stroke="#14B8A6" strokeWidth="8" fill="none" strokeLinecap="round" strokeLinejoin="round" /><circle cx="80" cy="80" r="10" fill="#F59E0B" /></>,
  goals: <><path d="M40 128h80" stroke="var(--track)" strokeWidth="8" strokeLinecap="round" /><path d="M60 128V52" stroke="var(--ink-2)" strokeWidth="5" strokeLinecap="round" /><path d="M60 54h46l-10 14 10 14H60Z" fill="#14B8A6" /><circle cx="60" cy="48" r="6" fill="#F59E0B" /></>,
  budget: <><circle cx="80" cy="80" r="50" fill="var(--surface-2)" /><circle cx="80" cy="80" r="34" fill="none" stroke="var(--track)" strokeWidth="14" /><path d="M80 46a34 34 0 0 1 34 34" stroke="#14B8A6" strokeWidth="14" fill="none" strokeLinecap="round" /><circle cx="80" cy="80" r="8" fill="#F59E0B" /></>,
};
export function EmptyArt({ kind = "tx" }) {
  return <svg className="empty-art" viewBox="0 0 160 160" width="132" height="132" aria-hidden="true">{EMPTY[kind]}</svg>;
}
export const Empty = ({ kind, title, children, action }) => (
  <div className="empty-state"><EmptyArt kind={kind} /><h3>{title}</h3><p>{children}</p>{action}</div>
);
