import { useEffect, useState, type ReactNode } from "react";

export const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR")}\u00a0F`;
export const fdate = (d?: string) => (d ? d.slice(0, 10).split("-").reverse().join("/") : "—");
export const cx = (...a: (string | false | undefined | null)[]) => a.filter(Boolean).join(" ");

export function Card({ title, actions, children, className }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("rounded-2xl border border-gray-200 bg-white p-4 shadow-sm md:p-5", className)}>
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-base font-semibold text-ink">{title}</h2>}
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Btn({ children, onClick, kind = "primary", disabled, type = "button", small }: { children: ReactNode; onClick?: () => void; kind?: "primary" | "outline" | "ghost" | "danger"; disabled?: boolean; type?: "button" | "submit"; small?: boolean }) {
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={cx("inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition disabled:cursor-not-allowed disabled:opacity-50", small ? "px-2.5 py-1 text-xs" : "px-3.5 py-2 text-sm", kind === "primary" && "bg-brand-600 text-white hover:bg-brand-700", kind === "outline" && "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50", kind === "ghost" && "text-gray-600 hover:bg-gray-100", kind === "danger" && "border border-red-200 bg-white text-red-700 hover:bg-red-50")}>
      {children}
    </button>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="font-medium text-gray-700">{label}</span>
      {children}
      {hint && <span className="block text-xs text-gray-500">{hint}</span>}
    </label>
  );
}
export const inputCls = "h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";

export function Badge({ tone = "gray", children }: { tone?: "gray" | "green" | "amber" | "red" | "blue"; children: ReactNode }) {
  const t = { gray: "bg-gray-100 text-gray-700", green: "bg-brand-50 text-brand-700", amber: "bg-amber-50 text-amber-800", red: "bg-red-50 text-red-700", blue: "bg-sky-50 text-sky-700" }[tone];
  return <span className={cx("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", t)}>{children}</span>;
}

/** Variation sur la période précédente : flèche, %, couleur selon que la hausse est bonne ou non. */
export function Delta({ value, goodUp = true, label = "vs mois précédent", light }: { value: number | null; goodUp?: boolean; label?: string; light?: boolean }) {
  if (value === null) return <span className={cx("text-xs", light ? "text-cream/60" : "text-gray-400")}>{label === "vs mois précédent" ? "pas de base de comparaison" : label}</span>;
  const good = value === 0 ? null : value > 0 === goodUp;
  return (
    <span className={cx("inline-flex items-center gap-1 text-xs", light ? "text-cream/70" : "text-gray-500")}>
      <span className={cx("inline-flex items-center rounded-full px-1.5 py-0.5 font-semibold tabular-nums", good === null ? (light ? "bg-white/10 text-cream" : "bg-gray-100 text-gray-600") : good ? (light ? "bg-lime text-ink" : "bg-emerald-50 text-emerald-700") : "bg-red-50 text-red-700")}>
        {value > 0 ? "▲" : value < 0 ? "▼" : "="} {value > 0 ? "+" : ""}{value} %
      </span>
      {label}
    </span>
  );
}

