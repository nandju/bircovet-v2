"use client";
import {birdPreset,birdAdjust} from "@/lib/bandDose";
import {BdText,BdBird,BdSummary} from "./BandTools";

import AppModal from "@/components/common/AppModal";
import { FormGrid, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { PlusIcon } from "@/icons";
import { COMPANION, PROPHY_KINDS, PROPHY_SPECIES } from "@/lib/prophylaxis";
import { stepsCost } from "@/lib/prophylaxisCost";
import { formatXOF } from "@/lib/format";
import ProductLines from "./ProductLines";
import { saveProphylaxisProgram, type ProgramInput } from "@/lib/services/prophylaxisService";
import type { ProphyKind, ProphyStepTemplate } from "@/lib/types";
import { uid } from "@/lib/format";
import { cn } from "@/utils";
import { Fragment, useEffect, useState } from "react";
import DecimalInput from "@/components/form/input/DecimalInput";

const cell = "h-9 w-full rounded-lg border border-gray-300 bg-transparent px-2 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

export const EMPTY_PROGRAM: ProgramInput = { name: "", species: "Volaille", category: "", startLabel: "Arrivée des animaux (J1)", description: "", steps: [] };

/** Création ou modification d'un modèle de programme : une ligne par action, placée en jours. */
export default function ProgramEditor({ value, onClose, onSaved }: { value: ProgramInput | null; onClose: () => void; onSaved?: (id: string) => void }) {
  const { run, db } = useDemo();
  const [raw, setF] = useState<ProgramInput>(EMPTY_PROGRAM);
  const [openRows, setOpenRows] = useState<Record<string, boolean>>({});
  const [refCount, setRefCount] = useState(1000);
  useEffect(() => {
    if (value) {
      setF({ ...value, steps: value.steps.length ? value.steps.map((s) => ({ ...s, id: s.id || uid("pst") })) : [{ id: uid("pst"), day: 1, kind: "vaccination", label: "" }] });
      setRefCount(COMPANION.includes(value.species) ? 1 : value.species === "Volaille" ? 1000 : 50);
      setOpenRows({});
    }
  }, [value]);
  if (!value) return null;
  const bird=raw.species==="Volaille"?(raw.bird??birdPreset((raw.category||"")+" "+raw.name)):undefined;
  const f={...raw,bird,steps:birdAdjust(raw.steps,bird)};
  const cost = stepsCost(db, f.steps, refCount);
  const stepTotal = (id: string) => cost.lines.filter((l) => l.stepId === id).reduce((x, l) => x + l.total, 0);
  const set = (patch: Partial<ProgramInput>) => setF((x) => ({ ...x, ...patch }));
  const setStep = (i: number, patch: Partial<ProphyStepTemplate>) => setF((x) => ({ ...x, steps: x.steps.map((s, k) => (k === i ? { ...s, ...patch } : s)) }));
  const addStep = () => setF((x) => ({ ...x, steps: [...x.steps, { id: uid("pst"), day: (x.steps.at(-1)?.day ?? 0) + 7, kind: "vaccination", label: "" }] }));
  const save = () => {
    const r = run(saveProphylaxisProgram, f);
    if (r.ok) {
      onClose();
      if (r.data) onSaved?.(r.data);
    }
  };
  return (
    <AppModal
      isOpen
      onClose={onClose}
      size="xl"
      title={value.id ? `Modifier « ${value.name} »` : "Nouveau modèle de prophylaxie"}
      description="Chaque action est placée en jours depuis le début : J1 = arrivée des poussins, J0 = naissance ou début du programme."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Annuler</Button>
          <Button onClick={save}>Enregistrer le modèle</Button>
        </>
      }
    >
      <div className="space-y-5">
        <FormGrid cols={2}>
          <TextField label="Nom du programme" required value={f.name} onChange={(v) => set({ name: v })} placeholder="Poulets de chair (45 jours)" />
          <SelectField label="Espèce" required value={f.species} onChange={(v) => set({ species: v })} options={PROPHY_SPECIES.map((s) => ({ value: s, label: s }))} />
          <TextField label="Catégorie (facultatif)" value={f.category ?? ""} onChange={(v) => set({ category: v })} placeholder="Pondeuses, chiot, troupeau…" />
          <TextField label="Point de départ" value={f.startLabel} onChange={(v) => set({ startLabel: v })} placeholder="Arrivée des poussins (J1)" hint="Indiquez J1 si le premier jour compte comme jour 1." />
        </FormGrid>
        <TextAreaField label="Remarques (facultatif)" rows={2} value={f.description ?? ""} onChange={(v) => set({ description: v })} placeholder="Conditions d'utilisation, réglementation, conseils à l'éleveur…" />
        <section>
          <h4 className="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">Actions ({f.steps.filter((s) => s.label.trim()).length})</h4>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-sm">
              <thead>
                <tr className="text-start text-theme-xs text-gray-500">
                  {["Jour", "Type", "Action", "Produit (texte)", "Dose", "Voie", "Remarque", "Produits et coût", ""].map((h) => <th key={h} className="pb-1.5 pe-2 text-start font-medium">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {f.steps.map((s, i) => (
                  <Fragment key={s.id}>
                  <tr className="align-top">
                    <td className="w-20 py-1 pe-2"><DecimalInput aria-label="Jour" min={0} className={cell} value={Number.isFinite(s.day) ? s.day : ""} onChange={(e) => setStep(i, { day: e.target.value === "" ? NaN : Number(e.target.value) })} /></td>
                    <td className="w-40 py-1 pe-2" style={{minWidth:220}}>
                      <select aria-label="Type" className={cell} value={s.kind} onChange={(e) => setStep(i, { kind: e.target.value as ProphyKind })}>
                        {PROPHY_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
                      </select>
                    </td>
                    <td className="py-1 pe-2"><BdText label="Action" value={s.label??""} set={value=>setStep(i,{label:value})}/></td>
                    <td className="py-1 pe-2"><BdText label="Produit" value={s.product??""} set={value=>setStep(i,{product:value})}/></td>
                    <td className="py-1 pe-2"><BdText label="Dose" value={s.dose??""} set={value=>setStep(i,{dose:value})}/></td>
                    <td className="py-1 pe-2"><BdText label="Voie" value={s.route??""} set={value=>setStep(i,{route:value})}/></td>
                    <td className="py-1 pe-2"><BdText label="Remarque" value={s.note??""} set={value=>setStep(i,{note:value})}/></td>
                    <td className="w-36 py-1 pe-2">
                      <button type="button" aria-expanded={!!openRows[s.id]} onClick={() => setOpenRows((o) => ({ ...o, [s.id]: !o[s.id] }))} className={cn("h-9 w-full rounded-lg border px-2 text-start text-theme-xs font-medium", openRows[s.id] ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" : "border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300")}>
                        {(s.products ?? []).length ? `${(s.products ?? []).filter((l) => l.role === "principal").length} produit(s) · ${formatXOF(stepTotal(s.id))}` : "+ Produits"}
                      </button>
                    </td>
                    <td className="py-1"><button type="button" aria-label="Retirer l'action" className="h-9 rounded-lg px-2 text-gray-400 hover:bg-error-50 hover:text-error-600" onClick={() => setF((x) => ({ ...x, steps: x.steps.filter((_, k) => k !== i) }))}>✕</button></td>
                  </tr>
                  {openRows[s.id] && (
                    <tr>
                      <td colSpan={9} className="pb-3">
                        <div className="rounded-xl bg-gray-50 p-2 dark:bg-white/5">
                          <p className="mb-2 text-theme-xs text-gray-500">Produits de « {s.label || "cette action"} ». Le prix suit le prix de vente de la pharmacie ; il est figé au moment où le programme est appliqué à un animal ou une bande.</p>
                          <ProductLines lines={s.products ?? []} onChange={(l) => setStep(i, { products: l })} count={refCount} />
                        </div>
                      </td>
                    </tr>
                  )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <Button size="sm" variant="soft" className="mt-2" startIcon={<PlusIcon />} onClick={addStep}>Ajouter une action</Button>
          <p className="mt-2 text-theme-xs text-gray-500">Les actions sont triées par jour à l&apos;enregistrement. Modifier un modèle ne change pas les programmes déjà appliqués.</p>
        </section>
        <BdBird profile={bird} steps={f.steps} count={refCount} change={bird=>set({bird})}/>
        <BdSummary steps={f.steps} count={refCount}/>
        <section className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border border-brand-200 bg-brand-25 px-4 py-3 dark:border-brand-500/30 dark:bg-brand-500/5">
          <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
            Coût estimé pour
            <DecimalInput aria-label="Nombre d'animaux pour l'estimation" min={1} className="h-9 w-24 rounded-lg border border-gray-300 bg-white px-2 text-sm tabular-nums dark:border-gray-700 dark:bg-gray-900" value={refCount} onChange={(e) => setRefCount(Math.max(1, Number(e.target.value) || 1))} />
            animal(aux)
          </label>
          <span className="text-sm text-gray-800 dark:text-white/90">Total : <strong className="tabular-nums">{formatXOF(cost.total)}</strong></span>
          <span className="text-sm text-gray-800 dark:text-white/90">Par animal : <strong className="tabular-nums">{formatXOF(cost.perSubject)}</strong></span>
          {cost.missing > 0 && <span className="text-theme-xs text-warning-700 dark:text-warning-300">{cost.missing} produit(s) sans prix, non compté(s)</span>}
        </section>
      </div>
    </AppModal>
  );
}
