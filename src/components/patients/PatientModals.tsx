"use client";

import VitalField, { useVitalNorm } from "@/components/common/VitalField";
import AppModal from "@/components/common/AppModal";
import { apiMode } from "@/lib/api";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import DemoNotice from "@/components/common/DemoNotice";
import { FormGrid, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { clientOutstanding } from "@/lib/calc";
import { formatXOF, isoLocal } from "@/lib/format";
import { addVaccination, addVital, declareDeath, transferOwnership } from "@/lib/services/patientsService";
import type { Patient } from "@/lib/types";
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
  const [v, setV] = useState({ date: "", weightKg: NaN, temperature: NaN, heartRate: NaN, respRate: NaN, bcs: NaN });
  useEffect(() => {
    if (isOpen) setV({ date: isoLocal(), weightKg: NaN, temperature: NaN, heartRate: NaN, respRate: NaN, bcs: NaN });
  }, [isOpen]);
  const opt = (n: number) => (Number.isFinite(n) ? n : undefined);
  const vnorm = useVitalNorm(patient.species, patient.birthDate);
  const save = () => run(addVital, { patientId: patient.id, vital: { date: v.date, weightKg: v.weightKg, temperature: opt(v.temperature), heartRate: opt(v.heartRate), respRate: opt(v.respRate), bcs: opt(v.bcs) } }).ok && onClose();
  return (
    <AppModal isOpen={isOpen} onClose={onClose} title="Enregistrer des constantes" description="Les constantes sont datées et attribuées à l'utilisateur connecté." footer={<Footer onClose={onClose} onSave={save} disabled={!(v.weightKg > 0)} />}>
      <FormGrid>
        <TextField label="Date et heure" type="datetime-local" value={v.date} onChange={(x) => setV({ ...v, date: x })} />
        <NumberField label="Poids" required suffix="kg" value={v.weightKg} onChange={(x) => setV({ ...v, weightKg: x })} min={0} step={0.1} />
        <VitalField field="temperature" norm={vnorm} value={opt(v.temperature)} onChange={(x) => setV({ ...v, temperature: x ?? NaN })} />
        <VitalField field="heartRate" norm={vnorm} value={opt(v.heartRate)} onChange={(x) => setV({ ...v, heartRate: x ?? NaN })} />
        <VitalField field="respRate" norm={vnorm} value={opt(v.respRate)} onChange={(x) => setV({ ...v, respRate: x ?? NaN })} />
        <SelectField label="Note d'état corporel" value={Number.isFinite(v.bcs) ? String(v.bcs) : ""} onChange={(x) => setV({ ...v, bcs: x ? Number(x) : NaN })} options={BCS_OPTIONS} allowEmpty placeholder="—" hint="Sur 9 : 4–5 idéal, 6 surpoids léger, 7 et plus surpoids" />
      </FormGrid>
    </AppModal>
  );
}

export function VaccinationModal({ patient, isOpen, onClose }: { patient: Patient; isOpen: boolean; onClose: () => void }) {
  const { run, db } = useDemo();
  const [v, setV] = useState({ name: "", date: "", nextDue: "", lotRef: "" });
  useEffect(() => {
    if (isOpen) setV({ name: "", date: isoLocal().slice(0, 10), nextDue: "", lotRef: "" });
  }, [isOpen]);
  const save = () => run(addVaccination, { patientId: patient.id, vac: { name: v.name, date: v.date, nextDue: v.nextDue || undefined, lotRef: v.lotRef || undefined } }).ok && onClose();
  return (
    <AppModal isOpen={isOpen} onClose={onClose} title="Vaccination et rappel" footer={<Footer onClose={onClose} onSave={save} disabled={!v.name.trim()} />}>
      <div className="space-y-4">
        <DemoNotice>{db.settings.vaccineReminderNote}</DemoNotice>
        <FormGrid>
          <SelectField label="Vaccin" required value={v.name} onChange={(x) => setV({ ...v, name: x })} options={db.products.filter((p) => p.category === "vaccin").map((p) => ({ value: p.name, label: p.name }))} />
          <TextField label="Référence de lot" value={v.lotRef} onChange={(x) => setV({ ...v, lotRef: x })} />
          <TextField label="Date d'administration" type="date" value={v.date} onChange={(x) => setV({ ...v, date: x })} />
          <TextField label="Prochain rappel (saisi par le vétérinaire)" type="date" value={v.nextDue} onChange={(x) => setV({ ...v, nextDue: x })} hint="Laisser vide si aucun rappel" />
        </FormGrid>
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
