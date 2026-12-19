"use client";
import { FarmIcon } from "@/components/farms/FarmIcon";
import { HerdRound } from "@/components/farms/HerdRound";

import ComponentCard from "@/components/common/ComponentCard";
import SpeciesIcon from "@/components/common/SpeciesIcon";
import { useDemo } from "@/context/DemoStoreContext";
import { careTarget } from "@/lib/care";
import type { Farm } from "@/lib/types";
import { cn } from "@/utils";
import { useState } from "react";
import type { CarePrefill } from "./CareCaseModal";
import CareList from "./CareList";
import FarmAnimalModal from "./FarmAnimalModal";


export default function FarmCareTab({ farm: f, onNew, onOpen }: { farm: Farm; onNew: (p: CarePrefill) => void; onOpen: (id: string) => void }) {
  const { db, can } = useDemo();
  const cases = (db.careCases ?? []).filter((c) => c.farmId === f.id);
  const open = cases.filter((c) => c.status === "en_cours");
  const closed = cases.filter((c) => c.status !== "en_cours");
  const animals = (f.animals ?? []).filter((x) => x.status === "present");
  const edit = can("exploitations", "update");
  const [sheet, setSheet] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      <HerdRound farm={f} onOpen={onOpen} />
      {edit && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { p: { farmId: f.id, reason: "appel" as const, scope: "animal" as const }, e: "📞", t: "Un animal ne va pas", h: "Examen et traitement" },
            { p: { farmId: f.id, reason: "visite_routine" as const, scope: "cheptel" as const }, e: "🔎", t: "Visite de routine", h: "Contrôle du cheptel" },
            { p: { farmId: f.id, reason: "traitement_routine" as const, scope: "cheptel" as const }, e: "💉", t: "Traitement de routine", h: "Vaccin, déparasitage…" },
            { p: { farmId: f.id, reason: "pathologie" as const, scope: "cheptel" as const }, e: "🚨", t: "Prise en charge du cheptel", h: "Après un diagnostic" },
          ].map((x) => (
            <button key={x.t} type="button" onClick={() => onNew(x.p)} className="cliva-press flex items-center gap-3 rounded-2xl border border-orange-200 bg-white px-3 py-3 text-start shadow-cliva hover:border-orange-400 dark:border-orange-500/30 dark:bg-white/3">
              <span aria-hidden className="text-xl"><FarmIcon label={x.t} /></span>
              <span><span className="block text-sm font-semibold text-gray-800 dark:text-white/90">{x.t}</span><span className="block text-theme-xs text-gray-500">{x.h}</span></span>
            </button>
          ))}
        </div>
      )}
      <ComponentCard title={`Sous prise en charge (${open.length})`}>
        <CareList cases={open} onOpen={onOpen} />
      </ComponentCard>
      <ComponentCard title={`Animaux identifiés (${animals.length})`} desc="Les animaux suivis individuellement (n° de boucle, nom). Touchez « Fiche » pour la photo, le tatouage et les mensurations.">
        {animals.length > 0 && (
          <ul className="mb-3 flex flex-wrap gap-2">
            {animals.map((x) => {
              const active = cases.find((c) => c.animalId === x.id && c.status === "en_cours");
              return (
                <li key={x.id} className="inline-flex items-center gap-1">
                  <button type="button" onClick={() => setSheet(x.id)} className="h-8 w-8 overflow-hidden rounded-full border border-gray-200 text-theme-xs text-gray-500 dark:border-gray-700" title="Fiche : photo, tatouage, mensurations" aria-label={`Fiche du n° ${x.tag}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {x.photo ? <img src={x.photo} alt="" className="h-full w-full object-cover" /> : "Fiche"}
                  </button>
                  <button type="button" onClick={() => (active ? onOpen(active.id) : onNew({ farmId: f.id, scope: "animal", reason: "appel", species: x.species, animalId: x.id }))} className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm", active ? "border-orange-400 bg-orange-50 text-orange-800 dark:bg-orange-500/10 dark:text-orange-300" : "border-gray-200 text-gray-700 dark:border-gray-700 dark:text-gray-300")} title={active ? `En cours : ${careTarget(db, active)}` : "Ouvrir une consultation"}>
                    <SpeciesIcon species={x.species} />n° {x.tag}{x.name ? ` · ${x.name}` : ""}{active && " · suivi"}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <p className="text-theme-xs text-gray-500">Pour identifier, peser ou mesurer des animaux : onglet « Cheptel : lots et animaux ».</p>
      </ComponentCard>
      {sheet && <FarmAnimalModal farm={f} animalId={sheet} onClose={() => setSheet(null)} />}
      {closed.length > 0 && (
        <ComponentCard title={`Historique (${closed.length})`}>
          <CareList cases={closed} onOpen={onOpen} />
        </ComponentCard>
      )}
    </div>
  );
}
