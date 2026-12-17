"use client";

import { useDemo } from "@/context/DemoStoreContext";
import { nacKind, nacKindsFor } from "@/lib/nacGuide";
import { updatePatient } from "@/lib/services/patientsService";
import type { Patient } from "@/lib/types";
import { useState } from "react";

/** NAC et oiseaux : espèce précise, puis les points essentiels à ne pas oublier pendant la consultation. */
export default function NacChecklist({ patient }: { patient?: Patient }) {
  const { run } = useDemo();
  const [done, setDone] = useState<string[]>([]);
  if (!patient) return null;
  const kinds = nacKindsFor(patient.species);
  if (!kinds.length) return null;
  const k = nacKind(patient.nacKind);
  const toggle = (x: string) => setDone((d) => (d.includes(x) ? d.filter((y) => y !== x) : [...d, x]));
  const item = (x: string) => (
    <label key={x} className="flex items-start gap-2 text-theme-sm text-gray-700 dark:text-gray-300">
      <input type="checkbox" className="mt-1" checked={done.includes(x)} onChange={() => toggle(x)} />
      <span className={done.includes(x) ? "text-gray-400 line-through" : ""}>{x}</span>
    </label>
  );
  return (
    <div data-testid="nac-checklist" className="rounded-2xl border border-brand-200 bg-brand-50/40 p-3 dark:border-brand-500/30 dark:bg-brand-500/5">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-semibold text-gray-800 dark:text-white/90">Points essentiels · {k ? k.label : patient.species}</p>
        <select aria-label="Espèce précise" className="ms-auto h-8 rounded-lg border border-gray-300 bg-white px-2 text-theme-xs dark:border-gray-700 dark:bg-gray-900" value={patient.nacKind ?? ""} onChange={(e) => run(updatePatient, { id: patient.id, patch: { nacKind: e.target.value || undefined } })}>
          <option value="">Préciser l&apos;espèce…</option>
          {kinds.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
        </select>
      </div>
      {k ? (
        <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <p className="mb-1 text-theme-xs font-semibold uppercase tracking-wide text-gray-500">À demander au propriétaire</p>
            <div className="space-y-1">{k.history.map(item)}</div>
          </div>
          <div>
            <p className="mb-1 text-theme-xs font-semibold uppercase tracking-wide text-gray-500">À examiner</p>
            <div className="space-y-1">{k.exam.map(item)}</div>
          </div>
          {k.measures && <p className="text-theme-xs text-gray-500 md:col-span-2">Mensurations et poids : dans « 1. Constantes », pour ne les noter qu&apos;une fois.</p>}
          <p className="text-[11px] text-gray-500 md:col-span-2">À valider par le vétérinaire. Source : <a className="text-brand-600 hover:underline" href={k.source.url} target="_blank" rel="noopener noreferrer">{k.source.label} ↗</a></p>
        </div>
      ) : (
        <p className="mt-1 text-theme-xs text-gray-500">Précisez l&apos;espèce (perroquet, tortue, hérisson…) : Cliva affiche ce qu&apos;il faut demander et examiner pour elle.</p>
      )}
    </div>
  );
}