/** Petite courbe de tendance. */
export function Spark({ data, light }: { data: number[]; light?: boolean }) {
  if (data.length < 2) return null;
  const max = Math.max(...data), min = Math.min(...data);
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * 100},${28 - ((v - min) / (max - min || 1)) * 24}`).join(" ");
  return <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="h-8 w-24" aria-hidden><polyline points={pts} fill="none" stroke={light ? "#dedf69" : "#1f3a52"} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" /></svg>;
}

export function Kpi({ label, value, sub, tone, icon, delta, goodUp, spark, featured }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "red" | "amber"; icon?: ReactNode; delta?: number | null; goodUp?: boolean; spark?: number[]; featured?: boolean }) {
  return (
    <div className={cx("@container flex min-w-0 flex-col justify-between gap-2 rounded-2xl p-4 shadow-sm", featured ? "bg-ink text-cream" : "border border-gray-200 bg-white")}>
      <div className="flex items-start justify-between gap-2">
        <p className={cx("text-xs font-medium", featured ? "text-cream/70" : "text-gray-500")}>{label}</p>
        {icon && <span className={cx("flex size-9 shrink-0 items-center justify-center rounded-xl [&>svg]:size-[18px]", featured ? "bg-lime text-ink" : "bg-brand-50 text-brand-600")}>{icon}</span>}
      </div>
      <div className="flex items-end justify-between gap-2">
        <p className={cx("min-w-0 truncate text-[clamp(1.05rem,9cqi,1.6rem)] leading-tight font-semibold tabular-nums", featured ? "text-lime" : "text-ink", tone === "red" && "text-red-700", tone === "amber" && "text-amber-700")}>{value}</p>
        {spark && <Spark data={spark} light={featured} />}
      </div>
      {delta !== undefined ? <Delta value={delta} goodUp={goodUp} light={featured} /> : null}
      {sub && <p className={cx("text-xs", featured ? "text-cream/60" : "text-gray-500")}>{sub}</p>}
    </div>
  );
}

/** Courbe en aire, lissée, avec repères et infobulle au survol. Une ou deux séries. */
export function AreaChart({ labels, series, height = 220, format = (n: number) => n.toLocaleString("fr-FR") }: { labels: string[]; series: { name: string; data: number[]; color?: string }[]; height?: number; format?: (n: number) => string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640, H = height, P = { l: 44, r: 26, t: 14, b: 26 };
  const max = Math.max(1, ...series.flatMap((s) => s.data));
  const nice = (() => { const e = Math.pow(10, Math.floor(Math.log10(max))); const f = max / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e; })();
  const x = (i: number) => P.l + (labels.length < 2 ? 0 : (i / (labels.length - 1)) * (W - P.l - P.r));
  const y = (v: number) => H - P.b - (v / nice) * (H - P.t - P.b);
  const path = (d: number[]) => d.map((v, i) => {
    if (i === 0) return `M${x(0)},${y(v)}`;
    const x0 = x(i - 1), x1 = x(i), cxm = (x0 + x1) / 2;
    return `C${cxm},${y(d[i - 1]!)} ${cxm},${y(v)} ${x1},${y(v)}`;
  }).join(" ");
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * nice);
  const short = (n: number) => (n >= 1e6 ? `${Math.round(n / 1e5) / 10} M` : n >= 1e3 ? `${Math.round(n / 100) / 10} k` : String(Math.round(n)));
  const COLORS = ["#1f3a52", "#a7a83a"];
  return (
    <div className="-mx-1 overflow-x-auto px-1"><div className="relative min-w-[520px]">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={series.map((s) => `${s.name} : ${s.data.map((v, i) => `${labels[i]} ${format(v)}`).join(", ")}`).join(" ; ")} onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => { const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W; const i = Math.round(((px - P.l) / (W - P.l - P.r)) * (labels.length - 1)); setHover(Math.max(0, Math.min(labels.length - 1, i))); }}>
        <defs>{series.map((s, k) => <linearGradient key={k} id={`ag-${k}`} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={s.color ?? COLORS[k]} stopOpacity="0.28" /><stop offset="100%" stopColor={s.color ?? COLORS[k]} stopOpacity="0.02" /></linearGradient>)}</defs>
        {ticks.map((v) => <g key={v}><line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke="#e7e5df" /><text x={P.l - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#8a8f96">{short(v)}</text></g>)}
        {labels.map((l, i) => (labels.length <= 12 || i % 2 === 0) && <text key={l + i} x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fill="#8a8f96">{l}</text>)}
        {series.map((s, k) => (
          <g key={s.name}>
            <path d={`${path(s.data)} L${x(s.data.length - 1)},${H - P.b} L${x(0)},${H - P.b} Z`} fill={`url(#ag-${k})`} />
            <path d={path(s.data)} fill="none" stroke={s.color ?? COLORS[k]} strokeWidth="2.5" strokeLinecap="round" />
          </g>
        ))}
        {hover !== null && <g><line x1={x(hover)} x2={x(hover)} y1={P.t} y2={H - P.b} stroke="#0e1822" strokeDasharray="3 3" strokeOpacity="0.4" />{series.map((s, k) => <circle key={k} cx={x(hover)} cy={y(s.data[hover]!)} r="4.5" fill="#fff" stroke={s.color ?? COLORS[k]} strokeWidth="2.5" />)}</g>}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-1 rounded-xl bg-ink px-3 py-2 text-xs text-cream shadow-lg" style={{ left: `clamp(0px, calc(${(x(hover) / W) * 100}% - 70px), calc(100% - 150px))` }}>
          <p className="font-semibold text-lime">{labels[hover]}</p>
          {series.map((s, k) => <p key={k} className="tabular-nums"><span className="me-1 inline-block size-2 rounded-full" style={{ background: s.color ?? (k ? "#dedf69" : "#f0eae5") }} />{s.name} : {format(s.data[hover]!)}</p>)}
        </div>
      )}
      {series.length > 1 && <div className="mt-1 flex flex-wrap gap-4 text-xs text-gray-600">{series.map((s, k) => <span key={s.name} className="inline-flex items-center gap-1.5"><span className="inline-block h-1 w-4 rounded-full" style={{ background: s.color ?? COLORS[k] }} />{s.name}</span>)}</div>}
    </div></div>
  );
}

