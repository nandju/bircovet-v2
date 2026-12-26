"use client";

import ComponentCard from "@/components/common/ComponentCard";
import { CAT_ACTIVITY, CAT_BREEDS, DOG_ACTIVITY, DOG_BREEDS } from "@/lib/petNutrition";

const f = (x: number) => x.toLocaleString("fr-FR");
const T = ({ head, rows }: { head: string[]; rows: (string | number)[][] }) => (
  <div className="custom-scrollbar overflow-x-auto">
    <table className="min-w-full text-sm">
      <thead><tr className="border-b border-gray-100 text-theme-xs text-gray-500 dark:border-gray-800">{head.map((h) => <th key={h} className="py-1.5 pe-3 text-start font-medium">{h}</th>)}</tr></thead>
      <tbody className="divide-y divide-gray-100 dark:divide-gray-800">{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="py-1.5 pe-3">{typeof c === "number" ? f(c) : c}</td>)}</tr>)}</tbody>
    </table>
  </div>
);

/** Repères : équations, coefficients, densités énergétiques conseillées et sources utilisées par le calcul de ration. */
export default function NutritionReference() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <ComponentCard collapsible="open" foldKey="nutritionreference-besoin-energetique-kcal-d-ener" title="Besoin énergétique (kcal d'énergie métabolisable par jour)">
        <T
          head={["Situation", "Équation"]}
          rows={[
            ["Chien adulte", "110 × P^0,75 × k (P = poids optimal)"],
            ["Chien, besoin au repos (plancher)", "70 × P^0,75"],
            ["Chiot", "Klein : (1,063 − 0,565 × P/Padulte) × 239 × P^0,75 ; ou 110 × P^0,75 × k croissance"],
            ["Chienne gestante", "132 × P^0,75 (semaines 1 à 4), + 26 × P (semaines 5 à 9)"],
            ["Chienne allaitante", "145 × P^0,75 + 24 n × P × L (1 à 4 chiots) ; + (96 + 12 n) × P × L (5 à 8)"],
            ["Chat adulte", "77,6 × P^0,71 × k"],
            ["Chat, besoin au repos (plancher)", "50 × P^0,67"],
            ["Chaton", "100 × P^0,67 × 6,732 × (e^(−0,189 P/Padulte) − 0,66)"],
            ["Chatte gestante / allaitante", "140 × P^0,67 ; 100 × P^0,67 + c × P × L"],
          ]}
        />
        <p className="mt-2 text-theme-xs text-gray-500">Poids maigre estimé = poids × 100 / (100 + (NEC − 5) × 10), sur une note d&apos;état corporel en 9 points.</p>
      </ComponentCard>
      <ComponentCard collapsible="open" foldKey="nutritionreference-coefficients-k" title="Coefficients k">
        <T head={["Facteur", "Chien", "Chat"]} rows={[["Stérilisation", "0,8", "0,9 (adulte) · 0,8 (jeune)"], ["Senior", "0,9", "—"], ["Programme d'amaigrissement", "0,8", "0,8"]]} />
        <p className="mt-3 mb-1 text-theme-xs font-medium text-gray-500">Activité</p>
        <T head={["Chien", "k"]} rows={DOG_ACTIVITY.map((a) => [a.label, a.k])} />
        <T head={["Chat", "k"]} rows={CAT_ACTIVITY.map((a) => [a.label, a.k])} />
        <p className="mt-3 mb-1 text-theme-xs font-medium text-gray-500">Race</p>
        <T head={["Race", "k"]} rows={[...DOG_BREEDS, ...CAT_BREEDS].filter((b) => b.k !== 1).map((b) => [b.label, b.k])} />
      </ComponentCard>
      <ComponentCard collapsible="open" foldKey="nutritionreference-energie-d-un-aliment-nrc-2006" title="Énergie d'un aliment (NRC 2006)">
        <p className="text-sm text-gray-700 dark:text-gray-300">Énergie brute = 5,7 × protéines + 9,4 × matières grasses + 4,1 × (extractif non azoté + cellulose), en g/kg.</p>
        <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">Digestibilité : chien 91,2 − 1,43 × cellulose (% MS) ; chat 87,9 − 0,88 × cellulose (% MS).</p>
        <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">Énergie métabolisable = énergie digestible − 1,04 × protéines (chien) ou − 0,77 × protéines (chat), en g/kg.</p>
        <p className="mt-2 text-theme-xs text-gray-500">Quantité à donner (g/j) = besoin (kcal/j) × 1 000 / énergie de l&apos;aliment (kcal/kg). Teneur en g/Mcal = % brut × 10 / (kcal/kg ÷ 1 000).</p>
      </ComponentCard>
      <ComponentCard collapsible="open" foldKey="nutritionreference-densite-energetique-conseillee" title="Densité énergétique conseillée (aliment sec, kcal/kg)">
        <T
          head={["Profil", "Sec", "Humide"]}
          rows={[
            ["Chiot petite race / chaton", "3 900 – 4 100 / 3 800 – 4 100", ""],
            ["Chiot grande race", "3 600 – 3 800", ""],
            ["Adulte entier", "3 600 – 3 800", ""],
            ["Stérilisé OU à risque de surpoids", "3 300 – 3 600", "800 – 1 000"],
            ["Stérilisé ET à risque de surpoids", "3 200 – 3 400", ""],
            ["En surpoids", "moins de 3 200", "moins de 800"],
          ]}
        />
      </ComponentCard>
      <ComponentCard collapsible="open" foldKey="nutritionreference-besoins-minimaux-g-pour-1-000-" title="Besoins minimaux (g pour 1 000 kcal, FEDIAF 2020)" className="lg:col-span-2">
        <T
          head={["Nutriment", "Chien adulte (110)", "Chiot < 14 sem.", "Chiot ≥ 14 sem.", "Chat adulte (100)", "Chaton"]}
          rows={[
            ["Protéines", 45, 62.5, 50, 62.5, 70],
            ["Matières grasses", 13.75, 21.25, 21.25, 22.5, 22.5],
            ["Calcium", "1,25 (max 6,25)", "2,5 (max 4)", "2,0 (max 4,5)", 1.0, 2.5],
            ["Phosphore", "1,0 (max 4)", 2.25, 1.75, 0.64, 2.1],
            ["Sodium", 0.25, 0.55, 0.55, 0.19, 0.4],
            ["Acide linoléique", 3.27, 3.25, 3.25, 1.25, 1.38],
            ["Rapport Ca/P", "1 – 2", "1 – 1,6", "1 – 1,8", "1 – 2", "1 – 1,5"],
          ]}
        />
        <p className="mt-2 text-theme-xs text-gray-500">Chez l&apos;adulte, plus l&apos;apport d&apos;énergie est réduit (stérilisation, sédentarité, amaigrissement), plus l&apos;aliment doit être concentré : Cliva divise ces minimums par k = besoin calculé / besoin de référence.</p>
      </ComponentCard>
      <ComponentCard collapsible="open" foldKey="nutritionreference-sources" title="Sources" className="lg:col-span-2">
        <ul className="list-disc space-y-1 ps-5 text-sm text-gray-700 dark:text-gray-300">
          <li>FEDIAF, Guide nutritionnel pour les aliments complets et complémentaires pour chats et chiens, septembre 2020 (traduction janvier 2021) : tableaux III-3b, III-4b, VII-6 à VII-10.</li>
          <li>NRC 2006, Nutrient Requirements of Dogs and Cats : équations de densité énergétique et besoin du chaton.</li>
          <li>Feuille de calcul « Vérif alim » et annexes du module 1 (besoins modulés selon K) fournies par la clinique.</li>
          <li>FEDIAF, guide nutritionnel, juillet 2024 (annexe, besoins pour 1 000 kcal) : vitamines et oligo-éléments de la ration ménagère.</li>
          <li>Anses, table de composition nutritionnelle des aliments Ciqual 2025 : <a className="text-brand-600 hover:underline" href="https://ciqual.anses.fr/" target="_blank" rel="noopener noreferrer">ciqual.anses.fr</a>.</li>
          <li>Aliments toxiques : Cortinovis et Caloni, Frontiers in Veterinary Science, 2016, 3:26 ; Merck Veterinary Manual ; ASPCA. Liste à valider par le vétérinaire.</li>
          <li>Courbes de croissance : WALTHAM Puppy Growth Charts (chiots) et courbes chaton Royal Canin/WALTHAM 2022.</li>
        </ul>
        <p className="mt-2 text-theme-xs text-gray-500">Le calcul est une aide : ajustez la ration à la pesée et à la note d&apos;état corporel 3 à 4 semaines plus tard.</p>
      </ComponentCard>
    </div>
  );
}
