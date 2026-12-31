"use client";

import AppModal from "@/components/common/AppModal";
import { FormGrid, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import DoseQuick from "@/components/pharma/DoseQuick";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { patientName } from "@/lib/calc";
import { createTreatmentPlan, type PlanDrug, type TreatmentInput } from "@/lib/services/treatmentsService";
import { PlusIcon, TrashBinIcon } from "@/icons";
import { SLOT_PRESETS } from "@/lib/treatments";
import { useEffect, useState } from "react";
import { baseRole } from "@/lib/permissions";

const ROUTES = ["Voie orale", "Sous-cutanée", "Intramusculaire", "Intraveineuse", "Cutanée / locale", "Auriculaire", "Oculaire", "Dans l'eau de boisson", "Dans l'aliment"].map((r) => ({ value: r, label: r }));

/** « SC », « IM ou IV »… : la voie de la liste, seulement si elle est sans ambiguïté. */
const routeOf = (r?: string) => {
  const hit = ([[/\bSC\b|sous-cut/i, "Sous-cutanée"], [/\bIM\b|intramusc/i, "Intramusculaire"], [/\bIV\b|intravein/i, "Intraveineuse"], [/\bPO\b|orale|per os/i, "Voie orale"], [/eau de boisson/i, "Dans l'eau de boisson"]] as const).filter(([x]) => x.test(r ?? ""));
  return hit.length === 1 ? hit[0]![1] : undefined;
};

export default function TreatmentFormModal({ isOpen, onClose, preset }: { isOpen: boolean; onClose: () => void; preset?: Partial<TreatmentInput> }) {
  const { db, run, today, user } = useDemo();
  const opts = useOptions();
  const blank = (): TreatmentInput => ({ patientId: "", setting: "domicile", label: "", dose: "", route: "Voie orale", slots: SLOT_PRESETS[2], startDate: today, days: 5, vetId: user && (baseRole(user.roleId) === "vet" || user.roleId === "dg") ? user.id : "", instructions: "", ...preset });
  const [v, setV] = useState<TreatmentInput>(blank);
  const newDrug = (): PlanDrug => ({ label: "", productId: undefined, dose: "", route: "Voie orale", slots: SLOT_PRESETS[2] });
  const [drugs, setDrugs] = useState<PlanDrug[]>([newDrug()]);
  useEffect(() => {
    if (!isOpen) return;
    const b = blank();
    setV(b);
    setDrugs([{ label: b.label, productId: b.productId, dose: b.dose, route: b.route, slots: b.slots }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- réinitialisation à l'ouverture
  }, [isOpen]);
  const set = <K extends keyof TreatmentInput>(k: K, x: TreatmentInput[K]) => setV((s) => ({ ...s, [k]: x }));
  const stays = db.hospitalizations.filter((h) => h.status === "en_cours" && (!v.patientId || h.patientId === v.patientId));
  const setDrug = (i: number, x: Partial<PlanDrug>) => setDrugs((ds) => ds.map((d, j) => (j === i ? { ...d, ...x } : d)));
  const save = () => {
    const common = { patientId: v.patientId, setting: v.setting, hospitalizationId: v.hospitalizationId, consultationId: v.consultationId, startDate: v.startDate, days: v.days, vetId: v.vetId, responsibleId: v.responsibleId, instructions: v.instructions };
    if (run(createTreatmentPlan, { ...common, drugs }).ok) onClose();
  };
  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title="Mettre en place un traitement suivi"
      description="Ajoutez toutes les molécules de l'animal : elles apparaîtront ensemble, et chaque créneau se coche en une fois (équipe en clinique, propriétaire à domicile)."
      footer={<><Button size="sm" variant="outline" onClick={onClose}>Annuler</Button><Button size="sm" onClick={save}>Mettre en place {drugs.length > 1 ? `(${drugs.length} molécules)` : ""}</Button></>}
    >
      <div className="mb-4 grid grid-cols-2 gap-2">
        {(["hospitalisation", "domicile"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={v.setting === k} onClick={() => set("setting", k)} className={`cliva-press rounded-xl border px-3 py-2.5 text-start ${v.setting === k ? "border-brand-500 bg-brand-50 dark:bg-brand-500/10" : "border-gray-200 dark:border-gray-700"}`}>
            <span className="block text-sm font-semibold text-gray-800 dark:text-white/90">{k === "hospitalisation" ? "En hospitalisation" : "À domicile"}</span>
            <span className="block text-theme-xs text-gray-500">{k === "hospitalisation" ? "Les assistants cochent chaque prise" : "Le propriétaire confirme (appel, WhatsApp…)"}</span>
          </button>
        ))}
      </div>
      <FormGrid>
        <SelectField label="Patient" required value={v.patientId} onChange={(x) => setV((s) => ({ ...s, patientId: x, hospitalizationId: db.hospitalizations.find((h) => h.status === "en_cours" && h.patientId === x)?.id }))} options={opts.patientsOf()} />
        {v.setting === "hospitalisation" ? (
          <SelectField label="Séjour" required value={v.hospitalizationId ?? ""} onChange={(x) => set("hospitalizationId", x)} options={stays.map((h) => ({ value: h.id, label: `${h.code} — ${patientName(db, h.patientId)} (${h.cage})` }))} />
        ) : (
          <SelectField label="Suivi par (relances)" value={v.responsibleId ?? ""} onChange={(x) => set("responsibleId", x || undefined)} options={opts.users} allowEmpty placeholder="—" />
        )}
        <TextField label="Début" type="date" value={v.startDate} onChange={(x) => set("startDate", x)} />
        <NumberField label="Durée (jours)" value={v.days} onChange={(x) => set("days", x)} min={1} max={120} />
        <SelectField label="Vétérinaire prescripteur" required value={v.vetId} onChange={(x) => set("vetId", x)} options={opts.vets} />
        <TextAreaField label="Consignes" value={v.instructions ?? ""} onChange={(x) => set("instructions", x)} rows={2} className="sm:col-span-2" />
      </FormGrid>
      <div className="mt-4 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-gray-800 dark:text-white/90">Molécules ({drugs.length})</p>
          <Button size="xs" variant="outline" startIcon={<PlusIcon />} onClick={() => setDrugs([...drugs, newDrug()])}>Ajouter une molécule</Button>
        </div>
        {drugs.map((dr, i) => {
          const product = db.products.find((p) => p.id === dr.productId);
          return (
            <section key={i} className="rounded-2xl border border-gray-200 p-3 dark:border-gray-800">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-theme-xs font-semibold tracking-wide text-gray-500 uppercase">Molécule {i + 1}</span>
                {drugs.length > 1 && <Button size="xs" variant="ghost" title="Retirer" onClick={() => setDrugs(drugs.filter((_, j) => j !== i))}><TrashBinIcon className="size-4" /></Button>}
              </div>
              <FormGrid cols={3}>
                <SelectField label="Produit du stock" value={dr.productId ?? ""} onChange={(x) => setDrug(i, { productId: x || undefined })} options={opts.products} allowEmpty placeholder="Aucun (saisie libre)" />
                <TextField label="Médicament ou soin" value={dr.label} onChange={(x) => setDrug(i, { label: x })} placeholder={product?.name ?? "Ex. : amoxicilline + acide clavulanique"} />
                <TextField label="Dose par prise" required value={dr.dose} onChange={(x) => setDrug(i, { dose: x })} placeholder="Ex. : 1 comprimé de 250 mg" />
                <DoseQuick productId={dr.productId} patientId={v.patientId} onApply={(d) => setDrug(i, { dose: d.text, route: routeOf(d.route) ?? dr.route, label: dr.label || (product?.brandName ?? product?.name ?? "") })} />
                <SelectField label="Voie" value={dr.route} onChange={(x) => setDrug(i, { route: x })} options={ROUTES} />
                <SelectField label="Prises par jour" value={String(dr.slots.length)} onChange={(x) => setDrug(i, { slots: SLOT_PRESETS[Number(x)] })} options={[1, 2, 3, 4].map((n) => ({ value: String(n), label: `${n} fois` }))} />
                <TextField label="Horaires" value={dr.slots.join(", ")} onChange={(x) => setDrug(i, { slots: x.split(/[,; ]+/).map((y) => y.trim()).filter((y) => /^\d{1,2}:\d{2}$/.test(y)).map((y) => y.padStart(5, "0")) })} placeholder="08:00, 20:00" />
                <NumberField label="Durée propre (jours)" value={dr.days ?? Number.NaN} onChange={(x) => setDrug(i, { days: Number.isFinite(x) && x > 0 ? x : undefined })} min={1} max={120} hint={`Sinon ${v.days} jours comme le plan`} />
              </FormGrid>
            </section>
          );
        })}
      </div>
    </AppModal>
  );
}
