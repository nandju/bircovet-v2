"use client";

import PhotoStrip from "@/components/common/PhotoStrip";
import { useDemo } from "@/context/DemoStoreContext";
import { MAX_CONSULT_PHOTOS } from "@/lib/services/consultationsService";
import type { ConsultationPhoto } from "@/lib/types";

/**
 * Photos prises pendant la consultation, rangées par partie (examen, lésion, imagerie…).
 * Chaque champ ne montre que sa partie ; toutes comptent dans la limite de la consultation.
 */
export default function ConsultPhotoField({ photos, onChange, section, label, hint, downloadName }: { photos?: ConsultationPhoto[]; onChange: (p: ConsultationPhoto[]) => void; section: NonNullable<ConsultationPhoto["section"]>; label: string; hint?: string; downloadName?: string }) {
  const { user } = useDemo();
  const all = photos ?? [];
  const mine = all.filter((p) => (p.section ?? "examen") === section || (section === "examen" && p.section === "lesion"));
  const others = all.filter((p) => !mine.includes(p));
  return (
    <PhotoStrip
      label={label}
      downloadName={downloadName}
      hint={hint ?? `Photo prise avec le téléphone ou choisie dans la galerie, réduite automatiquement. ${all.length}/${MAX_CONSULT_PHOTOS} pour cette consultation.`}
      max={MAX_CONSULT_PHOTOS - others.length}
      photos={mine.map((p) => ({ id: p.id, dataUrl: p.dataUrl, caption: p.caption, at: p.takenAt }))}
      onChange={(next) => onChange([...others, ...next.map((n) => { const old = all.find((p) => p.id === n.id); return { id: n.id, dataUrl: n.dataUrl, caption: (n.caption ?? "").slice(0, 140), section: old?.section ?? section, takenAt: old?.takenAt ?? n.at, byId: old?.byId ?? user?.id ?? "" }; })])}
    />
  );
}
