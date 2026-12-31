"use client";

import AppModal from "@/components/common/AppModal";
import { FormGrid, SelectField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { phoneKey } from "@/lib/clientActivity";
import { formatXOF } from "@/lib/format";
import { invoiceTotal } from "@/lib/calc";
import { SPECIES } from "@/lib/labels";
import { linkExpress } from "@/lib/services/expressService";
import type { Invoice } from "@/lib/types";
import { useState } from "react";

const NEW = "__nouveau__";

/** Relier une vente à son animal : client connu ou nouveau, animal connu ou nouveau. */
export default function LinkSaleModal({ inv, onClose, onDone }: { inv: Invoice; onClose: () => void; onDone?: (consultationId?: string) => void }) {
  const { db, run } = useDemo();
  const opts = useOptions();
  const e = inv.express, contact = inv.saleInfo?.contact;
  const sold = db.clients.find((c) => c.id === inv.clientId && !c.isWalkIn);
  const phone0 = e?.phone ?? contact?.phone ?? "";
  const byPhone = phone0.replace(/\D/g, "").length >= 8 ? db.clients.find((c) => !c.isWalkIn && phoneKey(c.phone) === phoneKey(phone0)) : undefined;
  const [clientId, setClientId] = useState(sold?.id ?? byPhone?.id ?? (e?.owner || phone0 ? NEW : ""));
  const pets = db.patients.filter((p) => p.ownerId === clientId && !p.archived && p.vitalStatus === "vivant");
  const [patientId, setPatientId] = useState(e?.patientId ?? "");
  const [name, setName] = useState(e?.owner ?? contact?.name ?? "");
  const [phone, setPhone] = useState(phone0);
  const [pet, setPet] = useState(e?.pet ?? "");
  const [species, setSpecies] = useState(e?.species || "Chien");
  const [vetId, setVetId] = useState(e?.vetId ?? (opts.vets.length === 1 ? opts.vets[0]!.value : ""));
  const fresh = clientId === NEW;
  const guess = pets.find((p) => p.name.toLowerCase() === (e?.pet ?? "").toLowerCase())?.id;
  const chosen = fresh || !pets.length ? NEW : patientId || guess || (pets.length === 1 && !e?.pet ? pets[0]!.id : "");
  const newPet = chosen === NEW;
  const known = fresh && phone.replace(/\D/g, "").length >= 8 ? db.clients.find((c) => !c.isWalkIn && phoneKey(c.phone) === phoneKey(phone)) : undefined;
  const ready = !!clientId && !!vetId && !known && (!fresh || (name.trim() && phone.replace(/\D/g, "").length >= 8)) && (newPet ? !!pet.trim() : !!chosen);
  const save = () => {
    const r = run(linkExpress, { invoiceId: inv.id, vetId, ...(newPet ? { clientId: fresh ? undefined : clientId, client: fresh ? { name, phone } : undefined, patient: { name: pet, species } } : { patientId: chosen }) });
    if (r.ok) { onClose(); onDone?.(r.data?.consultationId); }
  };
  return (
    <AppModal isOpen onClose={onClose} size="lg" title={`Relier la vente ${inv.code}`} description={`${formatXOF(invoiceTotal(inv))} · ${inv.lines.map((l) => l.label).join(", ")}. L'argent et le stock ne changent pas.`}
      footer={<><Button size="sm" variant="outline" onClick={onClose}>Annuler</Button><Button size="sm" disabled={!ready} onClick={save}>Relier et ouvrir la consultation</Button></>}>
      <div className="space-y-4" data-testid="link-sale">
        <FormGrid>
          <SelectField label="Client" required value={clientId} disabled={!!sold} onChange={(x) => { setClientId(x); setPatientId(""); }} options={[{ value: NEW, label: "Nouveau client" }, ...opts.clients]} />
          {clientId && !fresh && pets.length > 0 && <SelectField label="Animal" required value={chosen} onChange={setPatientId} options={[...pets.map((p) => ({ value: p.id, label: `${p.name} · ${p.species}` })), { value: NEW, label: "Nouvel animal" }]} />}
          {fresh && <TextField label="Nom du propriétaire" required value={name} onChange={setName} />}
          {fresh && <TextField label="Téléphone" required type="tel" value={phone} onChange={setPhone} />}
          {clientId && newPet && <TextField label="Nom de l'animal" required value={pet} onChange={setPet} />}
          {clientId && newPet && <SelectField label="Espèce" value={species} onChange={setSpecies} options={SPECIES.map((s) => ({ value: s, label: s }))} />}
          <SelectField label="Vétérinaire responsable" required value={vetId} onChange={setVetId} options={opts.vets} />
        </FormGrid>
        {known && <p className="rounded-xl bg-warning-50 p-3 text-sm text-warning-800 dark:bg-warning-500/10 dark:text-warning-300">Ce numéro est déjà celui de <strong>{known.name}</strong>. <button type="button" className="font-medium underline" onClick={() => setClientId(known.id)}>Utiliser ce client</button></p>}
      </div>
    </AppModal>
  );
}