const DONUT = ["#0e1822", "#a7a83a", "#4f7a96", "#c9c3b8", "#2f7f7a", "#d98c5f"];
/** Anneau de répartition avec total au centre et légende. */
export function Donut({ data, total, unit = "", format = (n: number) => n.toLocaleString("fr-FR") }: { data: { label: string; value: number }[]; total?: ReactNode; unit?: string; format?: (n: number) => string }) {
  const sum = data.reduce((s, d) => s + d.value, 0) || 1;
  let acc = 0;
  const R = 52, C = 2 * Math.PI * R;
  return (
    <div className="flex flex-wrap items-center gap-5">
      <svg viewBox="0 0 140 140" className="size-36 shrink-0" role="img" aria-label={data.map((d) => `${d.label} : ${format(d.value)}${unit}`).join(", ")}>
        <circle cx="70" cy="70" r={R} fill="none" stroke="#efece6" strokeWidth="18" />
        {data.map((d, i) => { const len = (d.value / sum) * C; const el = <circle key={d.label} cx="70" cy="70" r={R} fill="none" stroke={DONUT[i % DONUT.length]} strokeWidth="18" strokeDasharray={`${Math.max(0, len - 2)} ${C}`} strokeDashoffset={-acc} transform="rotate(-90 70 70)" />; acc += len; return el; })}
        <text x="70" y="64" textAnchor="middle" fontSize="11" fill="#8a8f96">Total</text>
        <text x="70" y="84" textAnchor="middle" fontSize="18" fontWeight="600" fill="#0e1822">{total ?? format(sum)}</text>
      </svg>
      <ul className="min-w-0 flex-1 space-y-1.5 text-sm">
        {data.map((d, i) => (
          <li key={d.label} className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: DONUT[i % DONUT.length] }} />
            <span className="min-w-0 flex-1 truncate text-gray-700">{d.label}</span>
            <span className="tabular-nums text-gray-500">{format(d.value)}{unit} · {Math.round((d.value / sum) * 100)} %</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Barre de progression avec libellé et valeur. */
export function Meter({ label, value, max = 100, suffix = " %", tone = "brand", hint }: { label: ReactNode; value: number; max?: number; suffix?: string; tone?: "brand" | "lime" | "red" | "amber"; hint?: ReactNode }) {
  const w = Math.max(0, Math.min(100, (value / (max || 1)) * 100));
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-2 text-sm"><span className="min-w-0 truncate text-gray-700">{label}</span><span className="shrink-0 tabular-nums font-medium text-ink">{value.toLocaleString("fr-FR")}{suffix}</span></div>
      <div className="h-2 rounded-full bg-gray-100"><div className={cx("h-2 rounded-full", tone === "brand" && "bg-brand-500", tone === "lime" && "bg-[#a7a83a]", tone === "red" && "bg-red-500", tone === "amber" && "bg-amber-500")} style={{ width: `${w}%` }} /></div>
      {hint && <p className="mt-0.5 text-[11px] text-gray-500">{hint}</p>}
    </div>
  );
}

/** Icônes au trait (une graisse). */
export const Icon = {
  wrench: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 6.5a4 4 0 0 1 5-3.9l-2.6 2.6 1.9 1.9 2.6-2.6a4 4 0 0 1-5.3 4.9L8 17.500a2 2 0 1 1-2.900-2.900l8.100-8.100z" /></svg>,
  toggle: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="10" rx="5" /><circle cx="17" cy="12" r="2.5" /></svg>,
  chat: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16v11H9l-5 4z" /><path d="m9 11 2 2 4-4" /></svg>,
  home: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></svg>,
  clinic: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 21V8l8-5 8 5v13" /><path d="M9 21v-5h6v5M12 8v5M9.5 10.5h5" /></svg>,
  trial: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16v12H8l-4 4z" /><path d="M8 9h8M8 12h5" /></svg>,
  key: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="15" r="4" /><path d="m11 12 9-9M16 7l3 3M14 9l2 2" /></svg>,
  wallet: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="6" width="18" height="14" rx="2" /><path d="M16 13h2M3 10h18M6 6l9-3 2 3" /></svg>,
  chart: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20V4M4 20h16" /><path d="m7 15 4-4 3 3 5-6" /></svg>,
  pulse: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12h4l2-5 4 10 2-5h6" /></svg>,
  ad: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 10v4l11 5V5zM15 9a3 3 0 0 1 0 6M7 14l1 5h3l-1-4" /></svg>,
  plan: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="7" height="7" rx="1.5" /><rect x="14" y="4" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>,
  team: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" /></svg>,
  log: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5M9 12h7M9 16h7" /></svg>,
  bell: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0" /></svg>,
  search: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>,
  users: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>,
  logout: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" /></svg>,
};

export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:p-8" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cx("w-full rounded-2xl bg-white shadow-xl", wide ? "max-w-3xl" : "max-w-lg")}>
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3">
          <h3 className="font-semibold text-ink">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Fermer" className="rounded-full px-2 text-xl leading-none text-gray-400 hover:text-gray-700">×</button>
        </div>
        <div className="space-y-3 px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-gray-100 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

/** Histogramme simple (une série). */
export function Bars({ data, unit = "" }: { data: { label: string; value: number }[]; unit?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex h-40 items-end gap-2" role="img" aria-label={data.map((d) => `${d.label} : ${d.value}${unit}`).join(", ")}>
      {data.map((d) => (
        <div key={d.label} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
          <span className="text-[11px] tabular-nums text-gray-600">{d.value.toLocaleString("fr-FR")}</span>
          <div className="w-full rounded-t-md bg-brand-500" style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value ? 2 : 0 }} />
          <span className="truncate text-[11px] text-gray-500">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

export function Table<T>({ rows, cols, empty = "Rien pour l'instant.", onRow }: { rows: T[]; cols: { h: string; r: (x: T) => ReactNode; right?: boolean }[]; empty?: string; onRow?: (x: T) => void }) {
  if (!rows.length) return <p className="py-4 text-sm text-gray-500">{empty}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200 text-left text-xs uppercase tracking-wide text-gray-500">
            {cols.map((c) => <th key={c.h} className={cx("px-2 py-2 font-medium", c.right && "text-right")}>{c.h}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((x, i) => (
            <tr key={i} onClick={onRow ? () => onRow(x) : undefined} className={cx("border-b border-gray-100 last:border-0", onRow && "cursor-pointer hover:bg-gray-50")}>
              {cols.map((c) => <td key={c.h} className={cx("px-2 py-2.5 align-top", c.right && "text-right tabular-nums")}>{c.r(x)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const monthLabel = (m: string) => new Date(`${m}-15T00:00:00Z`).toLocaleDateString("fr-FR", { month: "short", year: "2-digit", timeZone: "UTC" });

/** Télécharger un fichier : par la capacité « downloads » quand la page est publiée sur claude.ai, sinon par un lien. */
export async function saveFile(blob: Blob, filename: string) {
  const host = (globalThis as { claude?: { use?: (n: string) => Promise<unknown> } }).claude;
  try {
    const d = host?.use ? ((await host.use("downloads")) as { save: (r: { filename: string; data: Blob }) => Promise<unknown> } | null) : null;
    if (d) return void (await d.save({ filename, data: blob }));
  } catch {
    /* refusé ou indisponible : lien classique */
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
}
