"use client";
import { SpeciesPicker } from "@/components/common/SpeciesTags";
import { programSpecies } from "@/lib/speciesTag";
import {birdPreset,birdAdjust} from "@/lib/bandDose";
import {BdText,BdBird,BdSummary} from "./BandTools";

import AppModal from "@/components/common/AppModal";
import { FormGrid, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { PlusIcon } from "@/icons";
import { defaultAdvice, guideOf, wrongStart } from "@/lib/prophyGuide";
import { COMPANION, countsFromOne, dayWeek, PROPHY_KINDS, weekDay } from "@/lib/prophylaxis";
import { stepsCost } from "@/lib/prophylaxisCost";
import { formatXOF } from "@/lib/format";
import ProductLines from "./ProductLines";
import { saveProphylaxisProgram, type ProgramInput } from "@/lib/services/prophylaxisService";
import type { ProphyKind, ProphyStepTemplate } from "@/lib/types";
import { uid } from "@/lib/format";
import { cn } from "@/utils";
import { useEffect, useState } from "react";
import DecimalInput from "@/components/form/input/DecimalInput";

const cell = "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
const lab = "mb-1 block text-theme-xs font-medium text-gray-600 dark:text-gray-400";
const OTHER = "__autre__";
const num = (x?: number) => (Number.isFinite(x) ? x! : "");

const weeks = (n: number) => `${n} semaine${n > 1 ? "s" : ""}`;
/** Traduit la saisie : « Semaine 3 » en jours, « Jour 42 » en semaines. */
function whenHint(s: ProphyStepTemplate, one: boolean) {
  if (s.week !== undefined) {
    if (!Number.isFinite(s.week)) return "Indiquez le numéro de la semaine";
    const d = weekDay(s.week, one);
    return one ? `Du jour ${d} au jour ${d + 6}, prévu J${d}` : `${weeks(s.week)} après le départ, soit J${d}`;
  }
  if (!Number.isFinite(s.day)) return "Indiquez le jour";
  if (one) return s.day >= 1 ? `Dans la semaine ${dayWeek(s.day, true)}` : "";
  return s.day === 0 ? "Le jour du départ" : s.day >= 7 && s.day % 7 === 0 ? `${weeks(s.day / 7)} après le départ` : "";
}

export const EMPTY_PROGRAM: ProgramInput = { name: "", species: "Volaille", category: "", startLabel: guideOf("Volaille").starts[0]!, description: "", steps: [] };

/** Création ou modification d'un modèle de programme : une fiche par action, placée en jours ou en semaines. */
export default function ProgramEditor({ value, onClose, onSaved }: { value: ProgramInput | null; onClose: () => void; onSaved?: (id: string) => void }) {
  const { run, db } = useDemo();
  const [raw, setF] = useState<ProgramInput>(EMPTY_PROGRAM);
  const [openRows, setOpenRows] = useState<Record<string, boolean>>({});
  const [refCount, setRefCount] = useState(1000);
  const [freeStart, setFreeStart] = useState(false);
  useEffect(() => {
    if (value) {
      setF({ ...value, steps: value.steps.length ? value.steps.map((s) => ({ ...s, id: s.id || uid("pst") })) : [{ id: uid("pst"), day: countsFromOne({ startLabel: value.startLabel, steps: [{ day: 1 }] }) ? 1 : 0, kind: "vaccination", label: "" }] });
      setRefCount(COMPANION.includes(value.species) ? 1 : value.species === "Volaille" ? 1000 : 50);
      setOpenRows({});
      setFreeStart(false);
    }
  }, [value]);
  if (!value) return null;
  const bird=raw.species==="Volaille"?(raw.bird??birdPreset((raw.category||"")+" "+raw.name)):undefined;
  const f={...raw,bird,steps:birdAdjust(raw.steps,bird)};
  const cost = stepsCost(db, f.steps, refCount);
  const stepTotal = (id: string) => cost.lines.filter((l) => l.stepId === id).reduce((x, l) => x + l.total, 0);
  const set = (patch: Partial<ProgramInput>) => setF((x) => ({ ...x, ...patch }));
  const setStep = (i: number, patch: Partial<ProphyStepTemplate>) => setF((x) => ({ ...x, steps: x.steps.map((s, k) => (k === i ? { ...s, ...patch } : s)) }));
  const list = programSpecies(raw), only = list.length === 1;
  /** Plusieurs espèces : textes neutres, pour ne pas parler de chiot dans une fiche chien et chat. */
  const guide = guideOf(only ? list[0]! : "Autre"), one = countsFromOne(raw);
  const setWeek = (i: number, week: number) => setStep(i, { week, day: weekDay(week, one) });
  const addStep = () => setF((x) => {
    const last = x.steps.at(-1), week = last?.week !== undefined && Number.isFinite(last.week) ? last.week + 1 : undefined;
    return { ...x, steps: [...x.steps, { id: uid("pst"), week, day: week !== undefined ? weekDay(week, one) : (Number.isFinite(last?.day) ? last!.day : 0) + 7, kind: "vaccination", label: "" }] };
  });
  /** Changer d'espèce change le point de départ proposé, sauf s'il a été écrit à la main. */
  const setSpecies = (speciesList: string[]) => {
    const next = speciesList.length === 1 ? speciesList[0]! : "Autre";
    set({ speciesList, species: speciesList[0] ?? "Autre", startLabel: guide.starts.includes(raw.startLabel) || wrongStart(next, raw.startLabel) ? guideOf(next).starts[0]! : raw.startLabel });
  };
  const custom = freeStart || !guide.starts.includes(raw.startLabel);
  const save = () => {
    const r = run(saveProphylaxisProgram, { ...f, speciesList: list, advice: only ? (f.advice?.trim() === defaultAdvice(f.species) ? undefined : f.advice) : f.advice?.trim() || undefined });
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
      description={`Placez chaque action en jours ou en semaines. ${guide.help}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Annuler</Button>
          <Button onClick={save}>Enregistrer le modèle</Button>
        </>
      }
    >
      <div className="space-y-5">
        <FormGrid cols={2}>
          <TextField label="Nom du programme" required value={f.name} onChange={(v) => set({ name: v })} placeholder={`Ex. : ${guide.name}`} />
          <TextField label="Catégorie (facultatif)" value={f.category ?? ""} onChange={(v) => set({ category: v })} placeholder={guide.category} />
          <SpeciesPicker className="sm:col-span-2" value={list} onChange={setSpecies} />
          <div className="space-y-2">
            <SelectField label="Point de départ" value={custom ? OTHER : f.startLabel} onChange={(v) => { setFreeStart(v === OTHER); if (v !== OTHER) set({ startLabel: v }); }} options={[...guide.starts.map((x) => ({ value: x, label: x })), { value: OTHER, label: "Autre, à écrire" }]} hint={one ? "Le premier jour compte comme J1." : "Le jour du départ compte comme J0."} />
            {custom && <TextField label="Point de départ, à écrire" value={f.startLabel} onChange={(v) => set({ startLabel: v })} hint="Terminez par (J0) ou (J1) pour dire comment compter le premier jour." />}
            {wrongStart(only ? list[0]! : "Autre", f.startLabel) && <p className="text-theme-sm font-medium text-warning-700 dark:text-warning-400">Ce point de départ parle d&apos;une autre espèce. <button type="button" className="underline" onClick={() => { setFreeStart(false); set({ startLabel: guide.starts[0]! }); }}>Mettre « {guide.starts[0]} »</button></p>}
          </div>
        </FormGrid>
        <TextAreaField label="Remarques (facultatif)" rows={2} value={f.description ?? ""} onChange={(v) => set({ description: v })} placeholder="Conditions d'utilisation, réglementation…" />
        <TextAreaField label={list.length && list.every((x) => COMPANION.includes(x)) ? "Conseils au propriétaire (imprimés sur la fiche)" : "Conseils à l'éleveur (imprimés sur la fiche)"} rows={5} value={f.advice ?? (only ? defaultAdvice(f.species) : "")} onChange={(v) => set({ advice: v })} hint={only ? "Un conseil par ligne. Texte proposé pour cette espèce : relisez-le et adaptez-le." : "Laissez vide : chaque animal reçoit les conseils de son espèce. Ou écrivez un texte commun."} />
        {guide.refs && (
          <div className="rounded-xl bg-gray-50 px-3 py-2 text-theme-sm text-gray-700 dark:bg-white/5 dark:text-gray-300" data-testid="prophy-refs">
            <p className="font-medium">Repères publiés, pour le vétérinaire (non imprimés)</p>
            <ul className="mt-1 list-disc space-y-0.5 ps-4">{guide.refs.map((x) => <li key={x.text}>{x.text} <a href={x.url} target="_blank" rel="noopener noreferrer" className="text-brand-600 underline">{x.source}</a></li>)}</ul>
          </div>
        )}
        <section>
          <h4 className="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">Actions ({f.steps.filter((s) => s.label.trim()).length})</h4>
          <ol className="space-y-3">
            {f.steps.map((s, i) => (
              <li key={s.id} data-testid="prophy-step" className="rounded-2xl border border-gray-200 p-3 dark:border-gray-800">
                <div className="grid gap-3 sm:grid-cols-[15rem_13rem_minmax(0,1fr)]">
                  <div>
                    <span className={lab}>Quand</span>
                    <div className="flex gap-2">
                      <select aria-label="Jour ou semaine" className={cn(cell, "w-32 shrink-0")} value={s.week !== undefined ? "semaine" : "jour"} onChange={(e) => (e.target.value === "semaine" ? setWeek(i, dayWeek(Number.isFinite(s.day) ? s.day : 0, one)) : setStep(i, { week: undefined }))}>
                        <option value="jour">Jour</option>
                        <option value="semaine">Semaine</option>
                      </select>
                      <DecimalInput aria-label={s.week !== undefined ? "Numéro de la semaine" : "Numéro du jour"} min={0} inputMode="numeric" className={cn(cell, "min-w-20 flex-1 text-center text-base font-semibold tabular-nums")} value={num(s.week !== undefined ? s.week : s.day)} onChange={(e) => { const x = e.target.value === "" ? NaN : Number(e.target.value); if (s.week !== undefined) setWeek(i, x); else setStep(i, { day: x }); }} />
                    </div>
                    <span className="mt-1 block text-theme-xs text-gray-600 dark:text-gray-400">{whenHint(s, one)}</span>
                  </div>
                  <label><span className={lab}>Type</span>
                    <select aria-label="Type" className={cell} value={s.kind} onChange={(e) => setStep(i, { kind: e.target.value as ProphyKind })}>
                      {PROPHY_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
                    </select>
                  </label>
                  <label><span className={lab}>Action</span><input aria-label="Action" className={cell} value={s.label ?? ""} placeholder={`Ex. : ${guide.action}`} onChange={(e) => setStep(i, { label: e.target.value })} /></label>
                </div>
                <div className="mt-3 grid items-start gap-3 sm:grid-cols-4">
                  <label className="block"><span className={lab}>Produit</span><BdText label="Produit" value={s.product ?? ""} set={(value) => setStep(i, { product: value })} /></label>
                  <label className="block"><span className={lab}>Dose</span><BdText label="Dose" value={s.dose ?? ""} set={(value) => setStep(i, { dose: value })} /></label>
                  <label className="block"><span className={lab}>Voie</span><BdText label="Voie" value={s.route ?? ""} set={(value) => setStep(i, { route: value })} /></label>
                  <label className="block"><span className={lab}>Remarque</span><BdText label="Remarque" value={s.note ?? ""} set={(value) => setStep(i, { note: value })} /></label>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <button type="button" aria-expanded={!!openRows[s.id]} onClick={() => setOpenRows((o) => ({ ...o, [s.id]: !o[s.id] }))} className={cn("min-h-10 rounded-lg border px-3 text-start text-theme-sm font-medium", openRows[s.id] ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" : "border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300")}>
                    {(s.products ?? []).length ? `${(s.products ?? []).filter((l) => l.role === "principal").length} produit(s) · ${formatXOF(stepTotal(s.id))}` : "Ajouter les produits et le coût"}
                  </button>
                  <button type="button" className="min-h-10 rounded-lg px-3 text-theme-sm text-gray-600 hover:bg-error-50 hover:text-error-700 dark:text-gray-400" onClick={() => setF((x) => ({ ...x, steps: x.steps.filter((_, k) => k !== i) }))}>Retirer l&apos;action</button>
                </div>
                {openRows[s.id] && (
                  <div className="mt-2 rounded-xl bg-gray-50 p-2 dark:bg-white/5">
                    <p className="mb-2 text-theme-xs text-gray-500">Produits de « {s.label || "cette action"} ». Le prix suit le prix de vente de la pharmacie ; il est figé au moment où le programme est appliqué.</p>
                    <ProductLines lines={s.products ?? []} onChange={(l) => setStep(i, { products: l })} count={refCount} />
                  </div>
                )}
              </li>
            ))}
          </ol>
          <Button size="sm" variant="soft" className="mt-2" startIcon={<PlusIcon />} onClick={addStep}>Ajouter une action</Button>
          <p className="mt-2 text-theme-xs text-gray-500">Les actions sont triées par date à l&apos;enregistrement. Modifier un modèle ne change pas les programmes déjà appliqués.</p>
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
