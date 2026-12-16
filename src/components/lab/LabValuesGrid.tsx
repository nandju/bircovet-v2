"use client";

import { fmtLab, interpretLab, LAB_PARAMS, LAB_REFS, readLab, refText, type LabEntry, type LabSection, type LabSpecies } from "@/lib/labRefs";
import { cn } from "@/utils";
import { useMemo, useState } from "react";
import DecimalInput from "@/components/form/input/DecimalInput";

export type LabValues = Record<string, LabEntry>;
type Raw = Record<string, { text: string; unit?: string }>;

const SECTION_LABEL: Record<LabSection, string> = { hemato: "Hématologie (numération et formule)", biochimie: "Biochimie" };
const FLAG_STYLE = { bas: "bg-blue-light-50 text-blue-light-700 dark:bg-blue-light-500/15 dark:text-blue-light-300", haut: "bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300", normal: "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300", sans_reference: "bg-gray-100 text-gray-500 dark:bg-white/5" } as const;
const FLAG_TEXT = { bas: "Bas", haut: "Haut", normal: "Normal", sans_reference: "Pas de norme" } as const;

export const toRaw = (v: LabValues): Raw => Object.fromEntries(Object.entries(v).map(([k, e]) => [k, { text: String(e.value).replace(".", ","), unit: e.unit }]));
export const fromRaw = (r: Raw): LabValues => {
  const out: LabValues = {};
  for (const [k, e] of Object.entries(r)) {
    const n = parseFloat(e.text.replace(/\s/g, "").replace(",", "."));
    if (e.text.trim() && Number.isFinite(n)) out[k] = { value: n, unit: e.unit };
  }
  return out;
};

/**
 * Saisie des valeurs d'un bulletin : une ligne par paramètre, unité au choix (celle du bulletin),
 * norme de l'espèce, repère bas / normal / haut en direct, puis pistes d'interprétation.
 */
