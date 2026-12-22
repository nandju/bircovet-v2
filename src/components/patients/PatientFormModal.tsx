"use client";
import { ClMap,ClHeight } from "@/components/common/DailyTools";
import { PatientSetting } from "@/components/common/WorkTools";
import { nacKindsFor } from "@/lib/nacGuide";

import PhotoInput from "@/components/common/PhotoInput";
import { PET_ICONS, patientEmoji } from "@/components/common/SpeciesIcon";
import AppModal from "@/components/common/AppModal";
import { apiMode } from "@/lib/api";
import { CheckField, FormGrid, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { optionsOf, SPECIES } from "@/lib/labels";
import { createPatient, updatePatient, type PatientInput } from "@/lib/services/patientsService";
import type { Patient } from "@/lib/types";
import { useEffect, useState } from "react";
import NewOwnerFields, { EMPTY_OWNER, ownerErrors, ownerInput, type NewOwner } from "@/components/clients/NewOwnerFields";
import { createClient } from "@/lib/services/clientsService";
import BreedField from "./BreedField";
import BirthDateField from "./BirthDateField";
import { isMapsUrl } from "@/lib/birthInput";

const EMPTY: PatientInput = { name: "", species: "Chien", breed: "", sex: "inconnu", birthDate: "", birthDateEstimated: false, chip: "", passport: "", insurance: "", color: "", ownerId: "", allergies: [], alerts: [] };

export default function PatientFormModal({ isOpen, onClose, patient, defaultOwnerId, onCreated }: { isOpen: boolean; onClose: () => void; patient?: Patient; defaultOwnerId?: string; onCreated?: (id: string) => void }) {
  const { run } = useDemo();
  const opts = useOptions();
  const [v, setV] = useState<PatientInput>(EMPTY);
  const [weight, setWeight] = useState(NaN);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [newOwner, setNewOwner] = useState(false);
  const [owner, setOwner] = useState<NewOwner>(EMPTY_OWNER);
  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setNewOwner(false);
    setOwner(EMPTY_OWNER);
    setWeight(NaN);
    setV(patient ? { ...EMPTY, ...patient } : { ...EMPTY, ownerId: defaultOwnerId ?? "" });
  }, [isOpen, patient, defaultOwnerId]);
  const set = <K extends keyof PatientInput>(k: K, val: PatientInput[K]) => setV((s) => ({ ...s, [k]: val }));

  const save = () => {
    const errs: Record<string, string> = {};
    if (!v.name.trim()) errs.name = "Obligatoire.";
    if (!v.ownerId && !(newOwner && !patient)) errs.ownerId = "Obligatoire.";
    if (newOwner && !patient) Object.assign(errs, ownerErrors(owner));
    if (!v.birthDate) errs.birthDate = "Indiquez la date, le mois, l'année ou l'âge.";
    if (v.mapsUrl && !isMapsUrl(v.mapsUrl)) errs.mapsUrl = "Collez un lien Google Maps (https://maps.app.goo.gl/… ou https://www.google.com/maps/…).";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    if (patient) {
      const { ownerId: _o, ...patch } = v;
      void _o;
      if (run(updatePatient, { id: patient.id, patch }).ok) onClose();
    } else {
      // Nouveau propriétaire : son dossier client est créé d'abord, puis le patient lui est rattaché.
      let ownerId = v.ownerId;
      if (newOwner) {
        const c = run(createClient, ownerInput(owner));
        if (!c.ok || !c.data) return;
        ownerId = c.data;
        setV((s) => ({ ...s, ownerId }));
        setNewOwner(false);
      }
      const r = run(createPatient, { ...v, ownerId, initialWeight: Number.isFinite(weight) ? weight : undefined });
      if (r.ok) {
        onClose();
        if (r.data) onCreated?.(r.data);
      }
    }
  };

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={patient ? `Modifier — ${patient.name}` : "Nouveau patient"}
      description={apiMode ? undefined : "Données vétérinaires fictives destinées au test de l'interface."}
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            Annuler
          </Button>
          <Button size="sm" onClick={save}>
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <PhotoInput label="Photo de l'animal" value={v.avatar} onChange={(x) => setV((s) => ({ ...s, avatar: x }))} alt={v.name || "Animal"} fallback={<span className="text-3xl">{patientEmoji(v)}</span>} />
        <div data-testid="icon-picker">
          <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">Icône de l&apos;animal <span className="font-normal text-gray-500">· proposée selon l&apos;espèce, à changer si besoin</span></p>
          <div className="flex flex-wrap gap-1.5">
            {PET_ICONS.map((e) => {
              const on = patientEmoji(v) === e;
              return <button key={e} type="button" aria-label={`Icône ${e}`} aria-pressed={on} onClick={() => set("icon", e === patientEmoji({ ...v, icon: undefined }) ? undefined : e)} className={`flex size-10 items-center justify-center rounded-xl border text-xl transition ${on ? "border-brand-500 bg-brand-50 dark:bg-brand-500/15" : "border-gray-200 hover:border-brand-300 dark:border-gray-700"}`}>{e}</button>;
            })}
          </div>
        </div>
        <FormGrid cols={3}>
          <TextField label="Nom de l'animal" required value={v.name} onChange={(x) => set("name", x)} error={errors.name} />
          <PatientSetting species={v.species} value={v.setting} change={setting=>setV({...v,setting})}/>
          <SelectField label="Espèce" required value={v.species} onChange={(x) => setV({...v,species:x,setting:undefined})} options={SPECIES.map((s) => ({ value: s, label: s }))} />
          {nacKindsFor(v.species).length > 0 && <SelectField label="Espèce précise" value={v.nacKind ?? ""} onChange={(x) => set("nacKind", x || undefined)} options={nacKindsFor(v.species).map((k) => ({ value: k.key, label: k.label }))} allowEmpty placeholder="À préciser" hint="Affiche les points à suivre en consultation" />}
          <BreedField species={v.species} value={v.breed} onChange={(x) => set("breed", x)} />
          <SelectField label="Sexe" value={v.sex} onChange={(x) => set("sex", x as PatientInput["sex"])} options={optionsOf("sex")} />
          <TextField label="Robe / couleur" value={v.color} onChange={(x) => set("color", x)} />
          <TextField label="Puce / identification" value={v.chip} onChange={(x) => set("chip", x)} />
          <TextField label="Passeport" value={v.passport} onChange={(x) => set("passport", x)} />
          <TextField label="Assurance" value={v.insurance} onChange={(x) => set("insurance", x)} />
          {!patient && <NumberField label="Poids initial" value={weight} onChange={setWeight} suffix="kg" min={0} step={0.1} />}
        </FormGrid>
        <BirthDateField birthDate={v.birthDate} precision={v.birthPrecision} error={errors.birthDate} onChange={(birthDate, birthPrecision, birthDateEstimated) => setV((s) => ({ ...s, birthDate, birthPrecision, birthDateEstimated }))} />
        <ClHeight value={v.withersCm} set={x=>set("withersCm",x)}/>
        <ClMap value={v.mapsUrl} query={""} set={url=>set("mapsUrl",url)}/>
        <TextField label="Localisation (lien Google Maps)" value={v.mapsUrl ?? ""} onChange={(x) => set("mapsUrl", x.trim() || undefined)} placeholder="https://maps.app.goo.gl/…" error={errors.mapsUrl} />
        {!patient ? (
          newOwner ? (
            <button type="button" className="text-sm font-medium text-brand-600 hover:underline" onClick={() => setNewOwner(false)}>← Choisir plutôt un client existant</button>
          ) : (
            <div>
              <SelectField label="Propriétaire" required value={v.ownerId} onChange={(x) => set("ownerId", x)} options={opts.clients} error={errors.ownerId} />
              <button type="button" className="mt-1 text-theme-xs font-medium text-brand-600 hover:underline" onClick={() => setNewOwner(true)}>+ Nouveau client (nouveau propriétaire)</button>
            </div>
          )
        ) : (
          <p className="text-theme-xs text-gray-500">Le changement de propriétaire se fait via « Cession de propriété » afin de conserver l&apos;historique.</p>
        )}
        {newOwner && !patient && <NewOwnerFields value={owner} onChange={setOwner} errors={errors} />}
        <div className="rounded-xl border border-brand-100 bg-brand-25 p-3 dark:border-brand-900 dark:bg-brand-500/5">
          <p className="mb-1.5 text-theme-xs font-semibold text-brand-800 dark:text-brand-300">Accords du propriétaire (à lui demander)</p>
          <div className="flex flex-col gap-1.5">
            <CheckField label="Souhaiter l'anniversaire de l'animal (message et petite offre à l'approche de la date)" checked={!!v.birthdayWish} onChange={(x) => set("birthdayWish", x)} />
            <CheckField label="Publier sa photo sur les réseaux de la clinique (anniversaire, conseils)" checked={!!v.socialConsent} onChange={(x) => set("socialConsent", x)} />
          </div>
          {v.birthDateEstimated && v.birthPrecision === "jour" && v.birthdayWish && <p className="mt-1.5 text-[11px] text-gray-500">Date de naissance estimée : l&apos;anniversaire sera fêté à cette date approximative.</p>}
        </div>
        <FormGrid>
          <TextAreaField label="Allergies (une par ligne)" rows={2} value={v.allergies.join("\n")} onChange={(x) => set("allergies", x.split("\n"))} />
          <TextAreaField label="Alertes cliniques / comportement (une par ligne)" rows={2} value={v.alerts.join("\n")} onChange={(x) => set("alerts", x.split("\n"))} />
        </FormGrid>
      </div>
    </AppModal>
  );
}
