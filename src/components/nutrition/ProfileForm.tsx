"use client";

import ComponentCard from "@/components/common/ComponentCard";
import { CheckField, FormGrid, NumberField, SelectField } from "@/components/form/Field";
import { BCS_OPTIONS } from "@/components/patients/PatientModals";
import { useDemo } from "@/context/DemoStoreContext";
import { clientName } from "@/lib/calc";
import { CAT_ACTIVITY, CAT_BREEDS, DOG_ACTIVITY, DOG_BREEDS, leanWeight, STAGES } from "@/lib/petNutrition";
import type { NutritionProfile } from "@/lib/types";
import { useMemo } from "react";
import { isDogOrCat } from "./patientProfile";

const f1 = (x?: number, d = 1) => (x === undefined || !Number.isFinite(x) ? "—" : x.toLocaleString("fr-FR", { maximumFractionDigits: d }));

/** Profil du chien ou du chat : commun au calcul de ration et à la ration ménagère. */
export default function ProfileForm({ pid, onChoose: choose, p, setP, className, startOpen }: { pid: string; onChoose: (id: string) => void; p: NutritionProfile; setP: (p: NutritionProfile) => void; className?: string; startOpen?: boolean }) {
  const { db } = useDemo();
  const animals = useMemo(() => db.patients.filter((x) => !x.archived && x.vitalStatus === "vivant" && isDogOrCat(x)).sort((a, b) => a.name.localeCompare(b.name)), [db.patients]);
  const pt = db.patients.find((x) => x.id === pid);
  const dog = p.species === "chien";
  const lean = leanWeight(p.weight, p.bcs);
  const set = <K extends keyof NutritionProfile>(k: K, v: NutritionProfile[K]) => setP({ ...p, [k]: v });
  return (
    <ComponentCard title="Profil de l'animal" desc="Choisissez l'animal en consultation : espèce, poids, note d'état corporel et âge sont repris de sa fiche." className={className} collapsible="open" startOpen={startOpen} foldKey="ration-profil" summary={`${pt ? `${pt.name} · ` : ""}${dog ? "Chien" : "Chat"} · ${f1(p.weight)} kg · ${p.stage}`}>
      <FormGrid>
        <SelectField label="Animal (facultatif)" value={pid} onChange={choose} options={animals.map((x) => ({ value: x.id, label: `${x.name} · ${x.species} · ${clientName(db, x.ownerId)}` }))} allowEmpty placeholder="Calcul libre, sans dossier" className="sm:col-span-2" />
        <SelectField label="Espèce" value={p.species} onChange={(x) => setP({ ...p, species: x as NutritionProfile["species"], breed: "autre", activity: x === "chat" ? "interieur" : "normal" })} options={[{ value: "chien", label: "Chien" }, { value: "chat", label: "Chat" }]} />
        <SelectField label="Stade" value={p.stage} onChange={(x) => set("stage", x as NutritionProfile["stage"])} options={STAGES.map((s) => ({ value: s.key, label: s.label }))} />
        <NumberField label="Poids actuel" required suffix="kg" value={p.weight} onChange={(x) => set("weight", x)} min={0} step={0.1} />
        <SelectField label="Note d'état corporel" value={String(p.bcs)} onChange={(x) => set("bcs", Number(x))} options={BCS_OPTIONS} />
        {(p.stage === "adulte" || p.stage === "senior") && (
          <NumberField label="Poids optimal visé" suffix="kg" value={p.targetWeight ?? NaN} onChange={(x) => set("targetWeight", Number.isFinite(x) ? x : undefined)} min={0} step={0.1} hint={`Poids maigre estimé : ${f1(lean)} kg (laisser vide pour l'utiliser)`} />
        )}
        {p.stage === "croissance" && (
          <>
            <NumberField label="Âge" suffix="mois" value={p.ageMonths ?? NaN} onChange={(x) => set("ageMonths", Number.isFinite(x) ? x : undefined)} min={0} step={0.5} />
            <NumberField label="Poids adulte attendu" suffix="kg" value={p.adultWeight ?? NaN} onChange={(x) => set("adultWeight", Number.isFinite(x) ? x : undefined)} min={0} step={0.5} hint={pt && p.adultWeight ? "Estimé sur la courbe de croissance : corrigez si vous connaissez la race ou les parents" : "Race, parents ou courbe de croissance"} />
          </>
        )}
        {(p.stage === "gestation" || p.stage === "lactation") && (
          <>
            <NumberField label={p.stage === "gestation" ? "Semaine de gestation" : "Semaine de lactation"} value={p.week ?? NaN} onChange={(x) => set("week", Number.isFinite(x) ? x : undefined)} min={1} max={9} />
            {p.stage === "lactation" && <NumberField label={dog ? "Nombre de chiots" : "Nombre de chatons"} value={p.litter ?? NaN} onChange={(x) => set("litter", Number.isFinite(x) ? x : undefined)} min={1} max={14} />}
          </>
        )}
        <SelectField label="Race" value={p.breed} onChange={(x) => set("breed", x)} options={(dog ? DOG_BREEDS : CAT_BREEDS).map((b) => ({ value: b.key, label: `${b.label}${b.k !== 1 ? ` (k ${f1(b.k, 1)})` : ""}` }))} />
        {(p.stage === "adulte" || p.stage === "senior") && <SelectField label="Activité" value={p.activity} onChange={(x) => set("activity", x)} options={(dog ? DOG_ACTIVITY : CAT_ACTIVITY).map((b) => ({ value: b.key, label: b.label }))} />}
        <div className="space-y-2 sm:col-span-2">
          <CheckField label="Stérilisé(e) ou castré(e)" checked={p.sterilised} onChange={(x) => set("sterilised", x)} />
          {(p.stage === "adulte" || p.stage === "senior") && <CheckField label="Programme d'amaigrissement (k = 0,8, calcul sur le poids visé)" checked={!!p.weightLoss} onChange={(x) => set("weightLoss", x)} />}
          <CheckField label="Prédisposé au surpoids (aliment moins dense conseillé)" checked={!!p.overweightRisk} onChange={(x) => set("overweightRisk", x)} />
        </div>
      </FormGrid>
    </ComponentCard>
  );
}
