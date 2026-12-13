"use client";

import AdviceEditor from "@/components/advice/AdviceEditor";
import AddToAgendaButton from "@/components/agenda/AddToAgendaButton";
import AppModal from "@/components/common/AppModal";
import { FormGrid, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import { PrescriptionModal } from "@/components/prescriptions/PrescriptionModals";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { formatDate, uid } from "@/lib/format";
import { baseRole } from "@/lib/permissions";
import { EXAM_REPORT_KINDS, saveExamReport, type ExamReportInput } from "@/lib/services/examReportService";
import type { ExamReport, Patient } from "@/lib/types";
import { compressImage } from "@/utils/image";
import { useEffect, useMemo, useState } from "react";

const blank = (patient: Patient, vetId: string, today: string, consultationId?: string, kind: ExamReport["kind"] = "echographie"): ExamReportInput => ({ patientId: patient.id, consultationId, kind, title: "", date: today, indication: "", technique: "", findings: "", images: [], conclusion: "", advice: [], vetId });

/** Rapport d'examen complémentaire : images commentées, conclusion, ordonnance liée, conseils et suivi. */
export default function ExamReportModal({ patient, open, onClose, report, consultationId, onSaved }: { patient: Patient; open: boolean; onClose: () => void; report?: ExamReport; consultationId?: string; onSaved?: (id: string) => void }) {
  const { db, run, today, user } = useDemo();
  const opts = useOptions();
  const defaultVet = user && ["dg", "vet"].includes(baseRole(user.roleId)) ? user.id : opts.vets[0]?.value ?? "";
  const [v, setV] = useState<ExamReportInput>(() => blank(patient, defaultVet, today, consultationId));
  const [rx, setRx] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setV(report ? { ...report, technique: report.technique ?? "" } : blank(patient, defaultVet, today, consultationId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, report?.id]);
  const orders = useMemo(() => {
    const m = new Map<string, { id: string; label: string }>();
    for (const r of db.prescriptions.filter((x) => x.patientId === patient.id && x.orderId && x.status !== "annulee").sort((a, b) => b.date.localeCompare(a.date))) if (!m.has(r.orderId!)) m.set(r.orderId!, { id: r.orderId!, label: `${r.orderCode ?? r.code} du ${formatDate(r.date.slice(0, 10))}` });
    return [...m.values()];
  }, [db.prescriptions, patient.id]);
  const consults = db.consultations.filter((c) => c.patientId === patient.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 15);
  const addImages = async (files: FileList | null) => {
    if (!files) return;
    setBusy(true);
    const imgs = [...v.images];
    for (const f of [...files].slice(0, 12 - imgs.length)) {
      try { imgs.push({ id: uid("img"), dataUrl: await compressImage(f, 1280, 0.72), caption: "" }); } catch { /* fichier ignoré */ }
    }
    setV((s) => ({ ...s, images: imgs }));
    setBusy(false);
  };
  const save = () => {
    const r = run(saveExamReport, v);
    if (r.ok && r.data) { onSaved?.(r.data); onClose(); }
  };
  return (
    <>
      <AppModal isOpen={open} onClose={onClose} size="xl" title={report ? `Rapport ${report.code}` : `Rapport d'examen : ${patient.name}`} description="Échographie, radiographie, autopsie… avec images commentées, conclusion, ordonnance, conseils et suivi"
        footer={<><Button size="sm" variant="outline" onClick={onClose}>Annuler</Button><Button size="sm" variant="accent" onClick={save} disabled={busy}>Enregistrer</Button></>}>
        <div className="space-y-4" data-testid="exam-report-modal">
          <FormGrid>
            <SelectField label="Examen" value={v.kind} onChange={(x) => setV({ ...v, kind: x as ExamReport["kind"] })} options={Object.entries(EXAM_REPORT_KINDS).map(([value, label]) => ({ value, label }))} />
            <TextField label="Titre" value={v.title} onChange={(x) => setV({ ...v, title: x })} placeholder={`${EXAM_REPORT_KINDS[v.kind]} abdominale, thorax de profil…`} />
            <TextField label="Date" type="date" value={v.date.slice(0, 10)} onChange={(x) => setV({ ...v, date: x })} max={today} />
            <SelectField label="Vétérinaire responsable" value={v.vetId} onChange={(x) => setV({ ...v, vetId: x })} options={opts.vets} />
            <SelectField label="Consultation liée" value={v.consultationId ?? ""} onChange={(x) => setV({ ...v, consultationId: x || undefined })} options={consults.map((c) => ({ value: c.id, label: `${c.code} · ${formatDate(c.date.slice(0, 10))} · ${c.reason}` }))} allowEmpty placeholder="Aucune" />
            <TextField label="Motif de l'examen" value={v.indication} onChange={(x) => setV({ ...v, indication: x })} placeholder="Ex. vomissements répétés, boiterie" />
            <TextAreaField label="Technique (facultatif)" value={v.technique ?? ""} onChange={(x) => setV({ ...v, technique: x })} rows={2} className="sm:col-span-2" placeholder="Sonde, incidences, préparation, sédation…" />
            <TextAreaField label="Observations" value={v.findings} onChange={(x) => setV({ ...v, findings: x })} rows={4} className="sm:col-span-2" />
          </FormGrid>
          <div>
            <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">Images ({v.images.length}/12)</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {v.images.map((im, i) => (
                <div key={im.id} className="rounded-xl border border-gray-200 p-2 dark:border-gray-700">
                  {/* eslint-disable-next-line @next/next/no-img-element -- image locale */}
                  <img src={im.dataUrl} alt={im.caption || `Image ${i + 1}`} className="aspect-[4/3] w-full rounded-lg object-cover" />
                  <input aria-label={`Commentaire de l'image ${i + 1}`} value={im.caption} onChange={(e) => setV({ ...v, images: v.images.map((x) => (x.id === im.id ? { ...x, caption: e.target.value } : x)) })} placeholder="Commentaire (organe, constat)" className="mt-1.5 h-8 w-full rounded-lg border border-gray-300 bg-transparent px-2 text-theme-xs dark:border-gray-700" />
                  <button type="button" className="mt-1 text-theme-xs text-error-600" onClick={() => setV({ ...v, images: v.images.filter((x) => x.id !== im.id) })}>Retirer</button>
                </div>
              ))}
              {v.images.length < 12 && (
                <label className="flex aspect-[4/3] cursor-pointer items-center justify-center rounded-xl border border-dashed border-gray-300 text-theme-sm text-brand-600 dark:border-gray-700">
                  {busy ? "Préparation…" : "+ Ajouter des images"}
                  <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { void addImages(e.target.files); e.target.value = ""; }} />
                </label>
              )}
            </div>
          </div>
          <TextAreaField label="Conclusion" value={v.conclusion} onChange={(x) => setV({ ...v, conclusion: x })} rows={3} />
          <div className="rounded-2xl border border-gray-200 p-3 dark:border-gray-800">
            <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">Ordonnance liée</p>
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-56 flex-1"><SelectField label="" value={v.orderId ?? ""} onChange={(x) => setV({ ...v, orderId: x || undefined })} options={orders.map((o) => ({ value: o.id, label: o.label }))} allowEmpty placeholder="Aucune ordonnance" /></div>
              {user && ["dg", "vet"].includes(baseRole(user.roleId)) && <Button size="sm" variant="outline" onClick={() => setRx(true)}>Faire l&apos;ordonnance</Button>}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">Conseils au propriétaire</p>
            <AdviceEditor value={v.advice} onChange={(a) => setV({ ...v, advice: a })} species={patient.species} context={`${v.indication} ${v.findings} ${v.conclusion}`} patientId={patient.id} />
          </div>
          <FormGrid>
            <TextField label="Suivi : prochain contrôle" type="date" value={v.followUp?.date ?? ""} onChange={(x) => setV({ ...v, followUp: { text: v.followUp?.text ?? "", date: x || undefined } })} />
            <TextField label="Suivi : consigne" value={v.followUp?.text ?? ""} onChange={(x) => setV({ ...v, followUp: { date: v.followUp?.date, text: x } })} placeholder="Ex. contrôle échographique dans 15 jours" />
          </FormGrid>
          {v.followUp?.date && <AddToAgendaButton date={v.followUp.date} title={`Contrôle : ${patient.name}`} notes={v.followUp.text} patientId={patient.id} clientId={patient.ownerId} />}
        </div>
      </AppModal>
      <PrescriptionModal isOpen={rx} onClose={() => setRx(false)} patientId={patient.id} consultationId={v.consultationId} presetAdvice={v.advice} onCreated={(orderId) => { setV((s) => ({ ...s, orderId })); setRx(false); }} />
    </>
  );
}
