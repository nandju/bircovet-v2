"use client";

import ComponentCard from "@/components/common/ComponentCard";
import { contributions, formulaGaps, nutrientVerdict, mixAnalysis, NUTRIENT_LABEL, type MixLine, type MixTarget } from "@/lib/farmFeed";
import type { FeedIngredient } from "@/lib/types";
import { cn } from "@/utils";
import { useState } from "react";
import { n1 } from "./common";

const SITUATIONS = {
  normal: { label: "Situation normale", tips: [] as string[] },
  rupture: {
    label: "Rupture de l'aliment habituel",
    tips: [
      "Composez avec ce qui est disponible sur place : créez chaque produit local (son, drêches, manioc, tourteau du marché) dans « Matières premières », puis visez les mêmes repères qu'avant.",
      "Si un aliment du commerce reste en partie disponible, créez-le avec les valeurs de son étiquette et gardez-le dans la formule : le reste est complété par les produits locaux.",
      "Gardez le complément minéral et vitaminé (CMV) : c'est lui qui manque le plus vite quand on remplace un aliment complet.",
      "Changement d'aliment : transition sur 5 à 7 jours (un quart, la moitié, trois quarts, puis tout), surtout chez le lapin et le porcelet.",
    ],
  },
  malade: {
    label: "Animaux malades ou en convalescence",
    tips: [
      "Ne changez pas brutalement d'aliment pendant la maladie : l'appétit est déjà diminué.",
      "Gardez l'eau propre et à volonté ; c'est par l'eau que passent beaucoup de traitements.",
      "Aliment appétent et facile à digérer : moins de cellulose pour les volailles et les porcs ; pour le lapin au contraire, du foin ou de la fibre en plus, jamais moins.",
      "Vitamines et électrolytes : selon la prescription du vétérinaire.",
    ],
  },
} as const;

/** Ce que chaque matière première apporte, ce qui manque ou déborde, et quoi ajouter avec ce qu'on a. */
export default function FormulaAdvice({ used, t, library }: { used: MixLine[]; t: MixTarget; library: FeedIngredient[] }) {
  const [sit, setSit] = useState<keyof typeof SITUATIONS>("normal");
  const an = mixAnalysis(used, t.species);
  const contrib = contributions(used, t.species);
  const gaps = formulaGaps(an, t, library);
  const keys = ["em", "pb", "ca", "p", "lys"] as const;
  return (
    <ComponentCard collapsible="open" foldKey="feedmixer-conseil" title="Ce que chaque matière apporte, ce qui manque" desc="Lecture de la formule : la part de chaque matière première dans l'énergie, les protéines et les minéraux, puis les corrections possibles avec ce qui est dans votre liste.">
      <div data-testid="feed-contrib" className="custom-scrollbar overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 text-theme-xs text-gray-500 dark:border-gray-800">
              <th className="py-1.5 pe-3 text-start font-medium">Matière première</th>
              <th className="py-1.5 pe-3 text-end font-medium">Dans le mélange</th>
              {keys.map((k) => <th key={k} className="py-1.5 pe-3 text-end font-medium">{NUTRIENT_LABEL[k]}</th>)}
              <th className="py-1.5 text-start font-medium">Rôle</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {contrib.map((c) => (
              <tr key={c.name}>
                <td className="py-1.5 pe-3 font-medium text-gray-800 dark:text-white/90">{c.name}</td>
                <td className="py-1.5 pe-3 text-end tabular-nums">{n1(c.pct, 1)} %</td>
                {keys.map((k) => (
                  <td key={k} className="py-1.5 pe-3 text-end">
                    <span className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap tabular-nums">
                      <span className="inline-block h-1.5 rounded-full bg-brand-500" style={{ width: `${Math.round(c.share[k] * 28)}px` }} />
                      {c.share[k] > 0 ? `${Math.round(c.share[k] * 100)} %` : "—"}
                    </span>
                  </td>
                ))}
                <td className="py-1.5 text-theme-xs text-gray-500">{c.main.length ? `Source principale : ${c.main.join(", ").toLowerCase()}` : "Appoint"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {an.unknownEnergyPct > 0.5 && <p className="mt-2 rounded-xl bg-warning-50 p-2 text-theme-xs text-warning-800 dark:bg-warning-500/10 dark:text-warning-300">{n1(an.unknownEnergyPct, 1)} % du mélange n&apos;a pas de valeur d&apos;énergie pour cette espèce : l&apos;énergie affichée est sous-estimée. Complétez la matière première (onglet Matières premières).</p>}

      <div data-testid="feed-gaps" className="mt-4 space-y-2">
        <p className="text-sm font-semibold text-gray-800 dark:text-white/90">{gaps.length ? "À corriger" : "Aucun manque ni excès sur les repères suivis"}</p>
        {gaps.map((g) => (
          <div key={g.nutrient + g.dir} className={cn("rounded-xl border p-3 text-theme-sm", g.dir < 0 ? "border-error-200 bg-error-50/60 dark:border-error-500/30 dark:bg-error-500/10" : "border-warning-200 bg-warning-50/60 dark:border-warning-500/30 dark:bg-warning-500/10")}>
            <p className="font-semibold text-gray-900 dark:text-white">{nutrientVerdict(g.nutrient, g.dir)} : {n1(g.value, g.nutrient === "em" ? 0 : 2)}{g.nutrient === "em" ? " kcal" : " %"} pour {g.target}</p>
            <p className="mt-1 text-gray-700 dark:text-gray-300"><span className="font-medium">Risque :</span> {g.risk}</p>
            {g.fix.length > 0 && <p className="mt-1 text-gray-700 dark:text-gray-300"><span className="font-medium">{g.dir < 0 ? "Pour combler, avec votre liste :" : "Pour corriger :"}</span> {g.fix.join(" · ")}</p>}
          </div>
        ))}
        <p className="text-[11px] text-gray-500">Risques de carence ou d&apos;excès : repères généraux de nutrition animale, à valider par le vétérinaire selon l&apos;élevage. {t.source ? <>Repères de l&apos;aliment : <a className="text-brand-600 hover:underline" href={t.source.url} target="_blank" rel="noopener noreferrer">{t.source.label} ↗</a>.</> : "Repères de l'aliment : valeurs courantes en élevage tropical, à valider selon la souche."}</p>
      </div>

      <div className="mt-4 rounded-2xl bg-gray-50 p-3 dark:bg-white/3">
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(SITUATIONS) as (keyof typeof SITUATIONS)[]).map((k) => (
            <button key={k} type="button" onClick={() => setSit(k)} className={cn("rounded-full px-3 py-1 text-theme-xs font-medium", sit === k ? "bg-brand-500 text-white" : "bg-white text-gray-700 ring-1 ring-gray-200 dark:bg-gray-900 dark:text-gray-300 dark:ring-gray-700")}>{SITUATIONS[k].label}</button>
          ))}
        </div>
        {SITUATIONS[sit].tips.length > 0 && <ul className="mt-2 list-disc space-y-1 ps-5 text-theme-sm text-gray-700 dark:text-gray-300">{SITUATIONS[sit].tips.map((x) => <li key={x}>{x}</li>)}</ul>}
        {sit !== "normal" && <p className="mt-1 text-[11px] text-gray-500">Conseils généraux, à valider par le vétérinaire.</p>}
      </div>
    </ComponentCard>
  );
}
