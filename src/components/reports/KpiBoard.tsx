"use client";

import { formatXOF } from "@/lib/format";
import { highlights, type Kpi } from "@/lib/periodKpis";
import { cn } from "@/utils";

const val = (k: Kpi, v: number) => (k.money ? formatXOF(v) : Math.round(v).toLocaleString("fr-FR"));

/** Tuile d'indicateur : valeur, flèche et variation colorées (vert = bonne nouvelle, rouge = à surveiller). */
export function KpiTile({ k, print }: { k: Kpi; print?: boolean }) {
  const up = k.value > k.prev;
  const flat = k.value === k.prev;
  const good = flat ? null : up === k.upIsGood;
  const tone = good == null ? "text-gray-500" : good ? "text-success-700 dark:text-success-400" : "text-error-700 dark:text-error-400";
  const bg = good == null ? "border-gray-200 dark:border-gray-800" : good ? "border-success-200 bg-success-25 dark:border-success-500/30 dark:bg-success-500/5" : "border-error-200 bg-error-25 dark:border-error-500/30 dark:bg-error-500/5";
  return (
    <div className={cn("cliva-fit rounded-xl border", print ? "p-1.5" : "p-3", bg)}>
      <p className={cn("text-gray-500", print ? "text-[9px]" : "text-theme-xs")}>{k.label}</p>
      <p className={cn("font-semibold tabular-nums text-gray-900 dark:text-white", print ? "text-[12px]" : "text-lg")}>{val(k, k.value)}</p>
      <p className={cn("tabular-nums", tone, print ? "text-[9px]" : "text-theme-xs font-medium")}>
        {flat ? "= stable" : `${up ? "▲" : "▼"} ${k.pct == null ? "nouveau" : `${k.pct > 0 ? "+" : ""}${String(k.pct).replace(".", ",")} %`}`}
        <span className="text-gray-500"> · avant {val(k, k.prev)}</span>
      </p>
    </div>
  );
}

/** Indicateurs de la période et points marquants. */
export default function KpiBoard({ kpis, prevLabel, vs, print }: { kpis: Kpi[]; prevLabel: string; vs?: string; print?: boolean }) {
  const hl = highlights(kpis, prevLabel, vs);
  return (
    <div className="space-y-3" data-testid="kpi-board">
      <div className={cn("grid gap-2", print ? "grid-cols-5" : "grid-cols-2 sm:grid-cols-3 xl:grid-cols-5")}>
        {kpis.map((k) => <KpiTile key={k.key} k={k} print={print} />)}
      </div>
      {hl.length > 0 && (
        <div className={cn("rounded-xl border border-gray-200 dark:border-gray-800", print ? "p-1.5 text-[10px]" : "p-3 text-theme-sm")}>
          <p className="mb-1 font-semibold text-gray-800 dark:text-white/90">Points marquants</p>
          <ul className="space-y-0.5">
            {hl.map((h, i) => <li key={i} className={h.tone === "good" ? "text-success-700 dark:text-success-400" : h.tone === "bad" ? "text-error-700 dark:text-error-400" : "text-gray-700"}>{h.tone === "good" ? "▲ " : h.tone === "bad" ? "▼ " : "• "}{h.text}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}
