"use client";

/** Phrases préenregistrées sous un champ : un clic les ajoute. « + » enregistre une nouvelle phrase pour toute l'équipe. */
import { useDemo } from "@/context/DemoStoreContext";
import { addPhrase, presetsOf, type PresetKind } from "@/lib/quickPresets";
import { saveQuickPreset } from "@/lib/services/normsService";
import { cn } from "@/utils";
import { useState } from "react";

export default function QuickChips({ kind, value, onChange, limit = 10 }: { kind: PresetKind; value: string; onChange: (v: string) => void; limit?: number }) {
  const { db, run, can } = useDemo();
  const [all, setAll] = useState(false);
  const [adding, setAdding] = useState(false);
  const [txt, setTxt] = useState("");
  const list = presetsOf(db, kind);
  const shown = all ? list : list.slice(0, limit);
  const custom = new Set(db.settings.quickPresets?.[kind] ?? []);
  const canAdd = can("consultations", "create") || can("exploitations", "create");
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1">
      {shown.map((p) => {
        const on = value.toLowerCase().includes(p.toLowerCase());
        return (
          <button key={p} type="button" aria-pressed={on} onClick={() => onChange(addPhrase(value, p))} title={custom.has(p) ? "Phrase ajoutée par la clinique" : undefined} className={cn("rounded-full border px-2 py-0.5 text-[11px]", on ? "border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-700 dark:bg-brand-500/15 dark:text-brand-300" : "border-gray-200 text-gray-600 hover:border-brand-300 dark:border-gray-700 dark:text-gray-400")}>
            {p}
          </button>
        );
      })}
      {list.length > limit && <button type="button" onClick={() => setAll(!all)} className="px-1 text-[11px] font-medium text-brand-600">{all ? "moins" : `+${list.length - limit}`}</button>}
      {canAdd && !adding && <button type="button" onClick={() => setAdding(true)} className="rounded-full border border-dashed border-gray-300 px-2 py-0.5 text-[11px] text-gray-500 dark:border-gray-700" aria-label="Ajouter une phrase rapide">+ phrase</button>}
      {adding && (
        <span className="inline-flex items-center gap-1">
          <input autoFocus value={txt} onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && txt.trim() && run(saveQuickPreset, { kind, text: txt }).ok) { onChange(addPhrase(value, txt.trim())); setTxt(""); setAdding(false); } if (e.key === "Escape") setAdding(false); }} placeholder="Nouvelle phrase, Entrée" aria-label="Nouvelle phrase rapide" className="h-6 w-44 rounded-full border border-gray-300 bg-transparent px-2 text-[11px] dark:border-gray-700" />
          <button type="button" onClick={() => setAdding(false)} className="text-[11px] text-gray-500">annuler</button>
        </span>
      )}
    </div>
  );
}