export default function LabValuesGrid({ species, raw, onChange, labRefs, onLabRefs }: { species: LabSpecies | null; raw: Raw; onChange: (r: Raw) => void; labRefs?: Record<string, [number, number]>; onLabRefs?: (r: Record<string, [number, number]>) => void }) {
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<Record<LabSection, boolean>>({ hemato: true, biochimie: true });
  const [refsOpen, setRefsOpen] = useState(false);
  const values = fromRaw(raw);
  const valuesKey = JSON.stringify(values);
  const labRefsKey = JSON.stringify(labRefs);
  const readings = useMemo(() => readLab(species, values, labRefs), [species, valuesKey, labRefsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const notes = useMemo(() => interpretLab(species, readings), [species, readings]);
  const refs = species ? LAB_REFS[species] : {};
  const shown = (key: string) => all || !!refs[key] || !!raw[key]?.text;
  const counts = { haut: readings.filter((r) => r.flag === "haut").length, bas: readings.filter((r) => r.flag === "bas").length };
  return (
    <div className="space-y-3" data-testid="lab-grid">
      <div className="flex flex-wrap items-center gap-3 text-theme-xs text-gray-600 dark:text-gray-400">
        <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} className="size-4 accent-brand-500" />Afficher aussi les paramètres sans norme pour cette espèce</label>
        {onLabRefs && <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={refsOpen} onChange={(e) => setRefsOpen(e.target.checked)} className="size-4 accent-brand-500" />Le bulletin donne ses propres normes</label>}
        {!!readings.length && <span className="ms-auto font-medium">{readings.length} valeur(s) · <span className="text-error-600">{counts.haut} haute(s)</span> · <span className="text-blue-light-700">{counts.bas} basse(s)</span></span>}
      </div>
      {(["hemato", "biochimie"] as LabSection[]).map((sec) => {
        const params = LAB_PARAMS.filter((p) => p.section === sec && shown(p.key));
        if (!params.length) return null;
        return (
          <section key={sec} className="rounded-2xl border border-gray-200 dark:border-gray-800">
            <button type="button" onClick={() => setOpen({ ...open, [sec]: !open[sec] })} aria-expanded={open[sec]} className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm font-semibold text-gray-800 dark:text-white/90">
              {SECTION_LABEL[sec]}<span className="text-gray-400">{open[sec] ? "▾" : "▸"}</span>
            </button>
            {open[sec] && (
              <div className="divide-y divide-gray-100 border-t border-gray-100 dark:divide-gray-800 dark:border-gray-800">
                {params.map((p) => {
                  const e = raw[p.key] ?? { text: "" };
                  const units = [p.unit, ...(p.alt ?? []).map((a) => a.unit), ...(p.differential ? ["%"] : [])].filter((u, i, a) => a.indexOf(u) === i);
                  const r = readings.find((x) => x.key === p.key);
                  const labR = labRefs?.[p.key];
                  return (
                    <div key={p.key} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 px-3 py-2 sm:grid-cols-[minmax(0,1.4fr)_9rem_7rem_minmax(0,1fr)_auto]">
                      <span className="min-w-0 text-theme-sm text-gray-800 dark:text-gray-200">{p.label}</span>
                      <DecimalInput aria-label={p.label} inputMode="decimal" value={e.text} onChange={(ev) => onChange({ ...raw, [p.key]: { text: ev.target.value, unit: e.unit } })} className="h-9 w-full rounded-lg border border-gray-300 bg-transparent px-2 text-sm tabular-nums dark:border-gray-700" placeholder="—" />
                      {units.length > 1 || units[0] ? (
                        <select aria-label={`Unité ${p.short}`} value={e.unit ?? p.unit} onChange={(ev) => onChange({ ...raw, [p.key]: { text: e.text, unit: ev.target.value === p.unit ? undefined : ev.target.value } })} className="h-9 rounded-lg border border-gray-300 bg-transparent px-1.5 text-theme-xs dark:border-gray-700">
                          {units.map((u) => <option key={u} value={u}>{u || "—"}</option>)}
                        </select>
                      ) : <span />}
                      <span className="text-theme-xs text-gray-500 tabular-nums">
                        {labR ? <>Labo : {refText(p.key, labR)}</> : refs[p.key] ? <>Norme : {refText(p.key, refs[p.key])}</> : "Pas de norme publiée retenue"} {p.unit}
                        {refsOpen && onLabRefs && (
                          <span className="mt-1 flex items-center gap-1">
                            <DecimalInput aria-label={`Norme labo basse ${p.short}`} inputMode="decimal" defaultValue={labR?.[0] ?? ""} onBlur={(ev) => { const lo = parseFloat(ev.target.value.replace(",", ".")); const hi = labR?.[1]; const n = { ...(labRefs ?? {}) }; if (Number.isFinite(lo) && hi != null) n[p.key] = [lo, hi]; else if (Number.isFinite(lo)) n[p.key] = [lo, lo]; else delete n[p.key]; onLabRefs(n); }} className="h-7 w-16 rounded border border-gray-300 bg-transparent px-1 text-theme-xs dark:border-gray-700" placeholder="min" />
                            <DecimalInput aria-label={`Norme labo haute ${p.short}`} inputMode="decimal" defaultValue={labR?.[1] ?? ""} onBlur={(ev) => { const hi = parseFloat(ev.target.value.replace(",", ".")); const lo = labR?.[0]; const n = { ...(labRefs ?? {}) }; if (Number.isFinite(hi) && lo != null) n[p.key] = [lo, hi]; else if (Number.isFinite(hi)) n[p.key] = [0, hi]; else delete n[p.key]; onLabRefs(n); }} className="h-7 w-16 rounded border border-gray-300 bg-transparent px-1 text-theme-xs dark:border-gray-700" placeholder="max" />
                          </span>
                        )}
                      </span>
                      {r ? (
                        <span className={cn("justify-self-end rounded-full px-2 py-0.5 text-theme-xs font-medium whitespace-nowrap", FLAG_STYLE[r.flag])} title={e.unit && e.unit !== p.unit ? `${fmtLab(r.value, (p.decimals ?? 0) + 1)} ${p.unit}` : undefined}>
                          {FLAG_TEXT[r.flag]}{e.unit && e.unit !== p.unit ? ` · ${fmtLab(r.value, (p.decimals ?? 0) + 1)} ${p.unit}` : ""}
                        </span>
                      ) : <span />}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
      {!!notes.length && (
        <div className="rounded-2xl border border-warning-200 bg-warning-50/60 p-3 dark:border-warning-500/30 dark:bg-warning-500/10" data-testid="lab-interpretation">
          <p className="text-sm font-semibold text-gray-800 dark:text-white/90">Pistes d&apos;interprétation (indicatives, à valider)</p>
          <ul className="mt-1.5 list-disc space-y-1 ps-5 text-theme-sm text-gray-700 dark:text-gray-300">{notes.map((n) => <li key={n}>{n}</li>)}</ul>
          <p className="mt-2 text-theme-xs text-gray-500">À rapprocher de l&apos;examen clinique, de l&apos;âge, de l&apos;état d&apos;hydratation et des normes du laboratoire, qui priment sur celles de Cliva.</p>
        </div>
      )}
    </div>
  );
}
