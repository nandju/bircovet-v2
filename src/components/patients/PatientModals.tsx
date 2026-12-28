"use client";
import {ConditionField} from "@/components/common/ConditionField";

import VitalField, { useVitalNorm } from "@/components/common/VitalField";
import AppModal from "@/components/common/AppModal";
import { apiMode } from "@/lib/api";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import DemoNotice from "@/components/common/DemoNotice";
import { CheckField, FormGrid, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import VaccinesEditor, { vaccineProducts } from "@/components/consultations/VaccinesEditor";
import { quickVaccination } from "@/lib/services/vaccinationService";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { clientOutstanding } from "@/lib/calc";
import { formatXOF, isoLocal, uid } from "@/lib/format";
import { addVaccination, addVital, correctVaccination, declareDeath, transferOwnership } from "@/lib/services/patientsService";
import type { Patient, Vaccination, VaccineGiven } from "@/lib/types";
import { Link } from "@/i18n/navigation";
import { useEffect, useState } from "react";

const Footer = ({ onClose, onSave, disabled, label = "Enregistrer" }: { onClose: () => void; onSave: () => void; disabled?: boolean; label?: string }) => (
  <>
    <Button variant="outline" size="sm" onClick={onClose}>
      Annuler
    </Button>
    <Button size="sm" onClick={onSave} disabled={disabled}>
      {label}
    </Button>
  </>
);

export const BCS_OPTIONS = [
  { value: "1", label: "1 — cachexie" },
  { value: "2", label: "2 — très maigre" },
  { value: "3", label: "3 — maigre" },
  { value: "4", label: "4 — idéal (svelte)" },
  { value: "5", label: "5 — idéal" },
  { value: "6", label: "6 — léger surpoids" },
  { value: "7", label: "7 — surpoids" },
  { value: "8", label: "8 — obèse" },
  { value: "9", label: "9 — obésité sévère" },
];

export function VitalModal({ patient, isOpen, onClose }: { patient: Patient; isOpen: boolean; onClose: () => void }) {
  const { run } = useDemo();
  const [v, setV] = useState({ condition:undefined as import("@/lib/condition").Condition|undefined,date: "", weightKg: NaN, temperature: NaN, heartRate: NaN, respRate: NaN, bcs: NaN });
  useEffect(() => {
    if (isOpen) setV({ condition:undefined,date: isoLocal(), weightKg: NaN, temperature: NaN, heartRate: NaN, respRate: NaN, bcs: NaN });
  }, [isOpen]);
  const opt = (n: number) => (Number.isFinite(n) ? n : undefined);
  const vnorm = useVitalNorm(patient.species, patient.birthDate);
  const save = () => run(addVital, { patientId: patient.id, vital: { date: v.date, weightKg: v.weightKg, temperature: opt(v.temperature), heartRate: opt(v.heartRate), respRate: opt(v.respRate), bcs: opt(v.bcs),condition:v.condition } }).ok && onClose();
  return (
    <AppModal isOpen={isOpen} onClose={onClose} title="Enregistrer des constantes" description="Les constantes sont datées et attribuées à l'utilisateur connecté." footer={<Footer onClose={onClose} onSave={save} disabled={!(v.weightKg > 0)} />}>
      <FormGrid>
        <TextField label="Date et heure" type="datetime-local" value={v.date} onChange={(x) => setV({ ...v, date: x })} />
        <NumberField label="Poids" required suffix="kg" value={v.weightKg} onChange={(x) => setV({ ...v, weightKg: x })} min={0} step={0.1} />
        <VitalField field="temperature" norm={vnorm} value={opt(v.temperature)} onChange={(x) => setV({ ...v, temperature: x ?? NaN })} />
        <VitalField field="heartRate" norm={vnorm} value={opt(v.heartRate)} onChange={(x) => setV({ ...v, heartRate: x ?? NaN })} />
        <VitalField field="respRate" norm={vnorm} value={opt(v.respRate)} onChange={(x) => setV({ ...v, respRate: x ?? NaN })} />
        <ConditionField species={patient.species} kg={v.weightKg} previous={patient.vitals.at(-1)?.weightKg} value={v.condition} legacy={v.bcs} change={(condition,bcs)=>setV({...v,condition,bcs:bcs??NaN})}/>
      </FormGrid>
    </AppModal>
  );
}

export function VaccinationModal({ patient, isOpen, onClose, preset, onDone }: { patient: Patient; isOpen: boolean; onClose: () => void; preset?: { productId?: string; nextDue?: string; planId?: string; stepId?: string; label: string }; onDone?: (consultationId?: string) => void }) {
  const { run, db, user } = useDemo();
  const opts = useOptions();
  const [mode, setMode] = useState<"ici" | "ailleurs">("ici");
  const [v, setV] = useState({ name: "", date: "", nextDue: "", lotRef: "" });
  const [q, setQ] = useState<{ vetId: string; date: string; vaccines: VaccineGiven[]; examPrice: number; fit: boolean; note: string }>({ vetId: "", date: "", vaccines: [], examPrice: 0, fit: true, note: "" });
  useEffect(() => {
    if (!isOpen) return;
    const day = isoLocal().slice(0, 10);
    setMode("ici");
    setV({ name: "", date: day, nextDue: "", lotRef: "" });
    const first = db.products.find((x) => x.id === preset?.productId) ?? vaccineProducts(db.products, patient.species)[0];
    setQ({ vetId: opts.vets.some((o) => o.value === user?.id) && user ? user.id : (opts.vets[0]?.value ?? ""), date: day, vaccines: first ? [{ id: uid("vg"), productId: first.id, qty: 1, price: Math.round(first.salePrice), nextDue: preset?.nextDue }] : [], examPrice: 0, fit: true, note: "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);
  const save = () =>
    mode === "ici"
      ? (() => { const r = run(quickVaccination, { patientId: patient.id, ...q, planId: preset?.planId, stepId: preset?.stepId }); if (r.ok) { onDone?.(r.data); onClose(); } })()
      : run(addVaccination, { patientId: patient.id, vac: { name: v.name, date: v.date, nextDue: v.nextDue || undefined, lotRef: v.lotRef || undefined } }).ok && onClose();
  const total = q.vaccines.reduce((s, x) => s + (x.price || 0), 0) + (q.examPrice || 0);
  return (
    <AppModal isOpen={isOpen} onClose={onClose} title={preset ? `Vaccination : ${preset.label}` : "Vaccination"} footer={<Footer onClose={onClose} onSave={save} disabled={mode === "ici" ? !q.vaccines.length || !q.vetId : !v.name.trim()} label={mode === "ici" ? `Enregistrer${total ? ` (${formatXOF(total)})` : ""}` : "Enregistrer"} />}>
      <div className="space-y-4">
        {!preset && <div role="radiogroup" aria-label="Où le vaccin a été fait" className="inline-flex rounded-xl bg-gray-100 p-1 text-sm dark:bg-white/5">
          {([["ici", "Fait ici (stock + facture)"], ["ailleurs", "Fait ailleurs ou ancien (carnet seul)"]] as const).map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={mode === k} onClick={() => setMode(k)} className={`rounded-lg px-3 py-1.5 ${mode === k ? "bg-white font-medium shadow-sm dark:bg-gray-800" : "text-gray-600"}`}>{label}</button>
          ))}
        </div>}
        {!preset && mode === "ici" && db.patients.some((x) => x.ownerId === patient.ownerId && x.id !== patient.id && x.vitalStatus === "vivant" && !x.archived) && <p className="text-theme-sm text-gray-600 dark:text-gray-400">Le client est venu avec plusieurs animaux ? <Link className="font-medium text-brand-600 underline" href={`/consultations/groupe?client=${patient.ownerId}`}>Vaccination groupée</Link></p>}
        {mode === "ici" ? (
          <>
            <DemoNotice>La dose sort du stock, le carnet est rempli avec le lot et le rappel, et la ligne est prête à facturer. Rien ne va sur l&apos;ordonnance.</DemoNotice>
            <FormGrid>
              <SelectField label="Vétérinaire" required value={q.vetId} onChange={(x) => setQ({ ...q, vetId: x })} options={opts.vets} />
              <TextField label="Date" type="date" value={q.date} onChange={(x) => setQ({ ...q, date: x })} />
            </FormGrid>
            <VaccinesEditor items={q.vaccines} onChange={(x) => setQ({ ...q, vaccines: x })} species={patient.species} date={q.date} />
            <FormGrid>
              <NumberField label="Examen avant vaccination facturé" value={q.examPrice} onChange={(x) => setQ({ ...q, examPrice: x || 0 })} min={0} step={500} suffix="FCFA" hint="0 : non facturé" />
              <TextField label="Remarque (facultatif)" value={q.note} onChange={(x) => setQ({ ...q, note: x })} />
            </FormGrid>
            <CheckField label="Animal examiné et apte à la vaccination" checked={q.fit} onChange={(x) => setQ({ ...q, fit: x })} hint="Coché par le vétérinaire responsable : la fiche est validée tout de suite. Sinon, elle attend sa validation." />
          </>
        ) : (
          <>
            <DemoNotice>{db.settings.vaccineReminderNote}</DemoNotice>
            <FormGrid>
              <TextField label="Vaccin" required value={v.name} onChange={(x) => setV({ ...v, name: x })} hint="Ex. vaccin fait dans une autre clinique" />
              <TextField label="Référence de lot" value={v.lotRef} onChange={(x) => setV({ ...v, lotRef: x })} />
              <TextField label="Date d'administration" type="date" value={v.date} onChange={(x) => setV({ ...v, date: x })} />
              <TextField label="Prochain rappel (saisi par le vétérinaire)" type="date" value={v.nextDue} onChange={(x) => setV({ ...v, nextDue: x })} hint="Laisser vide si aucun rappel" />
            </FormGrid>
          </>
        )}
      </div>
    </AppModal>
  );
}

export function TransferModal({ patient, isOpen, onClose }: { patient: Patient; isOpen: boolean; onClose: () => void }) {
  const { run, db } = useDemo();
  const opts = useOptions();
  const [v, setV] = useState({ newOwnerId: "", reason: "", date: "" });
  useEffect(() => {
    if (isOpen) setV({ newOwnerId: "", reason: "", date: isoLocal().slice(0, 10) });
  }, [isOpen]);
  const debt = clientOutstanding(db, patient.ownerId);
  const save = () => run(transferOwnership, { patientId: patient.id, ...v }).ok && onClose();
  return (
    <AppModal isOpen={isOpen} onClose={onClose} title="Cession de propriété" footer={<Footer onClose={onClose} onSave={save} disabled={!v.newOwnerId || !v.reason.trim()} label="Enregistrer la cession" />}>
      <div className="space-y-4">
        <DemoNotice tone="warning">
          L&apos;historique des propriétaires est conservé. {debt > 0 ? `L'ancien propriétaire conserve ses impayés (${formatXOF(debt)}) : ` : ""}les dettes antérieures ne sont jamais transférées automatiquement au nouveau propriétaire.
        </DemoNotice>
        <SelectField label="Nouveau propriétaire" required value={v.newOwnerId} onChange={(x) => setV({ ...v, newOwnerId: x })} options={opts.clients.filter((o) => o.value !== patient.ownerId)} />
        <TextField label="Date de cession" type="date" value={v.date} onChange={(x) => setV({ ...v, date: x })} />
        <TextAreaField label="Motif" required value={v.reason} onChange={(x) => setV({ ...v, reason: x })} rows={2} />
      </div>
    </AppModal>
  );
}

export function DeathDialog({ patient, isOpen, onClose }: { patient: Patient; isOpen: boolean; onClose: () => void }) {
  const { run } = useDemo();
  const [date, setDate] = useState("");
  useEffect(() => {
    if (isOpen) setDate(isoLocal().slice(0, 10));
  }, [isOpen]);
  return (
    <ConfirmDialog
      isOpen={isOpen}
      onClose={onClose}
      title="Déclarer le décès"
      tone="danger"
      message="Cette action modifie le statut vital, annule les rendez-vous futurs et est tracée au journal. Elle nécessite une confirmation explicite."
      reasonLabel={apiMode ? "Motif / circonstances" : "Motif / circonstances (fictif)"}
      typedConfirmation={patient.name}
      confirmLabel="Confirmer le décès"
      onConfirm={(reason) => run(declareDeath, { patientId: patient.id, date, reason, confirm: patient.name }).ok}
    >
      <TextField label="Date du décès" type="date" value={date} onChange={setDate} />
    </ConfirmDialog>
  );
}

/** Corriger une ligne du carnet saisie à la main. */
export function CorrectVaccinationModal({ patientId, vac, onClose }: { patientId: string; vac: Vaccination; onClose: () => void }) {
  const { run, today } = useDemo();
  const [v, setV] = useState({ name: vac.name, date: vac.date.slice(0, 10), lotRef: vac.lotRef ?? "", nextDue: vac.nextDue?.slice(0, 10) ?? "" });
  return (
    <AppModal isOpen onClose={onClose} title="Corriger ce vaccin" footer={<Footer onClose={onClose} onSave={() => run(correctVaccination, { patientId, vaccinationId: vac.id, ...v }).ok && onClose()} disabled={!v.name.trim()} label="Enregistrer" />}>
      <FormGrid>
        <TextField label="Vaccin" required value={v.name} onChange={(x) => setV({ ...v, name: x })} />
        <TextField label="Date d'administration" type="date" max={today} value={v.date} onChange={(x) => setV({ ...v, date: x })} />
        <TextField label="Référence de lot" value={v.lotRef} onChange={(x) => setV({ ...v, lotRef: x })} />
        <TextField label="Prochain rappel" type="date" value={v.nextDue} onChange={(x) => setV({ ...v, nextDue: x })} hint="Laisser vide si aucun rappel" />
      </FormGrid>
    </AppModal>
  );
}
