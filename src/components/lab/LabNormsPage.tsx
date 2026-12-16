"use client";

import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { LAB_PARAMS, LAB_REFS, LAB_SOURCES, LAB_SPECIES, LAB_SPECIES_LABEL, refText, SPECIES_SOURCE, type LabSection, type LabSpecies } from "@/lib/labRefs";
import { useQueryParam } from "@/hooks/useQueryFlag";
import { cn } from "@/utils";
import { useState } from "react";
import LabValuesGrid from "./LabValuesGrid";

/** Référentiel hématologie et biochimie par espèce, avec un contrôle rapide d'un bulletin (sans enregistrement). */
export default function LabNormsPage() {
  const q = useQueryParam("espece");
  const [sp, setSp] = useState(q ?? "Chien");
  const species = (LAB_SPECIES.includes(sp as LabSpecies) ? sp : "Chien") as LabSpecies;
  const [raw, setRaw] = useState<Record<string, { text: string; unit?: string }>>({});
  const refs = LAB_REFS[species];
  const table = (sec: LabSection) => LAB_PARAMS.filter((p) => p.section === sec && refs[p.key]);
  return (
    <div className="space-y-4">
      <PageBreadcrumb pageTitle="Normes biologiques" subtitle="Hématologie et biochimie par espèce : intervalles de référence, conversions d'unités et interprétation rapide d'un bulletin" />
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Espèce">
        {LAB_SPECIES.map((s) => (
          <button key={s} role="tab" aria-selected={s === species} type="button" onClick={() => { setSp(s); setRaw({}); }} className={cn("rounded-full border px-3 py-1.5 text-sm", s === species ? "border-brand-500 bg-brand-500 text-white dark:text-gray-900" : "border-gray-300 text-gray-700 hover:border-brand-400 dark:border-gray-700 dark:text-gray-300")}>{LAB_SPECIES_LABEL[s]}</button>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        {(["hemato", "biochimie"] as LabSection[]).map((sec) => (
          <ComponentCard key={sec} title={sec === "hemato" ? "Hématologie" : "Biochimie"} collapsible="open" foldKey={`labnorms-${sec}`}>
            <table className="w-full text-theme-sm" data-testid={`norms-${sec}`}>
              <thead><tr className="border-b border-gray-200 text-left text-theme-xs text-gray-500 dark:border-gray-800"><th className="py-1.5 pe-2">Paramètre</th><th className="pe-2">Norme</th><th className="pe-2">Unité</th><th>Autres unités</th></tr></thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {table(sec).map((p) => (
                  <tr key={p.key}>
                    <td className="py-1.5 pe-2">{p.label}</td>
                    <td className="pe-2 font-medium tabular-nums whitespace-nowrap">{refText(p.key, refs[p.key])}</td>
                    <td className="pe-2 text-gray-500">{p.unit || "—"}</td>
                    <td className="text-theme-xs text-gray-500">{(p.alt ?? []).map((a) => `${a.unit} ×${a.factor.toLocaleString("fr-FR")}`).join(" · ")}{p.differential ? `${p.alt?.length ? " · " : ""}% × GB ÷ 100` : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ComponentCard>
        ))}
      </div>
      <ComponentCard title="Contrôle rapide d'un bulletin" desc="Tapez les valeurs du bulletin papier pour une lecture immédiate avant la mise au propre. Rien n'est enregistré ici : pour garder les résultats et la photo du bulletin, passez par le dossier de l'animal, onglet « Analyses »." collapsible="open" foldKey="labnorms-quick">
        <LabValuesGrid species={species} raw={raw} onChange={setRaw} />
      </ComponentCard>
      <p className="text-theme-xs text-gray-500">
        Source pour {LAB_SPECIES_LABEL[species].toLowerCase()} : {LAB_SOURCES[SPECIES_SOURCE[species]]} Intervalles d&apos;animaux adultes en bonne santé : les jeunes (phosphore, PAL plus hauts ; globules rouges plus petits) et les femelles en gestation peuvent en sortir sans maladie. Chaque laboratoire a ses propres normes, qui priment. Valeurs indicatives, à valider.
      </p>
    </div>
  );
}
