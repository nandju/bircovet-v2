"use client";

import { REPRO_SOURCES, type ReproSource } from "@/lib/reproGuide";
import { STAGE_LABEL, type ReproStage } from "@/lib/reproCase";
import { cn } from "@/utils";

export function Points({ list }: { list: { ok: boolean | null; text: string }[] }) {
  return (
    <ul className="space-y-1.5 text-theme-sm" data-testid="repro-ready">
      {list.map((x) => (
        <li key={x.text} className="flex items-start gap-2">
          <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", x.ok === true ? "bg-success-500" : x.ok === false ? "bg-error-500" : "bg-gray-300")} />
          <span className={x.ok === false ? "font-medium text-error-700 dark:text-error-400" : ""}>{x.text}</span>
        </li>
      ))}
    </ul>
  );
}

const TONE: Record<ReproStage, string> = {
  prevu: "bg-gray-100 text-gray-700", saillie: "bg-warning-50 text-warning-700", vide: "bg-gray-100 text-gray-700", gestation: "bg-success-50 text-success-700",
  mise_bas: "bg-error-50 text-error-700", suites: "bg-brand-50 text-brand-700", termine: "bg-gray-100 text-gray-600", annule: "bg-gray-100 text-gray-600",
};
export const StageBadge = ({ stage }: { stage: ReproStage }) => <span className={cn("inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium", TONE[stage])}>{STAGE_LABEL[stage]}</span>;

export function Src({ k }: { k: ReproSource }) {
  const s = REPRO_SOURCES[k];
  return s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-[11px] text-gray-500 underline">{s.label}</a> : <span className="text-[11px] text-gray-500">{s.label}</span>;
}
