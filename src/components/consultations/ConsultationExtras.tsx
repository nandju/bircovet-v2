"use client";

import { greetName } from "@/lib/humanText";
import { waText } from "@/lib/humanText";
import { downloadPhoto, downloadPhotosZip } from "@/utils/photoDownload";
import { clinicSignature } from "@/lib/messageSignature";

import AdviceEditor, { adviceText } from "@/components/advice/AdviceEditor";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useToast } from "@/context/ToastContext";
import { patientName, userName } from "@/lib/calc";
import { waNumber } from "@/lib/followup";
import { formatDateTime } from "@/lib/format";
import { addConsultationPhoto, MAX_CONSULT_PHOTOS, removeConsultationPhoto, setConsultationAdvice, updateConsultationPhoto } from "@/lib/services/consultationsService";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { TextField } from "@/components/form/Field";
import { Modal } from "@/components/ui/modal";
import type { AdviceNote, Consultation, ConsultationPhoto } from "@/lib/types";
import { compressImage } from "@/utils/image";
import { useEffect, useRef, useState } from "react";

const SECTIONS: Record<NonNullable<ConsultationPhoto["section"]>, string> = { examen: "Examen clinique", lesion: "Lésion", imagerie: "Imagerie / résultat", autre: "Autre" };

/** Photos de l'examen : 5 au plus, réduites sur l'appareil (1 024 px, ≈ 100 Ko chacune). */
export function ConsultationPhotos({ c }: { c: Consultation }) {
  const { db, run, can } = useDemo();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [caption, setCaption] = useState("");
  const [section, setSection] = useState<ConsultationPhoto["section"]>("examen");
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState<ConsultationPhoto | null>(null);
  const [toDelete, setToDelete] = useState<ConsultationPhoto | null>(null);
  const [editing, setEditing] = useState<{ id: string; caption: string } | null>(null);
  const photos = c.photos ?? [];
  const canEdit = can("consultations", "update") || can("consultations", "create");
  const full = photos.length >= MAX_CONSULT_PHOTOS;
  const pick = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const f of Array.from(files).slice(0, MAX_CONSULT_PHOTOS - photos.length)) {
        const dataUrl = await compressImage(f, 1024, 0.7);
        if (!run(addConsultationPhoto, { consultationId: c.id, dataUrl, caption, section }).ok) break;
      }
      setCaption("");
    } catch (e) {
      toast.show("error", e instanceof Error ? e.message : "Photo illisible.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };
  return (
    <ComponentCard title={`Photos de l'examen (${photos.length}/${MAX_CONSULT_PHOTOS})`} actions={photos.length > 0 ? <button type="button" onClick={() => downloadPhotosZip(photos, `${c.code} ${patientName(db, c.patientId)}`)} className="text-theme-sm font-medium text-brand-600 hover:underline print:hidden">{photos.length > 1 ? "Tout télécharger (.zip)" : "Télécharger"}</button> : undefined} desc="Ce qu'on voit à l'examen : lésion, plaie, peau, œil… Les photos sont réduites automatiquement pour ne pas alourdir l'application.">
      {photos.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 print:grid-cols-5">
          {photos.map((p) => (
            <figure key={p.id} className="group relative overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700">
              <button type="button" onClick={() => setZoom(p)} className="block w-full" aria-label={`Agrandir ${p.caption || "la photo"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- photo du dossier (data URL) */}
                <img src={p.dataUrl} alt={p.caption || "Photo de l'examen"} className="aspect-square w-full object-cover" />
              </button>
              <figcaption className="px-2 py-1 text-[11px] text-gray-600 dark:text-gray-400">
                <span className="block truncate font-medium">{p.caption || SECTIONS[p.section ?? "examen"]}</span>
                <span className="block truncate text-gray-400">{formatDateTime(p.takenAt)}</span>
              </figcaption>
              <span className="flex items-center justify-end gap-1 px-1 pb-1 print:hidden">
                <button type="button" onClick={() => downloadPhoto(p, `${c.code} ${patientName(db, c.patientId)}`, photos.indexOf(p))} className="rounded-full px-2 py-1 text-[11px] font-medium text-brand-600 hover:bg-brand-50 dark:hover:bg-white/10">Télécharger</button>
              </span>
              {canEdit && c.status !== "valide" && (
                <span className="flex items-center justify-end gap-1 px-1 pb-1 print:hidden">
                  <button type="button" onClick={() => setEditing({ id: p.id, caption: p.caption })} className="rounded-full px-2 py-1 text-[11px] font-medium text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/10">Légende</button>
                  <button type="button" onClick={() => setToDelete(p)} className="rounded-full px-2 py-1 text-[11px] font-medium text-error-600 hover:bg-error-50" aria-label={`Retirer ${p.caption || "la photo"}`}>Retirer</button>
                </span>
              )}
            </figure>
          ))}
        </div>
      )}
      <ConfirmDialog
        isOpen={!!toDelete}
        onClose={() => setToDelete(null)}
        tone="danger"
        title="Retirer cette photo ?"
        confirmLabel="Retirer"
        message={`« ${toDelete?.caption || SECTIONS[toDelete?.section ?? "examen"]} » sera retirée de la consultation ${c.code}. Le retrait est noté dans le journal.`}
        onConfirm={() => (toDelete ? run(removeConsultationPhoto, { consultationId: c.id, photoId: toDelete.id }).ok : false)}
      />
      <Modal isOpen={!!editing} onClose={() => setEditing(null)} className="max-w-md p-6">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">Légende de la photo</h3>
        <div className="mt-4">
          <TextField label="Légende" value={editing?.caption ?? ""} onChange={(x) => editing && setEditing({ ...editing, caption: x })} placeholder="Ex. Otite, oreille gauche" />
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button size="sm" variant="outline" onClick={() => setEditing(null)}>Annuler</Button>
          <Button size="sm" onClick={() => { if (editing && run(updateConsultationPhoto, { consultationId: c.id, photoId: editing.id, caption: editing.caption }).ok) setEditing(null); }}>Enregistrer</Button>
        </div>
      </Modal>
      {canEdit && !full && (
        <div className="mt-3 flex flex-wrap items-end gap-2 print:hidden">
          <label className="text-theme-xs text-gray-600 dark:text-gray-400">
            Ce que montre la photo
            <input className="mt-1 block h-10 w-56 rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700" value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Ex. : plaie face interne cuisse" />
          </label>
          <label className="text-theme-xs text-gray-600 dark:text-gray-400">
            Partie
            <select className="mt-1 block h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" value={section} onChange={(e) => setSection(e.target.value as ConsultationPhoto["section"])}>
              {Object.entries(SECTIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <input ref={input} type="file" accept="image/*" capture="environment" multiple className="hidden" onChange={(e) => void pick(e.target.files)} />
          <Button size="sm" variant="outline" disabled={busy} onClick={() => input.current?.click()}>{busy ? "Réduction de la photo…" : "Prendre ou ajouter une photo"}</Button>
        </div>
      )}
      {full && canEdit && <p className="mt-2 text-theme-xs text-gray-500 print:hidden">Limite de {MAX_CONSULT_PHOTOS} photos atteinte{c.status !== "valide" ? " : retirez-en une pour en ajouter une autre" : ""}.</p>}
      {c.status === "valide" && photos.length > 0 && <p className="mt-2 text-theme-xs text-gray-500 print:hidden">Consultation validée : on peut encore ajouter des photos, mais plus les retirer.</p>}
      {zoom && (
        <div role="dialog" aria-label="Photo agrandie" className="fixed inset-0 z-99999 flex items-center justify-center bg-black/80 p-4 print:hidden" onClick={() => setZoom(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element -- photo du dossier (data URL) */}
          <img src={zoom.dataUrl} alt={zoom.caption} className="max-h-[85vh] max-w-full rounded-xl" />
          <p className="absolute bottom-6 rounded-lg bg-black/60 px-3 py-1 text-sm text-white">{zoom.caption || SECTIONS[zoom.section ?? "examen"]} · {userName(db, zoom.byId)} · {formatDateTime(zoom.takenAt)}</p>
        </div>
      )}
    </ComponentCard>
  );
}

/** Conseils au propriétaire rattachés à la consultation : imprimés avec le compte rendu, envoyables par WhatsApp. */
export function ConsultationAdvice({ c, live }: { c: Consultation; live?: string }) {
  const { db, run, can } = useDemo();
  const [list, setList] = useState<AdviceNote[]>(c.advice ?? []);
  useEffect(() => setList(c.advice ?? []), [c.advice]);
  const dirty = JSON.stringify(list) !== JSON.stringify(c.advice ?? []);
  const canEdit = can("consultations", "update") || can("consultations", "create");
  const owner = db.clients.find((x) => x.id === c.clientId);
  const pt = db.patients.find((x) => x.id === c.patientId);
  const n = owner ? waNumber(owner.phoneCode, owner.phone) : "";
  const text = `Bonjour ${greetName(owner)}, voici nos conseils pour ${patientName(db, c.patientId)} après la consultation du ${formatDateTime(c.date).slice(0, 10)} :\n\n${adviceText(c.advice)}\n\n${clinicSignature(db)}`;
  if (!canEdit && !(c.advice ?? []).length) return null;
  return (
    <ComponentCard
      title="Conseils au propriétaire"
      desc="Choisis dans la bibliothèque ou proposés d'après les signes notés, puis adaptés au cas. Imprimés avec le compte rendu."
      actions={
        <div className="flex flex-wrap gap-2 print:hidden">
          {dirty && canEdit && <Button size="sm" onClick={() => run(setConsultationAdvice, { consultationId: c.id, advice: list })}>Enregistrer les conseils</Button>}
          {!dirty && n && (c.advice ?? []).length > 0 && (
            <a href={`https://wa.me/${n}?text=${waText(text)}`} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-lg border border-success-300 px-3 text-sm font-medium text-success-700 hover:bg-success-50 dark:text-success-300">
              Envoyer par WhatsApp
            </a>
          )}
        </div>
      }
    >
      <div className="print:hidden">
        <AdviceEditor value={list} onChange={setList} species={pt?.species} readOnly={!canEdit} context={live ?? [c.reason, c.anamnesis, c.exam, c.diagnosis].filter(Boolean).join(" \n ")} patientId={c.patientId} />
      </div>
      <div className="hidden print:block">
        <AdviceEditor value={c.advice ?? []} onChange={() => undefined} readOnly />
      </div>
    </ComponentCard>
  );
}
