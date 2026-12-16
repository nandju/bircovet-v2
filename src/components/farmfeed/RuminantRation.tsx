"use client";

import ComponentCard from "@/components/common/ComponentCard";
import { FormGrid, NumberField, SelectField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { formatXOF } from "@/lib/format";
import { perKgBrut, rationSupply, RUMINANT_LABEL, RUMINANT_STATE, ruminantNeeds, supplementsFor, type RuminantProfile, type RuminantSpecies, type RuminantState } from "@/lib/farmFeed";
import { cn } from "@/utils";
import { useMemo, useState } from "react";
import { inputCls, n1, NeedBar, RationActions, useIngredients } from "./common";
import DecimalInput from "@/components/form/input/DecimalInput";

interface Line { id: string; kg: number }

const DEFAULT_WEIGHT: Record<RuminantSpecies, number> = { bovin: 300, ovin: 35, caprin: 30 };

/** Ration journalière d'un ruminant : besoins (UF, MAD, matière sèche), apports de la ration, compléments à ajouter. */
export default function RuminantRation() {
  const all = useIngredients();
  const [r, setR] = useState<RuminantProfile>({ species: "bovin", state: "entretien", weight: 300 });
  const [lines, setLines] = useState<Line[]>([]);
  const [supA, setSupA] = useState("");
  const [supB, setSupB] = useState("");
  const needs = useMemo(() => (r.weight > 0 ? ruminantNeeds(r) : undefined), [r]);
  const used = lines.map((l) => ({ ing: all.find((i) => i.id === l.id)!, kg: l.kg })).filter((x) => x.ing);
  const sup = rationSupply(used);
  const lack = needs ? { uf: needs.uf - sup.uf, mad: needs.mad - sup.mad } : { uf: 0, mad: 0 };
  const supIngA = all.find((i) => i.id === supA);
  const supIngB = all.find((i) => i.id === supB);
  const plan = needs && supIngA && (lack.uf > 0.05 || lack.mad > 5) ? supplementsFor(lack, supIngA, supIngB) : undefined;
  const concentrates = all.filter((i) => i.group !== "mineral" && i.group !== "fourrage" && (i.uf ?? 0) > 0 && i.group !== "animal");
  const addLine = (id: string, kg = 1) => setLines((ls) => (ls.some((l) => l.id === id) ? ls.map((l) => (l.id === id ? { ...l, kg: Math.round((l.kg + kg) * 10) / 10 } : l)) : [...ls, { id, kg }]));
  const setLine = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, k) => (k === i ? { ...l, ...patch } : l)));
  const setSpecies = (s: RuminantSpecies) => setR({ ...r, species: s, weight: DEFAULT_WEIGHT[s] });
  const who = `${RUMINANT_LABEL[r.species].split(" (")[0]} de ${n1(r.weight, 0)} kg${r.state === "lactation" && r.milk ? `, ${n1(r.milk, 1)} L de lait par jour` : ""}${r.state === "croissance" && r.gain ? `, gain visé ${n1(r.gain, 0)} g par jour` : ""}${r.state === "gestation" ? ", fin de gestation" : ""}`;
  const text = needs && used.length
    ? [
        `Ration conseillée : ${who}`,
        "Par animal et par jour :",
        ...used.filter((u) => u.kg > 0).map((u) => `• ${u.ing.name} : ${n1(u.kg, 1)} kg`),
        "",
        `Apports : ${n1(sup.uf, 1)} UF (besoin ${n1(needs.uf, 1)}), ${n1(sup.mad, 0)} g de MAD (besoin ${n1(needs.mad, 0)}), ${n1(sup.dm, 1)} kg de matière sèche.`,
        "Eau propre à volonté. Sel ou pierre à lécher à disposition.",
        "Donnez le fourrage d'abord, le concentré en 2 repas.",
        "Tout changement de ration : progressivement, sur 7 à 10 jours.",
        sup.cost ? `Coût indicatif : ${formatXOF(Math.round(sup.cost))} par animal et par jour.` : "",
      ].filter(Boolean).join("\n")
    : "";
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
      <ComponentCard collapsible="open" foldKey="ruminantration-l-animal" title="L'animal" desc="Besoins journaliers simplifiés (unités fourragères et matières azotées digestibles), repères des tables tropicales." className="xl:col-span-2">
        <FormGrid>
          <SelectField label="Espèce" value={r.species} onChange={(x) => setSpecies(x as RuminantSpecies)} options={(Object.keys(RUMINANT_LABEL) as RuminantSpecies[]).map((k) => ({ value: k, label: RUMINANT_LABEL[k] }))} />
          <NumberField label="Poids vif" suffix="kg" required value={r.weight} onChange={(x) => setR({ ...r, weight: x })} min={1} step={r.species === "bovin" ? 10 : 1} />
          <SelectField label="Situation" value={r.state} onChange={(x) => setR({ ...r, state: x as RuminantState })} options={(Object.keys(RUMINANT_STATE) as RuminantState[]).map((k) => ({ value: k, label: RUMINANT_STATE[k] }))} className="sm:col-span-2" />
          {r.state === "lactation" && <NumberField label="Lait par jour" suffix="L" value={r.milk ?? NaN} onChange={(x) => setR({ ...r, milk: Number.isFinite(x) ? x : undefined })} min={0} step={0.5} />}
          {r.state === "croissance" && <NumberField label="Gain visé" suffix="g/j" value={r.gain ?? NaN} onChange={(x) => setR({ ...r, gain: Number.isFinite(x) ? x : undefined })} min={0} step={50} hint={r.species === "bovin" ? "Embouche : 600 à 1 000 g/j selon la race" : "Mouton ou chèvre : 80 à 200 g/j"} />}
        </FormGrid>
        {needs && (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Big l="Énergie" v={`${n1(needs.uf, 2)} UF`} />
            <Big l="Azote" v={`${n1(needs.mad, 0)} g MAD`} />
            <Big l="Matière sèche ingérable" v={`≈ ${n1(needs.dmMax, 1)} kg`} />
            <Big l="Calcium · phosphore" v={`${n1(needs.ca, 0)} · ${n1(needs.p, 0)} g`} />
            <ul className="col-span-2 space-y-0.5 text-theme-xs text-gray-500">{needs.detail.map((d) => <li key={d}>{d}</li>)}</ul>
          </div>
        )}
      </ComponentCard>

      <div className="space-y-4 xl:col-span-3">
        <ComponentCard collapsible="open" foldKey="ruminantration-ration-par-animal-et-par-jour" title="Ration par animal et par jour" desc="Quantités en kg brut (tel que distribué). Commencez par le fourrage disponible, puis complétez.">
          <div className="space-y-2">
            {lines.map((l, i) => {
              const ing = all.find((x) => x.id === l.id);
              const v = ing ? perKgBrut(ing) : undefined;
              return (
                <div key={i} className="grid grid-cols-[1fr_6rem_auto] items-center gap-2 sm:grid-cols-[1fr_6rem_12rem_auto]">
                  <select aria-label="Aliment" className={inputCls} value={l.id} onChange={(e) => setLine(i, { id: e.target.value })}>
                    {all.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </select>
                  <DecimalInput aria-label="Kg par jour" min={0} step={0.1} className={cn(inputCls, "text-end")} value={Number.isFinite(l.kg) ? l.kg : ""} onChange={(e) => setLine(i, { kg: Number(e.target.value) })} />
                  <span className="hidden text-theme-xs text-gray-500 sm:block">{ing && v ? `${n1((l.kg * ing.dm) / 100, 2)} kg MS · ${n1(l.kg * v.uf, 2)} UF · ${n1(l.kg * v.mad, 0)} g MAD` : ""}</span>
                  <button type="button" aria-label="Retirer" className="h-9 rounded-lg px-2 text-gray-400 hover:bg-error-50 hover:text-error-600" onClick={() => setLines(lines.filter((_, k) => k !== i))}>✕</button>
                </div>
              );
            })}
            <select aria-label="Ajouter un aliment" className={cn(inputCls, "max-w-sm")} value="" onChange={(e) => e.target.value && addLine(e.target.value, all.find((x) => x.id === e.target.value)?.group === "fourrage" ? (r.species === "bovin" ? 5 : 1) : r.species === "bovin" ? 1 : 0.2)}>
              <option value="">+ Ajouter un aliment…</option>
              {all.filter((x) => x.group !== "mineral").map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </div>
          {needs && used.length > 0 && (
            <div className="mt-4 space-y-3">
              <NeedBar label="Énergie (UF)" value={sup.uf} need={needs.uf} unit="UF" />
              <NeedBar label="Azote (MAD)" value={sup.mad} need={needs.mad} unit="g" />
              <NeedBar label="Matière sèche" value={sup.dm} need={needs.dmMax} unit="kg" max />
              <ul className="space-y-1 text-theme-xs">
                {sup.dm > needs.dmMax * 1.05 && <li className="text-warning-700 dark:text-warning-300">L&apos;animal ne pourra pas manger tout ce volume : choisissez des aliments plus concentrés.</li>}
                {sup.forageShare < 0.5 && <li className="text-warning-700 dark:text-warning-300">Le fourrage fait {Math.round(sup.forageShare * 100)} % de la matière sèche : gardez-en au moins la moitié (rumination, risque d&apos;acidose).</li>}
                {sup.leucShare > 0.3 && <li className="text-warning-700 dark:text-warning-300">Leucaena au-delà de 30 % de la matière sèche : risque d&apos;intoxication (mimosine).</li>}
                <li className="text-gray-500">Calcium {n1(sup.ca, 0)} g (besoin ≈ {n1(needs.ca, 0)}) · phosphore {n1(sup.p, 0)} g (besoin ≈ {n1(needs.p, 0)}){sup.p < needs.p * 0.8 ? " : complément minéral conseillé" : ""}{sup.cost ? ` · coût ${formatXOF(Math.round(sup.cost))} par jour` : ""}</li>
              </ul>
            </div>
          )}
        </ComponentCard>

        {needs && (
          <ComponentCard collapsible="open" foldKey="ruminantration-completer-la-ration" title="Compléter la ration" desc="Choisissez un ou deux aliments disponibles : Cliva calcule les quantités qui couvrent le manque d'énergie et d'azote.">
            {lack.uf <= 0.05 && lack.mad <= 5 ? (
              <p className="text-sm text-success-700 dark:text-success-300">{used.length ? "La ration couvre les besoins en énergie et en azote." : "Ajoutez d'abord le fourrage disponible."}</p>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-gray-700 dark:text-gray-300">Manque : <strong>{n1(Math.max(0, lack.uf), 2)} UF</strong> et <strong>{n1(Math.max(0, lack.mad), 0)} g de MAD</strong> par jour.</p>
                <FormGrid>
                  <SelectField label="Aliment d'énergie" value={supA} onChange={setSupA} options={concentrates.map((x) => ({ value: x.id, label: `${x.name} (${n1(perKgBrut(x).uf, 2)} UF/kg)` }))} allowEmpty placeholder="Ex. maïs, son, mélasse" />
                  <SelectField label="Aliment d'azote (facultatif)" value={supB} onChange={setSupB} options={concentrates.concat(all.filter((x) => x.group === "fourrage" && (x.mad ?? 0) >= 70)).filter((x) => x.id !== supA).map((x) => ({ value: x.id, label: `${x.name} (${n1(perKgBrut(x).mad, 0)} g MAD/kg)` }))} allowEmpty placeholder="Ex. tourteau, graine de coton" />
                </FormGrid>
                {plan && (
                  <div className="flex flex-wrap items-center gap-3 rounded-xl bg-brand-25 p-3 dark:bg-brand-500/5">
                    <p className="text-sm">
                      Ajouter <strong>{n1(plan.kgA, 1)} kg</strong> de {supIngA!.name}
                      {supIngB && <> et <strong>{n1(plan.kgB, 1)} kg</strong> de {supIngB.name}</>} par jour.
                      {plan.note && <span className="block text-theme-xs text-gray-500">{plan.note}</span>}
                    </p>
                    <Button size="xs" onClick={() => { if (plan.kgA > 0.05) addLine(supIngA!.id, Math.round(plan.kgA * 10) / 10); if (supIngB && plan.kgB > 0.05) addLine(supIngB.id, Math.round(plan.kgB * 10) / 10); }}>Ajouter à la ration</Button>
                  </div>
                )}
              </div>
            )}
          </ComponentCard>
        )}

        {needs && used.length > 0 && (
          <RationActions text={text} build={() => ({ kind: "ruminant", target: who, unit: "kg/j", items: used.map((u) => ({ ingredientId: u.ing.id, name: u.ing.name, qty: u.kg })), summary: text })} />
        )}
      </div>
    </div>
  );
}

const Big = ({ l, v }: { l: string; v: string }) => (
  <div className="rounded-2xl bg-gray-50 p-3 dark:bg-white/3">
    <p className="text-theme-xs text-gray-500">{l}</p>
    <p className="text-base font-semibold whitespace-nowrap tabular-nums text-gray-900 dark:text-white">{v}</p>
  </div>
);
