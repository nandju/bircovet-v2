"use client";
import { ClOwner } from "@/components/common/DailyTools";

import { SelectField, TextField } from "@/components/form/Field";
import { CI_PLACES, districtsFor } from "@/lib/ciPlaces";
import type { ClientInput } from "@/lib/services/clientsService";
import type { ClientSegment } from "@/lib/types";
import { EMPTY_CLIENT } from "./ClientForm";

export type NewOwner = Pick<ClientInput, "civility" | "type" | "name" | "phoneCode" | "phone" | "email" | "city" | "address">;
export const EMPTY_OWNER: NewOwner = { type: "particulier", name: "", phoneCode: "+225", phone: "", email: "", city: "", address: "" };

/** Le nouveau client à créer en même temps (patient, exploitation) : fiche courte, complétée plus tard. */
export const ownerInput = (o: NewOwner, segment?: ClientSegment): ClientInput => ({ ...EMPTY_CLIENT, ...o, civility:o.type==="particulier"?o.civility:undefined, name: o.name.trim(), phone: o.phone.trim(), commPrefs: { sms: true, whatsapp: true, email: !!o.email.trim(), call: true }, segment: segment ?? EMPTY_CLIENT.segment });

export const ownerErrors = (o: NewOwner): Record<string, string> => {
  const e: Record<string, string> = {};
  if (!o.name.trim()) e.ownerName = "Nom du propriétaire obligatoire.";
  if (!o.phone.trim()) e.ownerPhone = "Téléphone obligatoire.";
  return e;
};

/** Fiche du nouveau propriétaire, dépliée dans le formulaire du patient ou de l'exploitation. */
export default function NewOwnerFields({ value, onChange, errors = {}, title = "Nouveau propriétaire" }: { value: NewOwner; onChange: (v: NewOwner) => void; errors?: Record<string, string>; title?: string }) {
  const set = <K extends keyof NewOwner>(k: K, x: NewOwner[K]) => onChange({ ...value, [k]: x });
  return (
    <fieldset className="grid grid-cols-1 gap-3 rounded-2xl border border-brand-200 bg-brand-25 p-3 sm:grid-cols-2 dark:border-brand-500/30 dark:bg-brand-500/5">
      <legend className="px-1 text-sm font-semibold text-brand-800 dark:text-brand-300">{title}</legend>
      <SelectField label="Type" value={value.type} onChange={(x) => set("type", x as NewOwner["type"])} options={[{ value: "particulier", label: "Particulier" }, { value: "entreprise", label: "Entreprise / élevage / société" }]} />
      {value.type==="particulier"&&<ClOwner value={value.civility} set={x=>set("civility",x)}/>}
      <TextField label={value.type === "entreprise" ? "Raison sociale" : "Nom et prénoms"} required value={value.name} onChange={(x) => set("name", x)} error={errors.ownerName} />
      <div className="grid grid-cols-[5.5rem_1fr] gap-2">
        <TextField label="Indicatif" value={value.phoneCode} onChange={(x) => set("phoneCode", x)} />
        <TextField label="Téléphone" required type="tel" value={value.phone} onChange={(x) => set("phone", x)} error={errors.ownerPhone} />
      </div>
      <TextField label="E-mail" type="email" value={value.email} onChange={(x) => set("email", x)} />
      <TextField label="Ville / commune" value={value.city} onChange={(x) => set("city", x)} suggestions={CI_PLACES} placeholder="Tapez « Yo » pour Yopougon…" />
      <TextField label="Quartier / adresse" value={value.address} onChange={(x) => set("address", x)} suggestions={districtsFor(value.city)} />
      <p className="text-theme-xs text-gray-500 sm:col-span-2">Le dossier client est créé en même temps ; complétez-le plus tard depuis sa fiche.</p>
    </fieldset>
  );
}
