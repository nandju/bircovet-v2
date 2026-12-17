"use client";

import ComponentCard from "@/components/common/ComponentCard";
import { FormGrid, NumberField, SelectField } from "@/components/form/Field";
import { HORSE_ACTIVITY, HORSE_SOURCE, horseNeeds, type HorseActivity } from "@/lib/feedTables";
import { useState } from "react";
import { n1, NeedBar, RationActions } from "./common";

/**
 * Cheval : besoins (NRC 2007 via le Merck Veterinary Manual), ration de foin et de concentré,
 * répartie matin et soir, et eau recommandée. L'énergie du foin et du concentré vient de leur analyse ou de l'étiquette.
 */
export default function HorseRation() {
  const [w, setW] = useState(450);
  const [act, setAct] = useState<HorseActivity>("leger");
  const [hay, setHay] = useState(9);
  const [hayDm, setHayDm] = useState(88);
  const [hayDe, setHayDe] = useState(NaN);
  const [conc, setConc] = useState(2);
  const [concDe, setConcDe] = useState(NaN);
  const [meals, setMeals] = useState(2);
  const need = horseNeeds(w, act);
  const hayDmKg = (hay * hayDm) / 100;
  const deSupply = (Number.isFinite(hayDe) ? hayDmKg * hayDe : 0) + (Number.isFinite(concDe) ? conc * concDe : 0);
  const known = Number.isFinite(hayDe) && (conc <= 0 || Number.isFinite(concDe));
  const totalDm = hayDmKg + conc * 0.88;
  const pctForage = w > 0 ? (hayDmKg / w) * 100 : 0;
  const split = meals === 3 ? [0.35, 0.25, 0.4] : [0.4, 0.6];
  const names = meals === 3 ? ["Matin", "Midi", "Soir"] : ["Matin", "Soir"];
  const concSplit = meals === 3 ? [1 / 3, 1 / 3, 1 / 3] : [0.5, 0.5];
  const warnings = [
    pctForage < 1.5 && `Foin : ${n1(pctForage, 2)} % du poids en matière sèche ; il faut au moins 1,5 % (idéalement 2 %), soit ${n1(need.forageDmMin)} à ${n1(need.forageDmGood)} kg de MS par jour.`,
    totalDm > need.dmMax && `Ingestion totale ${n1(totalDm)} kg de MS : au-delà des 2,5 % du poids (${n1(need.dmMax)} kg) que le cheval mange habituellement.`,
    known && deSupply < need.deMcal * 0.95 && "Énergie insuffisante : augmentez le foin de meilleure qualité, puis seulement le concentré.",
    known && deSupply > need.deMcal * 1.15 && "Énergie en excès : risque d'embonpoint ; réduisez d'abord le concentré.",
  ].filter(Boolean) as string[];
  const text = [
    `Ration du cheval : ${n1(w, 0)} kg, ${HORSE_ACTIVITY[act].label.toLowerCase()}`,
    ...names.map((nm, i) => `• ${nm} : foin ${n1(hay * split[i], 1)} kg${conc > 0 ? `, concentré ${n1(conc * concSplit[i], 1)} kg` : ""}`),
    `Eau propre à volonté : au moins ${need.waterMinL} L par jour au repos ; bien davantage par forte chaleur, au travail ou avec du foin sec seul.`,
    "Pierre à sel à disposition.",
    "Tout changement d'aliment se fait progressivement, sur 10 à 14 jours.",
  ].join("\n");
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
      <ComponentCard collapsible="open" foldKey="horse-animal" title="Le cheval et sa ration" desc="Indiquez l'énergie du foin et du concentré (analyse ou étiquette, en Mcal d'énergie digestible) : sans elle, Cliva ne calcule que les quantités et l'eau." className="xl:col-span-2">
        <FormGrid>
          <NumberField label="Poids" suffix="kg" value={w} onChange={setW} min={50} max={1200} step={10} />
          <SelectField label="Activité" value={act} onChange={(x) => setAct(x as HorseActivity)} options={(Object.keys(HORSE_ACTIVITY) as HorseActivity[]).map((k) => ({ value: k, label: HORSE_ACTIVITY[k].label }))} />
          <NumberField label="Foin par jour" suffix="kg brut" value={hay} onChange={setHay} min={0} step={0.5} />
          <NumberField label="Matière sèche du foin" suffix="%" value={hayDm} onChange={setHayDm} min={50} max={95} />
          <NumberField label="Énergie du foin" suffix="Mcal ED/kg MS" value={hayDe} onChange={setHayDe} min={0} max={4} step={0.05} />
          <NumberField label="Concentré par jour" suffix="kg" value={conc} onChange={setConc} min={0} step={0.25} />
          <NumberField label="Énergie du concentré" suffix="Mcal ED/kg" value={concDe} onChange={setConcDe} min={0} max={5} step={0.05} />
          <SelectField label="Repas par jour" value={String(meals)} onChange={(x) => setMeals(Number(x))} options={[{ value: "2", label: "2 (matin et soir)" }, { value: "3", label: "3 (matin, midi, soir)" }]} />
        </FormGrid>
      </ComponentCard>
      <div className="space-y-4 xl:col-span-3">
        <ComponentCard collapsible="open" foldKey="horse-needs" title="Besoins et couverture" desc={`Besoins d'un cheval de ${n1(w, 0)} kg, ${HORSE_ACTIVITY[act].label.toLowerCase()}.`}>
          <div data-testid="horse-needs" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Énergie digestible", `${n1(need.deMcal)} Mcal/j`],
              ["Fourrage minimum", `${n1(need.forageDmMin)}–${n1(need.forageDmGood)} kg MS/j`],
              ["Calcium · phosphore", `${need.caG} g · ${need.pG} g /j`],
              ["Eau, au minimum", `${need.waterMinL} L/j`],
            ].map(([l, v]) => (
              <div key={l} className="rounded-xl bg-gray-50 p-3 dark:bg-white/3">
                <p className="text-theme-xs text-gray-500">{l}</p>
                <p className="text-lg font-semibold text-gray-900 tabular-nums dark:text-white">{v}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 space-y-3">
            {known && <NeedBar label="Énergie apportée" value={deSupply} need={need.deMcal} unit="Mcal" />}
            <NeedBar label="Fourrage (MS) par rapport au minimum de 1,5 % du poids" value={hayDmKg} need={need.forageDmMin} unit="kg" min />
            <NeedBar label="Matière sèche totale (maximum habituel 2,5 % du poids)" value={totalDm} need={need.dmMax} unit="kg" max />
          </div>
          {warnings.length > 0 && <ul className="mt-3 space-y-1 text-theme-xs text-warning-700 dark:text-warning-300">{warnings.map((x) => <li key={x}>! {x}</li>)}</ul>}
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead><tr className="border-b border-gray-100 text-theme-xs text-gray-500 dark:border-gray-800"><th className="py-1.5 text-start font-medium">Repas</th><th className="py-1.5 text-end font-medium">Foin</th><th className="py-1.5 text-end font-medium">Concentré</th></tr></thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {names.map((nm, i) => <tr key={nm}><td className="py-1.5">{nm}</td><td className="py-1.5 text-end tabular-nums">{n1(hay * split[i], 1)} kg</td><td className="py-1.5 text-end tabular-nums">{conc > 0 ? `${n1(conc * concSplit[i], 1)} kg` : "—"}</td></tr>)}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px] text-gray-500">Besoins : <a className="text-brand-600 hover:underline" href={HORSE_SOURCE.url} target="_blank" rel="noopener noreferrer">{HORSE_SOURCE.label} ↗</a>. Calcium et phosphore au prorata du cheval de 500 kg à l&apos;entretien. Répartition des repas : proposition de Cliva, à adapter. À valider.</p>
        </ComponentCard>
        <RationActions text={text} build={() => ({ kind: "cheval", target: `Cheval ${n1(w, 0)} kg, ${HORSE_ACTIVITY[act].label.toLowerCase()}`, unit: "kg/j", items: [{ name: "Foin", qty: hay }, ...(conc > 0 ? [{ name: "Concentré", qty: conc }] : [])], summary: text })} />
      </div>
    </div>
  );
}
