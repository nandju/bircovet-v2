"use client";

import AppModal from "@/components/common/AppModal";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { PROTOCOL_MODELS } from "@/lib/protocolModels";
import { PROTOCOL_CATS } from "@/lib/protocols";
import { importProtocolModels } from "@/lib/services/protocolsService";
import { cn } from "@/utils";
import { useMemo, useState } from "react";

/** Bibliothèque de fiches modèles : préparation des visites d'élevage, soins, hygiène. Importées en brouillon. */
export default function ProtocolModelsModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { db, run } = useDemo();
  const [sp, setSp] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const have = useMemo(() => new Set((db.protocols ?? []).map((p) => p.modelKey).filter(Boolean)), [db.protocols]);
  const species = useMemo(() => [...new Set(PROTOCOL_MODELS.flatMap((m) => m.species))].sort((a, b) => a.localeCompare(b, "fr")), []);
  const list = PROTOCOL_MODELS.filter((m) => !sp || !m.species.length || m.species.includes(sp));
  const toggle = (k: string) => setPicked((x) => (x.includes(k) ? x.filter((y) => y !== k) : [...x, k]));
  const save = () => {
    if (run(importProtocolModels, { keys: picked }).ok) {
      setPicked([]);
      onClose();
    }
  };
  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title="Fiches modèles"
      description="Préparation des visites d'élevage, fiches de soins et d'hygiène, rédigées pour Cliva. Elles arrivent en brouillon : relisez-les et validez-les avant usage. Aucune posologie : les doses viennent de l'ordonnance."
      footer={
        <>
          <Button size="sm" variant="outline" onClick={() => setPicked(list.filter((m) => !have.has(m.key)).map((m) => m.key))} className="me-auto">Tout cocher</Button>
          <Button size="sm" variant="outline" onClick={onClose}>Fermer</Button>
          <Button size="sm" disabled={!picked.length} onClick={save}>Importer {picked.length ? `(${picked.length})` : ""}</Button>
        </>
      }
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <select aria-label="Espèce" value={sp} onChange={(e) => setSp(e.target.value)} className="h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:bg-gray-900">
          <option value="">Toutes les espèces</option>
          {species.map((x) => <option key={x}>{x}</option>)}
        </select>
        <span className="text-theme-xs text-gray-500">{list.length} fiche{list.length > 1 ? "s" : ""}</span>
      </div>
      <ul className="max-h-[55vh] space-y-2 overflow-y-auto" data-testid="protocol-models">
        {list.map((m) => {
          const done = have.has(m.key);
          const on = picked.includes(m.key);
          return (
            <li key={m.key}>
              <label className={cn("flex gap-3 rounded-xl border p-3", done ? "border-gray-100 opacity-60 dark:border-gray-800" : on ? "cursor-pointer border-brand-500 bg-brand-25 dark:bg-brand-500/10" : "cursor-pointer border-gray-200 dark:border-gray-700")}>
                <input type="checkbox" className="mt-1" disabled={done} checked={done || on} onChange={() => toggle(m.key)} />
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-gray-800 dark:text-white/90">{m.title}</span>
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", PROTOCOL_CATS[m.category].chip)}>{PROTOCOL_CATS[m.category].label}</span>
                    {done && <span className="text-[11px] text-success-600">déjà importée</span>}
                  </span>
                  <span className="block text-theme-xs text-gray-500">{m.subject}{m.species.length ? ` · ${m.species.join(", ")}` : ""} · {m.steps.length} étapes</span>
                  <span className="mt-1 line-clamp-2 block text-theme-sm text-gray-600 dark:text-gray-400">{m.summary}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </AppModal>
  );
}
