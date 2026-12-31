"use client";

import { PROPHY_KIND } from "@/lib/prophylaxis";
import { formatDate } from "@/lib/format";
import type { ProphyKind } from "@/lib/types";
import type { CSSProperties, ReactNode } from "react";
import { groupSteps, type SchemaStep } from "@/lib/prophySchema";

export type { SchemaStep };
const SHORT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

/**
 * Couleur et forme par type d'action : la forme et la lettre restent lisibles
 * même sur une impression en noir et blanc.
 */
export const KIND_MARK: Record<ProphyKind, { color: string; light: string; shape: "rond" | "losange" | "triangle" | "carre" | "hexagone"; letter: string }> = {
  vaccination: { color: "#2563eb", light: "#dbeafe", shape: "rond", letter: "V" },
  deparasitage: { color: "#ea580c", light: "#ffedd5", shape: "losange", letter: "D" },
  vitamines: { color: "#ca8a04", light: "#fef9c3", shape: "triangle", letter: "Vi" },
  complement_alimentaire: { color: "#047857", light: "#d1fae5", shape: "carre", letter: "CA" },
  anticoccidien: { color: "#7c3aed", light: "#ede9fe", shape: "hexagone", letter: "AC" },
  antibiotique: { color: "#dc2626", light: "#fee2e2", shape: "carre", letter: "AB" },
  desinfection: { color: "#0891b2", light: "#cffafe", shape: "carre", letter: "H" },
  pesee: { color: "#4b5563", light: "#f3f4f6", shape: "rond", letter: "P" },
  autre: { color: "#4b5563", light: "#f3f4f6", shape: "hexagone", letter: "•" },
};

/** Pastille (SVG) d'un type d'action, centrée en (cx, cy). */
function MarkShape({ kind, cx, cy, r, done }: { kind: ProphyKind; cx: number; cy: number; r: number; done?: boolean }) {
  const m = KIND_MARK[kind];
  const fill = m.color;
  const p = (pts: [number, number][]) => pts.map(([x, y]) => `${cx + x * r},${cy + y * r}`).join(" ");
  const shape =
    m.shape === "rond" ? <circle cx={cx} cy={cy} r={r} fill={fill} />
    : m.shape === "losange" ? <polygon points={p([[0, -1.2], [1.2, 0], [0, 1.2], [-1.2, 0]])} fill={fill} />
    : m.shape === "triangle" ? <polygon points={p([[0, -1.25], [1.2, 0.9], [-1.2, 0.9]])} fill={fill} />
    : m.shape === "carre" ? <rect x={cx - r * 0.95} y={cy - r * 0.95} width={r * 1.9} height={r * 1.9} rx={r * 0.25} fill={fill} />
    : <polygon points={p([[0, -1.1], [0.95, -0.55], [0.95, 0.55], [0, 1.1], [-0.95, 0.55], [-0.95, -0.55]])} fill={fill} />;
  return (
    <g>
      {shape}
      <text x={cx} y={cy + (m.shape === "triangle" ? r * 0.45 : r * 0.36)} textAnchor="middle" fontSize={m.letter.length > 1 ? r * 0.85 : r * 1.05} fontWeight={800} fill="#fff">{m.letter}</text>
      {done && <path d={`M${cx + r * 0.5} ${cy - r * 1.1} l${r * 0.35} ${r * 0.35} l${r * 0.7} -${r * 0.75}`} stroke="#16a34a" strokeWidth={r * 0.35} fill="none" strokeLinecap="round" />}
    </g>
  );
}

export function KindBadge({ kind, size = 22, done }: { kind: ProphyKind; size?: number; done?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="shrink-0">
      <MarkShape kind={kind} cx={12} cy={12} r={9} done={done} />
    </svg>
  );
}

const pad2 = (n: number) => String(n).padStart(2, "0");
/** Frise du programme : chaque action placée à son jour, empilée quand elles se suivent de près. */
function Timeline({ steps, firstDay, startLabel }: { steps: SchemaStep[]; firstDay: number; startLabel: string }) {
  const W = 1000, L = 40, R = 30, r = 13;
  const last = Math.max(firstDay + 1, ...steps.map((s) => s.day));
  const x = (d: number) => L + ((d - firstDay) / (last - firstDay)) * (W - L - R);
  // Empilement : un même jour ou des jours trop proches montent d'un cran.
  const lanes: number[] = [];
  const placed = steps.map((s, i) => {
    const px = x(s.day);
    let lane = 0;
    while (lanes[lane] !== undefined && px - lanes[lane] < r * 2.3) lane++;
    lanes[lane] = px;
    return { s, i, px, lane };
  });
  const maxLane = Math.max(0, ...placed.map((p) => p.lane));
  const axisY = 28 + (maxLane + 1) * (r * 2.3) + 6;
  const H = axisY + 34;
  // Graduations : par semaine (court) ou par mois (long).
  const tick = last - firstDay <= 70 ? 7 : 30;
  const ticks: number[] = [];
  for (let d = firstDay; d <= last; d += tick) ticks.push(d);
  const every = Math.ceil(ticks.length / 12);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Frise du programme">
      <line x1={L - 10} x2={W - R + 10} y1={axisY} y2={axisY} stroke="#111827" strokeWidth={3} strokeLinecap="round" />
      <polygon points={`${W - R + 18},${axisY} ${W - R + 6},${axisY - 7} ${W - R + 6},${axisY + 7}`} fill="#111827" />
      {ticks.map((d) => (
        <g key={d}>
          <line x1={x(d)} x2={x(d)} y1={axisY - 5} y2={axisY + 5} stroke="#111827" strokeWidth={2} />
          {(d - firstDay) / tick % every === 0 && <text x={x(d)} y={axisY + 20} textAnchor="middle" fontSize={13} fill="#374151" fontWeight={600}>J{d}</text>}
        </g>
      ))}
      <text x={L - 10} y={axisY + 33} fontSize={11} fill="#6b7280">{startLabel}</text>
      {placed.map(({ s, i, px, lane }) => {
        const cy = axisY - 22 - lane * (r * 2.3);
        return (
          <g key={s.id}>
            <line x1={px} x2={px} y1={cy + r} y2={axisY} stroke={KIND_MARK[s.kind].color} strokeWidth={1.5} strokeDasharray="3 3" />
            <MarkShape kind={s.kind} cx={px} cy={cy} r={r} done={s.done} />
            <text x={px} y={cy - r - 4} textAnchor="middle" fontSize={11} fontWeight={700} fill="#111827">{i + 1}</text>
          </g>
        );
      })}
    </svg>
  );
}

