"use client";

import { downloadPhoto, downloadPhotosZip } from "@/utils/photoDownload";
import { necropsyPhotos } from "@/lib/necropsy";
import { ExamFileList } from "@/components/consultations/ExamFiles";
import ComponentCard from "@/components/common/ComponentCard";
import EmptyState from "@/components/common/EmptyState";
import StatusBadge from "@/components/common/StatusBadge";
import { FormGrid, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import DataTable from "@/components/tables/DataTable";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";
import { useDemo } from "@/context/DemoStoreContext";
import { useModal } from "@/hooks/useModal";
import { PencilIcon, PlusIcon, TrashBinIcon } from "@/icons";
import { formatDate } from "@/lib/format";
import { optionsOf } from "@/lib/labels";
import { addPatientExam, addPatientPhoto, removePatientPhoto, setPatientAvatar, updatePatientPhoto } from "@/lib/services/patientsService";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { compressImage } from "@/utils/image";
import { userName } from "@/lib/calc";
import type { ExamType, Patient } from "@/lib/types";
import { useState } from "react";

const MAX_PHOTO_SIZE = 700 * 1024; // 700 Ko — photos persistées en data URL (démo locale)

/** Photos et examens complémentaires du dossier patient. */
export default function PatientMedia({ patient, readOnly }: { patient: Patient; readOnly: boolean }) {
  const { db, run, can } = useDemo();
  // Photos de l'animal, puis celles de ses consultations (légendées avec la date et le n° de consultation).
  const allPhotos = [
    ...patient.photos.map((p) => ({ dataUrl: p.dataUrl, caption: p.caption })),
    ...db.consultations.filter((c) => c.patientId === patient.id).flatMap((c) => (c.photos ?? []).map((p) => ({ dataUrl: p.dataUrl, caption: `${c.date.slice(0, 10)} ${c.code} ${p.caption ?? ""}` }))),
    ...(db.necropsies ?? []).filter((n) => n.patientId === patient.id).flatMap((n) => necropsyPhotos(n).map((p) => ({ dataUrl: p.dataUrl, caption: `${n.code} ${p.caption ?? ""}` }))),
  ];
  const photoModal = useModal();
  const examModal = useModal();
  const [caption, setCaption] = useState("");
  const [file, setFile] = useState<{ dataUrl: string; name: string } | null>(null);
  const [fileError, setFileError] = useState("");
  const [exam, setExam] = useState({ type: "radiographie" as ExamType, label: "", result: "", fileName: "" });
  const canEdit = !readOnly && can("patients", "update") && patient.vitalStatus !== "decede";
  const [toDelete, setToDelete] = useState<Patient["photos"][number] | null>(null);
  const [editing, setEditing] = useState<{ id: string; caption: string } | null>(null);

  const onFile = (f: File | undefined) => {
    setFileError("");
    setFile(null);
    if (!f) return;
    if (!f.type.startsWith("image/")) return setFileError("Image requise (PNG, JPG, WebP).");
    // Photo du téléphone : réduite à 1280 px avant d'être gardée dans le dossier.
    compressImage(f, 1280, 0.72)
      .then((dataUrl) => (dataUrl.length > MAX_PHOTO_SIZE * 1.4 ? setFileError("Image trop lourde même réduite.") : setFile({ dataUrl, name: f.name })))
      .catch(() => setFileError("Image illisible."));
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
      <ComponentCard
        title="Photos du patient"
        actions={
          <span className="flex gap-2">
            {allPhotos.length > 0 && <Button size="sm" variant="ghost" onClick={() => downloadPhotosZip(allPhotos, patient.name)} title="Photos de l'animal et de toutes ses consultations">Tout télécharger ({allPhotos.length})</Button>}
            {canEdit && (
              <Button size="sm" variant="outline" startIcon={<PlusIcon />} onClick={photoModal.openModal}>
                Ajouter
              </Button>
            )}
          </span>
        }
      >
        {patient.photos.length === 0 ? (
          <EmptyState title="Aucune photo" description="Ajoutez des photos de l'animal pour suivre son évolution." />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {patient.photos.map((ph) => (
              <figure key={ph.id} className="group relative overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700">
                {/* eslint-disable-next-line @next/next/no-img-element -- photos du dossier (data URL locale) */}
                <img src={ph.dataUrl} alt={ph.caption || patient.name} className="aspect-square w-full object-cover" />
                <figcaption className="px-2 py-1.5">
                  <span className="block truncate text-theme-xs text-gray-500">{ph.caption || "Photo"} · {formatDate(ph.date)}</span>
                  {patient.avatar === ph.dataUrl && <span className="text-[10px] font-medium text-brand-600 dark:text-brand-400">Photo de profil</span>}
                  <button type="button" onClick={() => downloadPhoto(ph, patient.name, patient.photos.indexOf(ph))} className="text-[11px] font-medium text-brand-600 hover:underline">Télécharger</button>
                  {canEdit && (
                    <span className="mt-1 flex flex-wrap items-center gap-1">
                      {patient.avatar !== ph.dataUrl && (
                        <button type="button" onClick={() => run(setPatientAvatar, { patientId: patient.id, dataUrl: ph.dataUrl })} className="rounded-full border border-gray-200 px-2 py-1 text-[11px] font-medium text-brand-600 hover:bg-brand-25 dark:border-gray-700 dark:text-brand-400" title="Afficher cette photo en miniature partout">
                          Profil
                        </button>
                      )}
                      <button type="button" onClick={() => setEditing({ id: ph.id, caption: ph.caption })} className="ms-auto rounded-full p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-800 dark:hover:bg-white/10" aria-label={`Modifier la légende de ${ph.caption || "la photo"}`} title="Modifier la légende">
                        <PencilIcon className="size-4" />
                      </button>
                      <button type="button" onClick={() => setToDelete(ph)} className="rounded-full p-1.5 text-gray-500 hover:bg-error-50 hover:text-error-600" aria-label={`Supprimer ${ph.caption || "la photo"}`} title="Supprimer">
                        <TrashBinIcon className="size-4" />
                      </button>
                    </span>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </ComponentCard>

      <ConfirmDialog
        isOpen={!!toDelete}
        onClose={() => setToDelete(null)}
        tone="danger"
        title="Supprimer cette photo ?"
        confirmLabel="Supprimer"
        message={toDelete ? `« ${toDelete.caption || "Photo"} » du ${formatDate(toDelete.date)} sera retirée du dossier de ${patient.name}${patient.avatar === toDelete.dataUrl ? " ; c'est aussi sa photo de profil, qui reviendra au pictogramme de l'espèce" : ""}. La suppression est notée dans le journal.` : ""}
        onConfirm={() => (toDelete ? run(removePatientPhoto, { patientId: patient.id, photoId: toDelete.id }).ok : false)}
      />
      <Modal isOpen={!!editing} onClose={() => setEditing(null)} className="max-w-md p-6">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">Légende de la photo</h3>
        <div className="mt-4">
          <TextField label="Légende" value={editing?.caption ?? ""} onChange={(x) => editing && setEditing({ ...editing, caption: x })} placeholder="Ex. Plaie à J7, en voie de cicatrisation" />
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button size="sm" variant="outline" onClick={() => setEditing(null)}>Annuler</Button>
          <Button size="sm" onClick={() => { if (editing && run(updatePatientPhoto, { patientId: patient.id, photoId: editing.id, caption: editing.caption }).ok) setEditing(null); }}>Enregistrer</Button>
        </div>
      </Modal>

      <ComponentCard
        title="Examens complémentaires"
        desc="Radiographie, échographie, biochimie, hématologie, endoscopie, cytologie…"
        actions={
          canEdit && (
            <Button size="sm" variant="outline" startIcon={<PlusIcon />} onClick={examModal.openModal}>
              Consigner
            </Button>
          )
        }
      >
        <DataTable
          rows={patient.exams}
          rowKey={(e) => e.id}
          pageSize={6}
          dense
          columns={[
            { key: "d", header: "Date", primary: true, render: (e) => formatDate(e.date) },
            { key: "t", header: "Type", render: (e) => <StatusBadge kind="examType" value={e.type} /> },
            { key: "l", header: "Examen", render: (e) => <span>{e.label}{e.fileName ? <span className="block text-theme-xs text-gray-400">Pièce : {e.fileName}</span> : null}</span> },
            { key: "r", header: "Résultat", render: (e) => <span className="block"><span className="line-clamp-2">{e.result || "—"}</span>{e.files?.length ? <ExamFileList files={e.files} /> : null}</span> },
            { key: "a", header: "Par", render: (e) => userName(db, e.authorId), hideOnMobile: true },
          ]}
          emptyTitle="Aucun examen consigné"
        />
        <p className="mt-2 text-theme-xs text-gray-400">Les fichiers joints sont référencés par nom ; en production ils seront téléversés côté serveur avec contrôle d&apos;accès.</p>
      </ComponentCard>

      <Modal isOpen={photoModal.isOpen} onClose={photoModal.closeModal} className="max-w-md p-6">
        <h3 className="mb-4 text-lg font-semibold text-gray-800 dark:text-white/90">Ajouter une photo</h3>
        <div className="space-y-4">
          <div>
            <label className="block cursor-pointer rounded-lg border border-dashed border-gray-300 px-3 py-4 text-center text-sm text-gray-500 hover:border-brand-300 dark:border-gray-700">
              {file ? file.name : "Sélectionner une image…"}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
            </label>
            {fileError && <p className="mt-1 text-theme-xs text-error-500">{fileError}</p>}
            {file && (
              // eslint-disable-next-line @next/next/no-img-element -- aperçu avant validation
              <img src={file.dataUrl} alt="Aperçu" className="mt-2 size-24 rounded-lg object-cover" />
            )}
          </div>
          <TextField label="Légende" value={caption} onChange={setCaption} placeholder="Ex. lésion oreille gauche, avant traitement" />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={photoModal.closeModal}>Annuler</Button>
            <Button disabled={!file} onClick={() => { if (file && run(addPatientPhoto, { patientId: patient.id, dataUrl: file.dataUrl, caption }).ok) { photoModal.closeModal(); setFile(null); setCaption(""); } }}>Ajouter</Button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={examModal.isOpen} onClose={examModal.closeModal} className="max-w-md p-6">
        <h3 className="mb-4 text-lg font-semibold text-gray-800 dark:text-white/90">Consigner un examen complémentaire</h3>
        <FormGrid>
          <SelectField label="Type d'examen" value={exam.type} onChange={(x) => setExam((s) => ({ ...s, type: x as ExamType }))} options={optionsOf("examType")} />
          <TextField label="Intitulé" value={exam.label} onChange={(x) => setExam((s) => ({ ...s, label: x }))} placeholder="Ex. radio thorax, NFS…" />
          <TextAreaField label="Résultat / interprétation" value={exam.result} onChange={(x) => setExam((s) => ({ ...s, result: x }))} rows={3} className="sm:col-span-2" />
          <TextField label="Pièce jointe (nom du fichier)" value={exam.fileName} onChange={(x) => setExam((s) => ({ ...s, fileName: x }))} placeholder="Ex. radio-thorax-2026.pdf" />
        </FormGrid>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={examModal.closeModal}>Annuler</Button>
          <Button disabled={!exam.label.trim()} onClick={() => { if (run(addPatientExam, { patientId: patient.id, ...exam, fileName: exam.fileName || undefined }).ok) { examModal.closeModal(); setExam({ type: "radiographie", label: "", result: "", fileName: "" }); } }}>Consigner</Button>
        </div>
      </Modal>
    </div>
  );
}
