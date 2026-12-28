"use client";

import AppModal from "@/components/common/AppModal";
import { FormGrid, NumberField, SelectField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useRouter } from "@/i18n/navigation";
import { clientName } from "@/lib/calc";
import { guideOf, readiness } from "@/lib/reproCase";
import { createRepro, updateRepro } from "@/lib/services/reproService";
import type { Patient, ReproCase } from "@/lib/types";
import { youngKey } from "@/lib/young";
import { useState } from "react";
import { Points } from "./parts";

export const AGREEMENTS: Record<NonNullable<ReproCase["agreement"]>["kind"], string> = { aucun: "Aucun, ou même propriétaire", prix: "Prix de la saillie", petit: "Un petit réservé", autre: "Autre accord" };

/** Prévoir un accouplement, ou corriger le couple et l'accord entre propriétaires. */
export default function ReproForm({ edit, female, male, onClose }: { edit?: ReproCase; female?: string; male?: string; onClose: () => void }) {
  const { db, run, today } = useDemo();
  const router = useRouter();
  const [f, setF] = useState(edit?.femaleId ?? female ?? "");
  const [m, setM] = useState(edit ? edit.maleId ?? (edit.maleName ? "ext" : "") : male ?? "");
  const [ext, setExt] = useState(edit?.maleName ?? "");
  const [day, setDay] = useState(edit?.plannedOn ?? "");
  const [kind, setKind] = useState<keyof typeof AGREEMENTS>(edit?.agreement?.kind ?? "aucun");
  const [amount, setAmount] = useState(edit?.agreement?.amount ?? NaN);
  const [deal, setDeal] = useState(edit?.agreement?.note ?? "");
  const [note, setNote] = useState(edit?.note ?? "");
  const [done, setDone] = useState(false);
  const alive = db.patients.filter((p) => p.vitalStatus === "vivant" && !p.archived && guideOf(p));
  const opt = (p: Patient) => ({ value: p.id, label: `${p.name} · ${p.species}, ${p.breed || "race non précisée"} · ${clientName(db, p.ownerId)}` });
  const fem = db.patients.find((p) => p.id === f), mal = db.patients.find((p) => p.id === m);
  const key = fem ? youngKey(fem.species) : mal ? youngKey(mal.species) : undefined;
  const byName = (a: Patient, b: Patient) => a.name.localeCompare(b.name);
  const females = alive.filter((p) => p.sex === "femelle" && (fem || !mal || youngKey(p.species) === key)).sort(byName).map(opt);
  const males = alive.filter((p) => p.sex === "male" && (!key || youngKey(p.species) === key)).sort(byName).map(opt);
  const save = () => {
    if (done) return;
    const base = { maleId: m && m !== "ext" ? m : undefined, maleName: m === "ext" ? ext : undefined, plannedOn: day || undefined, agreement: { kind, amount: kind === "prix" && Number.isFinite(amount) ? amount : undefined, note: deal }, note };
    if (edit) { if (run(updateRepro, { id: edit.id, ...base }).ok) onClose(); return; }
    const r = run(createRepro, { femaleId: f, ...base });
    if (r.ok) { setDone(true); onClose(); router.push(`/reproduction/${r.data}`); }
  };
  return (
    <AppModal isOpen onClose={onClose} size="lg" title={edit ? "Modifier le dossier" : "Prévoir un accouplement"} footer={<><Button size="sm" variant="outline" onClick={onClose}>Annuler</Button><Button size="sm" variant="accent" onClick={save} disabled={!f || done}>{edit ? "Enregistrer" : "Ouvrir le dossier"}</Button></>}>
      <div className="space-y-4" data-testid="repro-form">
        <FormGrid>
          <SelectField label="Femelle" value={f} onChange={(v) => { setF(v); if (mal && youngKey(mal.species) !== youngKey(db.patients.find((p) => p.id === v)?.species)) setM(""); }} options={females} disabled={!!edit} className="sm:col-span-2" />
          <SelectField label="Mâle" value={m} onChange={setM} allowEmpty placeholder="À choisir plus tard" options={[{ value: "ext", label: "Mâle extérieur ou semence achetée" }, ...males]} className="sm:col-span-2" />
          {m === "ext" && <TextField label="Nom du mâle ou de la semence" value={ext} onChange={setExt} className="sm:col-span-2" />}
          <TextField label="Date envisagée (facultatif)" type="date" value={day} onChange={setDay} min={edit ? undefined : today} />
          <SelectField label="Accord entre propriétaires" value={kind} onChange={(v) => setKind(v as typeof kind)} options={Object.entries(AGREEMENTS).map(([value, label]) => ({ value, label }))} />
          {kind === "prix" && <NumberField label="Montant convenu (FCFA)" value={amount} onChange={setAmount} min={0} />}
          {kind !== "aucun" && <TextField label="Précisions de l'accord" value={deal} onChange={setDeal} placeholder="Choix du petit, date de paiement…" />}
          <TextField label="Note (facultatif)" value={note} onChange={setNote} className="sm:col-span-2" />
        </FormGrid>
        {kind === "prix" && <p className="text-theme-xs text-gray-500">Pour mémoire seulement : cet accord est entre les propriétaires, il n&apos;entre pas dans vos ventes.</p>}
        {f && <Points list={readiness(db, { femaleId: f, maleId: m === "ext" ? undefined : m || undefined }, today)} />}
      </div>
    </AppModal>
  );
}