function DateBlock({ s }: { s: SchemaStep }) {
  if (!s.dueDate) return <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-lg bg-gray-900 py-1 text-white"><span className="text-[9px] uppercase">{s.week !== undefined ? "Semaine" : "Jour"}</span><span className="text-lg font-black leading-none tabular-nums">{s.week ?? s.day}</span></div>;
  const [y, m, d] = s.dueDate.slice(0, 10).split("-").map(Number);
  return (
    <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-lg bg-gray-900 py-1 text-white">
      <span className="text-lg font-black leading-none tabular-nums">{pad2(d)}</span>
      <span className="text-[10px] font-semibold uppercase">{SHORT[m - 1]}</span>
      <span className="text-[9px] opacity-80 tabular-nums">{y} · {s.week !== undefined ? `S${s.week}` : `J${s.day}`}</span>
    </div>
  );
}

const exact: CSSProperties = { printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" };

/**
 * Programme de prophylaxie sous forme de schéma, pour le propriétaire ou l'éleveur :
 * une frise des actions, puis des étapes numérotées par semaine ou par mois, à cocher.
 */
export default function ProphySchema({ steps, startLabel, fromOne, header, footer }: { fromOne?: boolean; steps: SchemaStep[]; startLabel: string; header?: ReactNode; footer?: ReactNode }) {
  const sorted = [...steps].sort((a, b) => a.day - b.day || (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));
  const firstDay = Math.min(0, ...sorted.map((s) => s.day));
  const groups = groupSteps(sorted, firstDay, fromOne);
  const kinds = [...new Set(sorted.map((s) => s.kind))];
  let n = 0;
  return (
    <div className="text-[11px] leading-snug text-gray-900" style={exact} data-testid="prophy-schema">
      {header}
      <section className="mt-3 break-inside-avoid rounded-xl border border-gray-300 p-3">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12px] font-bold">Vue d&apos;ensemble · {sorted.length} action{sorted.length > 1 ? "s" : ""}</p>
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {kinds.map((k) => <span key={k} className="flex items-center gap-1"><KindBadge kind={k} size={16} />{PROPHY_KIND[k].label}</span>)}
          </div>
        </div>
        <Timeline steps={sorted} firstDay={firstDay} startLabel={startLabel} />
      </section>
      <p className="mt-2 text-[10px] text-gray-600">Comment lire : suivez les numéros dans l&apos;ordre. Chaque case correspond à une action ; cochez-la et notez la date quand elle est faite.</p>
      <div className="mt-2 space-y-3">
        {groups.map((g) => (
          <section key={g.key} className="break-inside-avoid">
            <div className="mb-1.5 flex items-baseline gap-2 border-b-2 border-gray-900 pb-0.5">
              <h3 className="text-[13px] font-bold capitalize">{g.title}</h3>
              {g.sub && <span className="text-[10px] text-gray-500">{g.sub}</span>}
            </div>
            <ol className="grid grid-cols-2 gap-2">
              {g.steps.map((s) => {
                n++;
                const m = KIND_MARK[s.kind];
                const how = [s.product, s.dose, s.route].filter(Boolean).join(" · ");
                return (
                  <li key={s.id} className="flex break-inside-avoid gap-2 rounded-xl border p-2" style={{ borderColor: m.color, background: m.light, ...exact }}>
                    <DateBlock s={s} />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-black" style={{ border: `2px solid ${m.color}` }}>{n}</span>
                        <KindBadge kind={s.kind} size={18} done={s.done} />
                        <span className="text-[10px] font-semibold uppercase" style={{ color: m.color }}>{PROPHY_KIND[s.kind].label}</span>
                      </p>
                      <p className="mt-0.5 text-[12px] font-bold leading-tight">{s.label}</p>
                      {how && <p className="mt-0.5">{how}</p>}
                      {s.note && <p className="mt-0.5 italic text-gray-700">{s.note}</p>}
                      <p className="mt-1.5 flex items-center gap-1.5 text-[10px]">
                        <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-sm border-2 border-gray-800 bg-white text-[10px] font-black leading-none">{s.done ? "✓" : ""}</span>
                        Fait le {s.doneDate ? <strong>{formatDate(s.doneDate)}</strong> : <span className="inline-block w-20 border-b border-gray-500">&nbsp;</span>}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
      {footer}
    </div>
  );
}
