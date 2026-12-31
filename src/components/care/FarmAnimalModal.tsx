"use client";
import {ConditionField} from "@/components/common/ConditionField";
import {necText} from "@/lib/condition";

import AppModal from "@/components/common/AppModal";
import PhotoInput from "@/components/common/PhotoInput";
import { SelectField, TextField } from "@/components/form/Field";
import DecimalInput from "@/components/form/input/DecimalInput";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { estimateWeight, hasBarymetry } from "@/lib/barymetry";
import RuminantWeight from "@/components/common/RuminantWeight";
import { breedsFor } from "@/lib/breeds";
import { ruminantEstimates, ruminantGroup, stateOfCondition, type WeightBasis } from "@/lib/breedWeight";
import { formatDate } from "@/lib/format";
import { addFarmAnimalMeasure, updateFarmAnimal } from "@/lib/services/careService";
import type { Farm, HerdCategory } from "@/lib/types";
import { ageOf, HERD_CATEGORY_LABEL } from "@/lib/herd";
import FarmNotesCard from "@/components/farms/FarmNotesCard";
import { useState } from "react";

const num = (v: string) => {
  const n = Number(v.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : undefined;
};
const inp = "h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700";

/** Fiche d'un animal identifié : photo, tatouage, naissance, mensurations et estimation du poids. */
export default function FarmAnimalModal({ farm, animalId, onClose }: { farm: Farm; animalId: string; onClose: () => void }) {
  const { db, run, today, can } = useDemo();
  const f = db.farms.find((x) => x.id === farm.id) ?? farm;
  const a = (f.animals ?? []).find((x) => x.id === animalId);
  const edit = can("exploitations", "update");
  const [breed, setBreed] = useState(a?.breed ?? "");
  const [tattoo, setTattoo] = useState(a?.tattoo ?? "");
  const [birth, setBirth] = useState(a?.birthDate ?? "");
  const [cat, setCat] = useState<string>(a?.category ?? "");
  const [mother, setMother] = useState(a?.motherId ?? "");
  const [m, setM] = useState({ condition:undefined as import("@/lib/condition").Condition|undefined,date: today, weight: "", chest: "", length: "", height: "", note: "" });
  const [basis, setBasis] = useState<WeightBasis>({});
  const [pick, setPick] = useState<{ kg: number; method: string; for: string }>();
  if (!a) return null;
  const measures = { chestCm: num(m.chest), lengthCm: num(m.length) };
  const ruminant = !!ruminantGroup(a.species);
  const est = ruminant ? ruminantEstimates({ species: a.species, breed: a.breed, sex: a.sex, formula: basis.formula, ...measures }) : estimateWeight(a.species, measures);
  /** Estimation gardée : celle choisie pour ces mesures, sinon la première proposée. */
  const measureKey = `${m.chest}|${m.length}|${a.breed ?? ""}`;
  const estimated = pick?.for === measureKey ? pick : est[0] && { kg: est[0].kg, method: est[0].method };
  const save = (patch: Parameters<typeof updateFarmAnimal>[2]["patch"]) => run(updateFarmAnimal, { farmId: f.id, animalId: a.id, patch });
  return (
    <AppModal isOpen onClose={onClose} size="lg" title={`n° ${a.tag}${a.name ? ` · ${a.name}` : ""}`} description={`${a.species}${a.sex ? ` · ${a.sex === "male" ? "mâle" : a.sex}` : ""}${a.ageText ? ` · ${a.ageText}` : ""} — ${f.name}`}
      footer={<Button size="sm" variant="outline" onClick={onClose}>Fermer</Button>}>
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <PhotoInput label="Photo de l'animal" value={a.photo} alt={`n° ${a.tag}`} onChange={(v) => edit && save({ photo: v })} />
          <PhotoInput label="Photo du tatouage / de la boucle" value={a.tattooPhoto} alt={`Tatouage n° ${a.tag}`} onChange={(v) => edit && save({ tattooPhoto: v })} />
        </div>
        <div className="grid items-end gap-3 sm:grid-cols-3">
          <TextField label="Tatouage (texte)" value={tattoo} onChange={setTattoo} placeholder="Ex. oreille droite : BK-214" />
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            Date de naissance
            <input type="date" value={birth} max={today} onChange={(e) => setBirth(e.target.value)} className={`mt-1 ${inp}`} />
          </label>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            Catégorie
            <select value={cat} onChange={(e) => setCat(e.target.value)} className={`mt-1 ${inp}`}><option value="">—</option>{(Object.keys(HERD_CATEGORY_LABEL) as HerdCategory[]).map((c) => <option key={c} value={c}>{HERD_CATEGORY_LABEL[c]}</option>)}</select>
          </label>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            Mère
            <select value={mother} onChange={(e) => setMother(e.target.value)} className={`mt-1 ${inp}`}><option value="">—</option>{(f.animals ?? []).filter((x) => x.id !== a.id && x.status === "present" && x.species === a.species && (x.sex === "femelle" || x.category === "reproductrice")).map((x) => <option key={x.id} value={x.id}>n° {x.tag}</option>)}</select>
          </label>
          {breedsFor(a.species).length > 0 && <SelectField label="Race (facultatif)" value={breed} onChange={setBreed} options={[...new Set([...breedsFor(a.species), ...(breed ? [breed] : [])])].map((x) => ({ value: x, label: x }))} allowEmpty placeholder="Non précisée" disabled={!edit} />}
          {edit && <Button size="sm" variant="soft" onClick={() => save({ breed: breed || undefined, tattoo: tattoo.trim() || undefined, birthDate: birth || undefined, category: (cat || undefined) as HerdCategory | undefined, motherId: mother || undefined })}>Enregistrer</Button>}
        </div>
        <p className="text-theme-xs text-gray-500">Âge : {ageOf({ birthDate: birth || undefined, ageText: a.ageText }, today)}{(f.animals ?? []).some((x) => x.motherId === a.id) ? ` · petits : ${(f.animals ?? []).filter((x) => x.motherId === a.id).map((x) => `n° ${x.tag}`).join(", ")}` : ""}</p>
        <FarmNotesCard farm={f} animalId={a.id} compact />

        <section>
          <h4 className="text-sm font-semibold text-gray-800 dark:text-white/90">Mensurations et poids</h4>
          <p className="text-theme-xs text-gray-500">
            Tour de poitrine : juste derrière les épaules, animal debout. Longueur : de la pointe de l&apos;épaule à la pointe de la fesse.
            {!hasBarymetry(a.species) && " Pas de formule d'estimation pour cette espèce dans Cliva : saisissez le poids pesé."}
          </p>
          {edit && (
            <div className="mt-2 grid gap-2 sm:grid-cols-6">
              <input type="date" value={m.date} max={today} onChange={(e) => setM({ ...m, date: e.target.value })} className={inp} aria-label="Date de la mesure" />
              <DecimalInput aria-label="Poids pesé (kg)" placeholder="Pesé (kg)" value={m.weight} onChange={(e) => setM({ ...m, weight: e.target.value })} className={inp} />
              <DecimalInput aria-label="Tour de poitrine (cm)" placeholder="Poitrine (cm)" value={m.chest} onChange={(e) => setM({ ...m, chest: e.target.value })} className={inp} />
              <DecimalInput aria-label="Longueur du corps (cm)" placeholder="Longueur (cm)" value={m.length} onChange={(e) => setM({ ...m, length: e.target.value })} className={inp} />
              <DecimalInput aria-label="Hauteur au garrot (cm)" placeholder="Garrot (cm)" value={m.height} onChange={(e) => setM({ ...m, height: e.target.value })} className={inp} />
              <ConditionField species={a.species} kg={num(m.weight)??estimated?.kg} value={m.condition} previous={a.measures?.[0]?.weightKg} change={condition=>setM({...m,condition})}/>
            </div>
          )}
          {edit && ruminant && <RuminantWeight species={a.species} breed={a.breed} sex={a.sex} chestCm={measures.chestCm} lengthCm={measures.lengthCm} basis={basis} autoState={stateOfCondition(m.condition)} useLabel="Retenir cette estimation" usedKg={estimated?.kg} onBasis={(b) => { setBasis(b); setPick(undefined); }} onUse={(kg, method) => setPick({ kg, method, for: measureKey })} />}
          {est.length > 0 && !ruminant && (
            <div className="mt-2 rounded-xl bg-brand-50 px-3 py-2 text-theme-sm dark:bg-brand-500/10" data-testid="weight-estimate">
              {est.map((e) => (
                <p key={e.method}><strong>≈ {e.kg} kg</strong> · {e.method} <span className="text-theme-xs text-gray-500">— {e.source}</span></p>
              ))}
              <p className="mt-1 text-theme-xs text-gray-500">Estimation indicative, à valider : la bascule reste la référence ; l&apos;écart peut être important selon la race, l&apos;état et la gestation.</p>
            </div>
          )}
          {edit && <div className="mt-3"><Button size="sm" onClick={() => { if (run(addFarmAnimalMeasure, { farmId: f.id, animalId: a.id, measure: { date: m.date,condition:m.condition, weightKg: num(m.weight), estimatedKg: estimated?.kg, estimateMethod: estimated?.method, bodyState: basis.state ?? stateOfCondition(m.condition), chestCm: measures.chestCm, lengthCm: measures.lengthCm, heightCm: num(m.height), note: m.note.trim() || undefined } }).ok) setM({ ...m,condition:undefined, weight: "", chest: "", length: "", height: "", note: "" }); }}>Enregistrer la mesure</Button></div>}
          {(a.measures ?? []).length > 0 && (
            <table className="mt-3 w-full text-theme-sm">
              <thead><tr className="text-left text-theme-xs text-gray-500"><th className="py-1">Date</th><th>Pesé</th><th>Estimé</th><th>Poitrine</th><th>Longueur</th><th>Garrot</th></tr></thead>
              <tbody>
                {(a.measures ?? []).map((x) => (
                  <tr key={x.id} className="border-t border-gray-100 dark:border-gray-800">
                    <td className="py-1">{formatDate(x.date)}</td><td>{x.weightKg ? `${x.weightKg} kg` : "—"}{x.condition&&" · "+necText(x.condition,x.weightKg??x.estimatedKg)}</td><td>{x.estimatedKg ? `≈ ${x.estimatedKg} kg` : "—"}{x.estimatedKg && x.estimateMethod ? <span className="block text-theme-xs text-gray-500">{x.estimateMethod}</span> : null}</td>
                    <td>{x.chestCm ? `${x.chestCm} cm` : "—"}</td><td>{x.lengthCm ? `${x.lengthCm} cm` : "—"}</td><td>{x.heightCm ? `${x.heightCm} cm` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </AppModal>
  );
}
