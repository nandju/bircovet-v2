"use client";

import Thumb from "@/components/common/Thumb";
import { patientEmoji } from "@/components/common/SpeciesIcon";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { useDemo } from "@/context/DemoStoreContext";
import { patientThumb } from "@/lib/calc";
import { setPatientAvatar } from "@/lib/services/patientsService";
import type { Patient } from "@/lib/types";
import { squarePhoto } from "@/utils/image";
import { useRef, useState } from "react";

/** Miniature d'un animal (photo de profil, sinon pictogramme de l'espèce). */
export function PatientThumb({ patient, size = "sm", className }: { patient?: (Pick<Patient, "name" | "species" | "avatar" | "photos"> & Partial<Pick<Patient, "icon" | "nacKind">>) | null; size?: "xs" | "sm" | "md" | "lg" | "xl"; className?: string }) {
  return <Thumb src={patientThumb(patient)} alt={patient?.name ?? "Animal"} size={size} className={className} fallback={<span className="text-[1.4em] leading-none">{patientEmoji(patient ?? undefined)}</span>} />;
}

/** Grande photo de la fiche : un appui prend une photo (téléphone) ou en choisit une. */
export default function PatientAvatar({ patient, editable }: { patient: Patient; editable: boolean }) {
  const { run } = useDemo();
  const input = useRef<HTMLInputElement>(null);
  const [confirm, setConfirm] = useState(false);
  const pick = async (f?: File) => {
    if (!f) return;
    try {
      run(setPatientAvatar, { patientId: patient.id, dataUrl: await squarePhoto(f) });
    } catch {
      /* image illisible : rien n'est enregistré */
    }
  };
  if (!editable) return <PatientThumb patient={patient} size="xl" />;
  return (
    <div className="relative shrink-0">
      <button type="button" onClick={() => input.current?.click()} className="group relative block rounded-3xl focus:outline-hidden focus-visible:ring-3 focus-visible:ring-brand-500/40" aria-label={patientThumb(patient) ? `Changer la photo de ${patient.name}` : `Prendre une photo de ${patient.name}`}>
        <PatientThumb patient={patient} size="xl" />
        <span className="absolute inset-x-1 bottom-1 rounded-xl bg-black/55 py-0.5 text-center text-[10px] font-medium text-white opacity-90 group-hover:opacity-100">📷 {patientThumb(patient) ? "Changer" : "Photo"}</span>
      </button>
      <input ref={input} type="file" accept="image/*" className="hidden" aria-label={`Photo de ${patient.name}`} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
      {patient.avatar && (
        <button type="button" onClick={() => setConfirm(true)} className="mt-1 block w-full rounded-full py-0.5 text-center text-[11px] font-medium text-gray-500 hover:text-error-600">
          Retirer la photo
        </button>
      )}
      <ConfirmDialog
        isOpen={confirm}
        onClose={() => setConfirm(false)}
        tone="danger"
        title="Retirer la photo de profil ?"
        confirmLabel="Retirer"
        message={`${patient.name} sera affiché avec le pictogramme de son espèce. Les photos du dossier ne sont pas touchées.`}
        onConfirm={() => run(setPatientAvatar, { patientId: patient.id }).ok}
      />
    </div>
  );
}
