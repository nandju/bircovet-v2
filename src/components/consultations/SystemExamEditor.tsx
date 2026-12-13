"use client";

import { examSystems, FAMILY_LABEL, speciesFamily, type ExamSystem } from "@/lib/systemExam";
import type { SystemExamEntry } from "@/lib/types";
import { cn } from "@/utils";
import PhotoStrip from "@/components/common/PhotoStrip";

/** Examen systématique appareil par appareil : « Normal » en un clic, anomalies cochées sinon. */
export default function SystemExamEditor({ species, value, onChange, systems: given, normalLabel = "Normal", photos }: { species?: string; value?: SystemExamEntry[]; onChange: (v: SystemExamEntry[]) => void; systems?: ExamSystem[]; normalLabel?: string; /** Photos par lésion (autopsie) : nombre maximal par organe et base des noms de fichiers. */ photos?: { max: number; base: string } }) {
  const systems = given ?? examSystems(species);
  const list = value ?? [];
  const get = (k: string) => list.find((e) => e.key === k);
  const put = (k: string, patch: Partial<SystemExamEntry> | null) => {
    const rest = list.filter((e) => e.key !== k);
    if (!patch) return onChange(rest);
    const cur = get(k) ?? { key: k, chips: [] };
    onChange([...rest, { ...cur, ...patch }].sort((a, b) => systems.findIndex((s) => s.key === a.key) - systems.findIndex((s) => s.key === b.key)));
  };
  const untouched = systems.filter((s) => !get(s.key));
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-theme-xs text-gray-500">Grille {FAMILY_LABEL[speciesFamily(species)]} · {list.length}/{systems.length} {given ? "organes vus" : "appareils vus"} · grille à valider par le vétérinaire responsable</p>
        {untouched.length > 0 && <button title={`Marquer « ${normalLabel} » tout ce qui n'est pas noté`} type="button" onClick={() => onChange([...list, ...untouched.map((s) => ({ key: s.key, normal: true, chips: [] }))])} className="rounded-full border border-success-300 px-2.5 py-1 text-theme-xs font-medium text-success-700 hover:bg-success-50 dark:border-success-500/40 dark:text-success-400">{given ? "Le reste sans lésion" : "Le reste est normal"}</button>}
      </div>
      <div className="divide-y divide-gray-100 rounded-xl border border-gray-200 dark:divide-gray-800 dark:border-gray-700">
        {systems.map((s) => {
          const e = get(s.key);
          const abnormal = !!e && !e.normal;
          // Passer un organe à « Normal » retire ses photos de lésion.
          return (
            <div key={s.key} className={cn("p-2.5", abnormal && "bg-warning-25 dark:bg-warning-500/5")}>
              <div className="flex flex-wrap items-center gap-2">
                <p className="min-w-40 flex-1 text-sm font-medium text-gray-800 dark:text-white/90">{s.label}{s.look && <span className="block text-[11px] font-normal text-gray-500">{s.look}</span>}</p>
                <div className="flex gap-1" role="group" aria-label={s.label}>
                  <button type="button" aria-pressed={!!e?.normal} onClick={() => put(s.key, e?.normal ? null : { normal: true, chips: [], note: undefined, photos: undefined })} className={cn("rounded-full border px-2.5 py-1 text-theme-xs font-medium", e?.normal ? "border-success-500 bg-success-500 text-white" : "border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-400")}>{normalLabel}</button>
                  <button type="button" aria-pressed={abnormal} onClick={() => put(s.key, abnormal ? null : { normal: false })} className={cn("rounded-full border px-2.5 py-1 text-theme-xs font-medium", abnormal ? "border-warning-500 bg-warning-500 text-white" : "border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-400")}>Anomalie</button>
                </div>
              </div>
              {abnormal && (
                <div className="mt-2 space-y-1.5">
                  <div className="flex flex-wrap gap-1">
                    {s.chips.map((c) => {
                      const on = e.chips.includes(c);
                      return <button key={c} type="button" aria-pressed={on} onClick={() => put(s.key, { chips: on ? e.chips.filter((x) => x !== c) : [...e.chips, c] })} className={cn("rounded-full border px-2 py-0.5 text-theme-xs", on ? "border-warning-500 bg-warning-100 text-warning-800 dark:bg-warning-500/20 dark:text-warning-300" : "border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-400")}>{c}</button>;
                    })}
                  </div>
                  <input value={e.note ?? ""} onChange={(x) => put(s.key, { note: x.target.value })} placeholder="Précisions (localisation, intensité, côté…)" aria-label={`Précisions ${s.label}`} className="h-9 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:text-white/90" />
                  {photos && <PhotoStrip label={`Photos : ${s.label}`} max={photos.max} downloadName={`${photos.base} ${s.label}`} photos={e.photos ?? []} onChange={(x) => put(s.key, { photos: x.length ? x : undefined })} />}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
