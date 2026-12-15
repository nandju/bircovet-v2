"use client";

import AppModal from "@/components/common/AppModal";
import { FormGrid, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { formatDate, uid } from "@/lib/format";
import { LAB_SOURCES, LAB_SPECIES_LABEL, labSpecies, SPECIES_SOURCE } from "@/lib/labRefs";
import { saveLabResult } from "@/lib/services/labResultService";
import type { LabResult, Patient } from "@/lib/types";
import { compressImage } from "@/utils/image";
import { useEffect, useState } from "react";
import LabValuesGrid, { fromRaw, toRaw } from "./LabValuesGrid";

/** Saisie ou modification d'analyses de sang : valeurs du bulletin, normes du labo, photos du bulletin papier. */
export default function LabResultModal({ patient, open, onClose, result, consultationId }: { patient: Patient; open: boolean; onClose: () => void; result?: LabResult; consultationId?: string }) {
  const { db, run, today } = useDemo();
  const species = labSpecies(patient.species);
  const [date, setDate] = useState(today);
  const [lab, setLab] = useState("");
  const [consult, setConsult] = useState<string | undefined>(consultationId);
  const [raw, setRaw] = useState<ReturnType<typeof toRaw>>({});
  const [labRefs, setLabRefs] = useState<Record<string, [number, number]>>({});
  const [photos, setPhotos] = useState<LabResult["photos"]>([]);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setDate(result?.date ?? today);
    setLab(result?.lab ?? "");
    setConsult(result?.consultationId ?? consultationId);
    setRaw(result ? toRaw(result.values) : {});
    setLabRefs(result?.labRefs ?? {});
    setPhotos(result?.photos ?? []);
    setComment(result?.comment ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, result?.id]);
  const consults = db.consultations.filter((c) => c.patientId === patient.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 15);
  const addPhotos = async (files: FileList | null) => {
    if (!files) return;
    setBusy(true);
    const imgs: LabResult["photos"] = [];
    for (const f of Array.from(files).slice(0, 6 - photos.length)) {
      try { imgs.push({ id: uid("img"), dataUrl: await compressImage(f, 1600, 0.75), caption: "" }); } catch { /* fichier ignoré */ }
    }
    setPhotos((p) => [...p, ...imgs]);
    setBusy(false);
  };
  const save = () => {
    const r = run(saveLabResult, { id: result?.id, patientId: patient.id, consultationId: consult, date, lab, values: fromRaw(raw), labRefs, photos, comment });
    if (r.ok) onClose();
  };
  return (
    <AppModal isOpen={open} onClose={onClose} size="xl" title={result ? `Analyses de sang ${result.code}` : "Saisir des analyses de sang"}
      description={`${patient.name} · ${species ? LAB_SPECIES_LABEL[species] : `${patient.species} : pas de normes dans Cliva, saisissez celles du laboratoire`}`}
      footer={<><Button variant="outline" onClick={onClose}>Annuler</Button><Button variant="accent" onClick={save} disabled={busy}>Enregistrer dans le dossier</Button></>}>
      <div className="space-y-4">
        <FormGrid>
          <TextField label="Date du prélèvement" type="date" value={date.slice(0, 10)} onChange={setDate} max={today} />
          <TextField label="Laboratoire ou appareil (facultatif)" value={lab} onChange={setLab} placeholder="Ex. analyseur de la clinique, LANADA" />
          <SelectField label="Consultation liée" value={consult ?? ""} onChange={(x) => setConsult(x || undefined)} options={consults.map((c) => ({ value: c.id, label: `${c.code} · ${formatDate(c.date.slice(0, 10))} · ${c.reason}` }))} allowEmpty placeholder="Aucune" />
        </FormGrid>
        <div>
          <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">Photo du bulletin papier ({photos.length}/6)</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {photos.map((im, i) => (
              <div key={im.id} className="rounded-xl border border-gray-200 p-2 dark:border-gray-700">
                {/* eslint-disable-next-line @next/next/no-img-element -- image locale */}
                <a href={im.dataUrl} target="_blank" rel="noreferrer"><img src={im.dataUrl} alt={im.caption || `Bulletin ${i + 1}`} className="aspect-[3/4] w-full rounded-lg object-cover" /></a>
                <button type="button" className="mt-1 text-theme-xs text-error-600" onClick={() => setPhotos(photos.filter((x) => x.id !== im.id))}>Retirer</button>
              </div>
            ))}
            {photos.length < 6 && (
              <label className="flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-gray-300 p-2 text-center text-theme-sm text-brand-600 dark:border-gray-700">
                {busy ? "Préparation…" : <>📷 Photographier ou choisir le bulletin<span className="text-theme-xs text-gray-500">La photo seule suffit ; les valeurs peuvent être saisies plus tard</span></>}
                <input type="file" accept="image/*" capture="environment" multiple className="hidden" onChange={(e) => { void addPhotos(e.target.files); e.target.value = ""; }} />
              </label>
            )}
          </div>
        </div>
        <LabValuesGrid species={species} raw={raw} onChange={setRaw} labRefs={labRefs} onLabRefs={setLabRefs} />
        <TextAreaField label="Commentaire du vétérinaire" value={comment} onChange={setComment} rows={2} placeholder="Ex. anémie régénérative, contrôle à J7" />
        {species && <p className="text-theme-xs text-gray-500">Normes de Cliva : {LAB_SOURCES[SPECIES_SOURCE[species]]} Valeurs d&apos;adultes, indicatives, à valider ; celles du laboratoire priment.</p>}
      </div>
    </AppModal>
  );
}
