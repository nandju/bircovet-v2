"use client";

import { SpeciesPicker } from "@/components/common/SpeciesTags";
import AppModal from "@/components/common/AppModal";
import { CheckField, FormGrid, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { PlusIcon, TrashBinIcon } from "@/icons";
import { formatXOF, uid } from "@/lib/format";
import { savePackage, type PackageInput } from "@/lib/services/tariffService";
import { DELAY_UNITS, dependents, STEP_KINDS, whenText } from "@/lib/stagedProtocol";
import { packageSummary, TARIFF_CATEGORIES } from "@/lib/tariffs";
import type { CarePackage, DelayUnit, ProphyKind, ProtocolStep } from "@/lib/types";
import { useState } from "react";

const blank = (n = 0, unit: DelayUnit = "jour"): ProtocolStep => ({ id: uid("stp"), n, unit, title: "", kind: "autre" });
const start = (): PackageInput => ({ name: "", category: "autre", description: "", lines: [], steps: [blank()], clientNote: "", validDays: 30, status: "actif" });

/** Créer ou modifier un protocole par étapes : délai, titre, explication, montant ou actes du tarif. */
export default function ProtocolEditorModal({ pkg, species, onClose }: { species?: string[]; pkg?: CarePackage; onClose: () => void }) {
  const { db, run } = useDemo();
  const [v, setV] = useState<PackageInput>(() => (pkg ? { ...pkg, lines: pkg.lines.map((l) => ({ ...l })), steps: (pkg.steps ?? []).map((s) => ({ ...s })) } : { ...start(), species: species ?? [] }));
  const steps = v.steps ?? [];
  const setStep = (id: string, p: Partial<ProtocolStep>) => setV({ ...v, steps: steps.map((s) => (s.id === id ? { ...s, ...p } : s)) });
  const setLine = (id: string, p: Partial<PackageInput["lines"][number]>) => setV({ ...v, lines: v.lines.map((l) => (l.id === id ? { ...l, ...p } : l)) });
  const acts = (db.tariffs ?? []).filter((t) => t.status === "actif").map((t) => ({ value: t.id, label: `${t.name} — ${formatXOF(t.price)}` }));
  const products = db.products.filter((p) => p.status === "actif" && p.salePrice > 0).map((p) => ({ value: p.id, label: `${p.name} — ${formatXOF(p.salePrice)}` }));
  const total = packageSummary(db, { id: "x", code: "", ...v, lines: v.lines.map((l) => ({ ...l, id: l.id ?? "" })) }).total;
  const save = () => { if (run(savePackage, { ...v, lines: v.lines.filter((l) => l.refId) }).ok) onClose(); };
  return (
    <AppModal
      isOpen
      onClose={onClose}
      size="xl"
      title={pkg ? `Modifier ${pkg.name}` : "Nouveau protocole par étapes"}
      description="Pour un voyage, une suite de vaccins ou un suivi : ce qu'on fait, quand, pourquoi et à quel prix."
      footer={<><span className="me-auto text-theme-sm text-gray-600 dark:text-gray-400">Total {formatXOF(total)}</span><Button size="sm" variant="outline" onClick={onClose}>Annuler</Button><Button size="sm" onClick={save} disabled={!v.name.trim() || !steps.length || steps.some((s) => !s.title.trim())}>Enregistrer</Button></>}
    >
      <div className="space-y-4" data-testid="protocol-editor">
        <FormGrid cols={3}>
          <TextField label="Nom du protocole" required className="sm:col-span-2" value={v.name} onChange={(x) => setV({ ...v, name: x })} placeholder="Ex. : Voyage vers la France, chien" />
          <SelectField label="Catégorie" value={v.category} onChange={(x) => setV({ ...v, category: x })} options={TARIFF_CATEGORIES} />
        </FormGrid>
        <SpeciesPicker value={v.species ?? []} onChange={(x) => setV({ ...v, species: x })} />
        {steps.map((s, i) => (
          <section key={s.id} aria-label={`Étape ${i + 1}`} className="space-y-3 rounded-2xl border border-gray-200 p-3 sm:p-4 dark:border-gray-800">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-gray-900 dark:text-white">Étape {i + 1} : {whenText(s, steps)}</h4>
              {steps.length > 1 && (steps.some((x) => x.after === s.id) ? <span className="text-theme-xs text-gray-500">Une autre étape compte depuis celle-ci</span> : <Button size="xs" variant="ghost" onClick={() => setV({ ...v, steps: steps.filter((x) => x.id !== s.id), lines: v.lines.filter((l) => l.stepId !== s.id) })}>Retirer l&apos;étape</Button>)}
            </div>
            <FormGrid cols={3}>
              {steps.length > 1 && <SelectField label="Compter à partir de" className="sm:col-span-3" value={s.after ?? ""} onChange={(x) => setStep(s.id, { after: x || undefined })} allowEmpty placeholder="Jour 0 (départ)" options={steps.map((x, k) => ({ x, k })).filter(({ x }) => x.id !== s.id && !dependents(steps, s.id).has(x.id)).map(({ x, k }) => ({ value: x.id, label: `Étape ${k + 1} : ${x.title.trim() || "sans titre"}` }))} />}
              <NumberField label={s.after ? "Délai après cette étape" : "Délai après le jour 0"} value={s.n} min={0} onChange={(x) => setStep(s.id, { n: Number.isFinite(x) ? Math.max(0, Math.round(x)) : 0 })} hint={s.after ? "0 : le même jour qu'elle" : "0 : le jour du départ"} />
              <SelectField label="Unité" value={s.unit} onChange={(x) => setStep(s.id, { unit: x as DelayUnit })} options={DELAY_UNITS} />
              <SelectField label="Dans le dossier de l'animal" value={s.kind} onChange={(x) => setStep(s.id, { kind: x as ProphyKind })} options={STEP_KINDS} />
              <TextField label="Quoi faire" required className="sm:col-span-2" value={s.title} onChange={(x) => setStep(s.id, { title: x })} placeholder="Ex. : prise de sang" />
              <NumberField label="Montant" suffix="FCFA" value={s.price ?? NaN} min={0} step={500} onChange={(x) => setStep(s.id, { price: Number.isFinite(x) ? x : undefined })} hint="Ou ajoutez des actes du tarif" />
            </FormGrid>
            <TextAreaField label="Pourquoi (commentaire pour le client)" rows={2} value={s.why ?? ""} onChange={(x) => setStep(s.id, { why: x })} placeholder="Expliquez en quoi ça consiste et pourquoi c'est nécessaire" />
            {v.lines.filter((l) => l.stepId === s.id).map((l) => (
              <div key={l.id} className="grid grid-cols-[1fr_5rem_auto] items-end gap-2">
                <SelectField label={l.kind === "acte" ? "Acte" : "Produit"} value={l.refId} onChange={(x) => setLine(l.id!, { refId: x })} options={l.kind === "acte" ? acts : products} />
                <NumberField label="Qté" value={l.qty} min={1} onChange={(x) => setLine(l.id!, { qty: x })} />
                <Button size="sm" variant="ghost" className="mb-1" title="Retirer" onClick={() => setV({ ...v, lines: v.lines.filter((x) => x.id !== l.id) })}><TrashBinIcon className="size-4" /></Button>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              {acts.length > 0 && <Button size="xs" variant="outline" startIcon={<PlusIcon />} onClick={() => setV({ ...v, lines: [...v.lines, { id: uid("pl"), kind: "acte", refId: "", qty: 1, phase: "pendant", stepId: s.id }] })}>Acte du tarif</Button>}
              <Button size="xs" variant="outline" startIcon={<PlusIcon />} onClick={() => setV({ ...v, lines: [...v.lines, { id: uid("pl"), kind: "produit", refId: "", qty: 1, phase: "pendant", stepId: s.id }] })}>Produit</Button>
            </div>
          </section>
        ))}
        <Button size="sm" variant="outline" startIcon={<PlusIcon />} onClick={() => setV({ ...v, steps: [...steps, blank((steps.at(-1)?.n ?? 0) + 1, steps.length === 1 ? "mois" : steps.at(-1)!.unit)] })}>Ajouter une étape</Button>
        <FormGrid cols={3}>
          <TextAreaField label="Consignes générales au client" className="sm:col-span-2" rows={2} value={v.clientNote ?? ""} onChange={(x) => setV({ ...v, clientNote: x })} placeholder="Ex. : apporter le carnet de santé à chaque étape" />
          <NumberField label="Validité du devis" suffix="jours" value={v.validDays} min={1} onChange={(x) => setV({ ...v, validDays: x })} />
        </FormGrid>
        <CheckField label="Protocole actif" checked={v.status === "actif"} onChange={(x) => setV({ ...v, status: x ? "actif" : "inactif" })} />
      </div>
    </AppModal>
  );
}
