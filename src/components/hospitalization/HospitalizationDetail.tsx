"use client";
import { DriveLinkField } from "@/components/common/DriveLink";
import { driveFileName } from "@/lib/driveFolders";

import RecordNotFound from "@/components/common/RecordNotFound";
import AppModal from "@/components/common/AppModal";
import ComponentCard from "@/components/common/ComponentCard";
import DemoNotice from "@/components/common/DemoNotice";
import InfoGrid from "@/components/common/InfoGrid";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import StatusBadge from "@/components/common/StatusBadge";
import LinkedDocuments from "@/components/documents/LinkedDocuments";
import { FormGrid, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import TextArea from "@/components/form/input/TextArea";
import { DeliveryModal, PrescriptionModal } from "@/components/prescriptions/PrescriptionModals";
import PrescriptionsTable from "@/components/prescriptions/PrescriptionsTable";
import Button from "@/components/ui/button/Button";
import Tabs from "@/components/ui/tabs/Tabs";
import { useDemo } from "@/context/DemoStoreContext";
import { useModal } from "@/hooks/useModal";
import { useNow } from "@/hooks/useNow";
import PatientTreatmentBoard from "@/components/treatments/PatientTreatmentBoard";
import TreatmentCard from "@/components/treatments/TreatmentCard";
import TreatmentFormModal from "@/components/treatments/TreatmentFormModal";
import { Link } from "@/i18n/navigation";
import { PlusIcon } from "@/icons";
import { clientName, docTotal, patientName, productName, userName } from "@/lib/calc";
import { addDays, formatDate, formatDateTime, formatXOF, uid } from "@/lib/format";
import {
  addCarePlanItem,
  addObservation,
  addTransmission,
  closeStay,
  completeFollowUp,
  dischargePatient,
  setConsent,
  toggleCarePlan,
} from "@/lib/services/hospitalizationsService";
import { stayAccount, stayDays } from "@/lib/stay";
import type { Prescription } from "@/lib/types";
import StayDay from "./StayDay";
import { useState } from "react";

export default function HospitalizationDetail({ id }: { id: string }) {
  const { db, run, can, today } = useDemo();
  const [tab, setTab] = useState("jours");
  const [obs, setObs] = useState("");
  const [trn, setTrn] = useState({ text: "", shift: "Jour → Nuit" });
  const [plan, setPlan] = useState({ label: "", schedule: "" });
  const [discharge, setDischarge] = useState({ notes: "", followUpDate: "", followUpNotes: "" });
  const [consentBy, setConsentBy] = useState("");
  const [deliver, setDeliver] = useState<Prescription | null>(null);
  const trtModal = useModal();
  const now = useNow();
  const dischargeModal = useModal();
  const rx = useModal();
  const h = db.hospitalizations.find((x) => x.id === id);
  if (!h) return <RecordNotFound what="Séjour" href="/hospitalisation" list="hospitalisation" />;
  const open = h.status === "en_cours";
  const account = stayAccount(db, h, today);
  const quote = db.quotes.find((q) => q.id === h.quoteId);
  // Consultation d'origine : celle reliée à l'admission, sinon la dernière de l'animal avant l'admission.
  const cons = h.consultationId ? db.consultations.find((c) => c.id === h.consultationId) : db.consultations.filter((c) => c.patientId === h.patientId && c.date <= h.admittedAt).sort((a, b) => b.date.localeCompare(a.date))[0];
  const prescriptions = db.prescriptions.filter((p) => p.hospitalizationId === h.id);
  const editable = can("hospitalisation", "update");
  const courses = (db.treatments ?? []).filter((c) => c.hospitalizationId === h.id);

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb
        pageTitle={`${h.code} — ${patientName(db, h.patientId)}`}
        subtitle={`${h.cage} · admis le ${formatDateTime(h.admittedAt)} · ${stayDays(h, today)} jour(s)`}
        trail={[{ label: "Hospitalisation", href: "/hospitalisation" }]}
        records={{ clientId: h.clientId, patientId: h.patientId }}
        actions={
          <>
            {cons && <Link href={`/consultations/${cons.id}`} className="inline-flex items-center rounded-lg border border-brand-200 bg-brand-25 px-3 py-2 text-sm font-medium text-brand-700 hover:bg-brand-50 dark:border-brand-800 dark:bg-brand-500/10 dark:text-brand-300">Fiche de consultation</Link>}
            {open && can("hospitalisation", "validate") && (
              <Button size="sm" variant="secondary" onClick={() => { setDischarge({ notes: "", followUpDate: addDays(today, 3), followUpNotes: "" }); dischargeModal.openModal(); }}>
                Sortie médicale
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          ["Statut médical", <StatusBadge key="s" kind="hospitalization" value={h.status} />],
          ["Pas encore facturé", formatXOF(account.freshTotal)],
          ["Déjà payé", formatXOF(account.paid)],
          ["Avance disponible", formatXOF(account.advance)],
          ["À payer", <span key="b" className={account.due > 0 ? "text-error-600" : "text-success-600"}>{formatXOF(account.due)}</span>],
        ].map(([l, v], i) => (
          <div key={i} className="rounded-3xl border border-gray-200/70 bg-white shadow-cliva p-3 sm:p-4 dark:border-gray-800 dark:bg-white/3">
            <p className="text-theme-xs text-gray-500">{l}</p>
            <div className="mt-1 text-sm font-semibold text-gray-800 dark:text-white/90">{v}</div>
          </div>
        ))}
      </div>
      {h.status === "sortie_medicale" && <DemoNotice tone="warning">Sortie médicale prononcée le {formatDateTime(h.dischargedAt)}. Elle ne clôture pas le solde financier : la clôture administrative n&apos;est possible qu&apos;après facturation et règlement.</DemoNotice>}

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { key: "jours", label: "Jour par jour" },
          { key: "sejour", label: "Séjour" },
          { key: "trt", label: "Traitements suivis", count: courses.length },
          { key: "plan", label: "Plan de soins", count: h.carePlan.length },
          { key: "care", label: "Soins effectués", count: h.careActs.length },
          { key: "obs", label: "Observations", count: h.observations.length },
          { key: "trn", label: "Transmissions", count: h.transmissions.length },
          { key: "rx", label: "Prescriptions", count: prescriptions.length },
          { key: "exit", label: "Sortie et suivi" },
          { key: "docs", label: "Documents et liens" },
        ]}
      />

      {tab === "jours" && <StayDay h={h} />}

      {tab === "sejour" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
          <ComponentCard collapsible="open" foldKey="hospitalizationdetail-informations-du-sejour" title="Informations du séjour">
            <InfoGrid
              items={[
                { label: "Patient", value: <Link className="text-brand-600 hover:underline" href={`/patients/${h.patientId}`}>{patientName(db, h.patientId)}</Link> },
                { label: "Client payeur", value: clientName(db, h.clientId) },
                { label: "Admission", value: formatDateTime(h.admittedAt) },
                { label: "Emplacement", value: h.cage },
                { label: "Responsable", value: userName(db, h.vetId) },
                { label: "Forfait journalier", value: formatXOF(h.dailyRate) },
                { label: "Consultation d'origine", value: cons ? <Link className="font-medium text-brand-600 hover:underline" href={`/consultations/${cons.id}`}>{cons.code} — {formatDateTime(cons.date)} · {cons.reason}{h.consultationId ? "" : " (dernière avant l'admission)"}</Link> : "Non reliée", wide: true },
                { label: "Motif", value: h.reason, wide: true },
                { label: "Devis", value: quote ? `${quote.code} — ${formatXOF(docTotal(quote.lines))} (${quote.status})` : "Aucun" },
              ]}
            />
            <div className="mt-4 border-t border-gray-100 pt-3 dark:border-gray-800">
              <DriveLinkField target="hospitalisation" id={h.id} value={h.driveUrl} label="Dossier Drive du séjour" folder="hospitalisation" fileName={driveFileName({ date: h.admittedAt, code: db.patients.find((x) => x.id === h.patientId)?.code, name: patientName(db, h.patientId), type: "hospitalisation" })} editable={can("hospitalisation", "update")} />
            </div>
          </ComponentCard>
          <ComponentCard collapsible="open" foldKey="hospitalizationdetail-consentement" title="Consentement">
            {h.consent.signed ? (
              <p className="text-sm text-gray-700 dark:text-gray-300">
                Signé par <strong>{h.consent.signedBy}</strong> le {formatDateTime(h.consent.date)} (simulation).
              </p>
            ) : (
              <div className="space-y-3">
                <DemoNotice tone="warning">Consentement non enregistré.</DemoNotice>
                {open && editable && (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                    <TextField label="Signataire" value={consentBy} onChange={setConsentBy} className="flex-1" />
                    <Button size="sm" onClick={() => run(setConsent, { id: h.id, signedBy: consentBy })}>
                      Enregistrer
                    </Button>
                  </div>
                )}
              </div>
            )}
          </ComponentCard>
        </div>
      )}

      {tab === "trt" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-gray-600 dark:text-gray-400">Chaque prise est cochée par l&apos;assistant qui l&apos;administre : vous voyez qui a fait quoi, et ce qui manque.</p>
            {open && editable && <Button size="sm" startIcon={<PlusIcon />} onClick={trtModal.openModal}>Nouveau traitement</Button>}
          </div>
          {courses.some((c) => c.status === "actif") && <PatientTreatmentBoard courses={courses.filter((c) => c.status === "actif")} now={now} />}
          {courses.some((c) => c.status !== "actif") && (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {courses.filter((c) => c.status !== "actif").map((c) => <TreatmentCard key={c.id} c={c} now={now} showPatient={false} />)}
            </div>
          )}
          {courses.length === 0 && <p className="rounded-2xl border border-dashed border-gray-200 px-5 py-8 text-center text-sm text-gray-500 dark:border-gray-700">Aucun traitement suivi pour ce séjour.</p>}
          <TreatmentFormModal isOpen={trtModal.isOpen} onClose={trtModal.closeModal} preset={{ setting: "hospitalisation", patientId: h.patientId, hospitalizationId: h.id, vetId: h.vetId }} />
        </div>
      )}

      {tab === "plan" && (
        <ComponentCard collapsible="open" foldKey="hospitalizationdetail-plan-de-soins" title="Plan de soins">
          <ul className="space-y-2">
            {h.carePlan.map((c) => (
              <li key={c.id} className="flex items-center gap-3 rounded-lg border border-gray-100 px-3 py-2 dark:border-gray-800">
                <input type="checkbox" checked={c.done} disabled={!open || !editable} onChange={() => run(toggleCarePlan, { id: h.id, itemId: c.id }, { silent: true })} className="size-4 rounded text-brand-500" />
                <span className={c.done ? "text-gray-400 line-through" : "text-sm text-gray-800 dark:text-white/90"}>{c.label}</span>
                <span className="ms-auto text-theme-xs text-gray-500">{c.schedule}</span>
              </li>
            ))}
          </ul>
          {open && can("hospitalisation", "validate") && (
            <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[1fr_12rem_auto]">
              <TextField label="Nouvel élément" value={plan.label} onChange={(x) => setPlan({ ...plan, label: x })} />
              <TextField label="Fréquence" value={plan.schedule} onChange={(x) => setPlan({ ...plan, schedule: x })} />
              <Button size="sm" onClick={() => run(addCarePlanItem, { id: h.id, ...plan }).ok && setPlan({ label: "", schedule: "" })}>
                Ajouter
              </Button>
            </div>
          )}
        </ComponentCard>
      )}

      {tab === "care" && (
        <ComponentCard collapsible="open" foldKey="hospitalizationdetail-soins-effectues" title="Soins effectués" desc="Tout ce qui a été fait pendant le séjour. Pour ajouter un soin : « Jour par jour ».">
          {h.careActs.length === 0 ? (
            <p className="text-sm text-gray-500">Aucun soin enregistré.</p>
          ) : (
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {h.careActs.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <span>
                    <strong>{c.label}</strong>
                    {c.productId && ` · ${productName(db, c.productId)} × ${c.qty}`}
                    {c.dose && <span className="block text-theme-xs text-gray-600 dark:text-gray-400">{c.dose}</span>}
                    <span className="block text-theme-xs text-gray-500">
                      {formatDateTime(c.date)} · {userName(db, c.authorId)}
                    </span>
                  </span>
                  {c.billingLine && <span className={c.billingLine.status === "facturee" ? "text-theme-xs text-success-600" : "text-theme-xs text-warning-600"}>{c.billingLine.status === "facturee" ? "Facturée" : "À facturer"} · {formatXOF(c.billingLine.qty * c.billingLine.unitPrice)}</span>}
                </li>
              ))}
            </ul>
          )}
        </ComponentCard>
      )}

      {tab === "obs" && (
        <ComponentCard collapsible="open" foldKey="hospitalizationdetail-observations-horodatees" title="Observations horodatées">
          {open && (
            <div className="space-y-2">
              <TextArea value={obs} onChange={setObs} rows={2} placeholder="Nouvelle observation…" />
              <div className="flex justify-end">
                <Button size="sm" disabled={!obs.trim()} onClick={() => run(addObservation, { id: h.id, text: obs }).ok && setObs("")}>
                  Ajouter
                </Button>
              </div>
            </div>
          )}
          <ul className="space-y-2">
            {h.observations.map((o) => (
              <li key={o.id} className="rounded-lg bg-gray-50 p-3 text-sm dark:bg-white/3">
                {o.text}
                <span className="block text-theme-xs text-gray-500">{formatDateTime(o.date)} · {userName(db, o.authorId)}</span>
              </li>
            ))}
          </ul>
        </ComponentCard>
      )}

      {tab === "trn" && (
        <ComponentCard collapsible="open" foldKey="hospitalizationdetail-transmissions-entre-equipes" title="Transmissions entre équipes">
          {open && (
            <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[12rem_1fr_auto]">
              <SelectField label="Relève" value={trn.shift} onChange={(x) => setTrn({ ...trn, shift: x })} options={["Jour → Nuit", "Nuit → Jour", "Week-end"].map((s) => ({ value: s, label: s }))} />
              <TextField label="Transmission" value={trn.text} onChange={(x) => setTrn({ ...trn, text: x })} />
              <Button size="sm" disabled={!trn.text.trim()} onClick={() => run(addTransmission, { id: h.id, ...trn }).ok && setTrn({ ...trn, text: "" })}>
                Transmettre
              </Button>
            </div>
          )}
          <ul className="space-y-2">
            {h.transmissions.map((t) => (
              <li key={t.id} className="rounded-lg border border-tertiary-100 bg-tertiary-25 p-3 text-sm dark:border-tertiary-800 dark:bg-tertiary-500/5">
                <span className="text-theme-xs font-medium text-tertiary-700 dark:text-tertiary-300">{t.shift}</span> — {t.text}
                <span className="block text-theme-xs text-gray-500">{formatDateTime(t.date)} · {userName(db, t.authorId)}</span>
              </li>
            ))}
          </ul>
        </ComponentCard>
      )}

      {tab === "rx" && (
        <ComponentCard collapsible="open" foldKey="hospitalizationdetail-prescriptions-du-sejour" title="Prescriptions du séjour" actions={open && can("prescriptions", "create") && <Button size="sm" variant="outline" startIcon={<PlusIcon />} onClick={rx.openModal}>Prescrire</Button>}>
          <PrescriptionsTable rows={prescriptions} onDeliver={setDeliver} />
        </ComponentCard>
      )}

      {tab === "exit" && (
        <ComponentCard collapsible="open" foldKey="hospitalizationdetail-sortie-medicale-et-suivi-post-" title="Sortie médicale et suivi post-sortie">
          {h.status === "en_cours" ? (
            <p className="text-sm text-gray-500">Séjour en cours.</p>
          ) : (
            <div className="space-y-3 text-sm">
              <p>
                <strong>Sortie médicale :</strong> {formatDateTime(h.dischargedAt)} — {h.dischargeNotes}
              </p>
              {h.followUp && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-100 p-3 dark:border-gray-800">
                  <span>
                    Suivi prévu le <strong>{formatDate(h.followUp.date)}</strong> — {h.followUp.notes} {h.followUp.done && "(réalisé)"}
                  </span>
                  {!h.followUp.done && editable && (
                    <Button size="xs" variant="soft" onClick={() => run(completeFollowUp, { id: h.id, notes: "" })}>
                      Marquer réalisé
                    </Button>
                  )}
                </div>
              )}
              {h.status === "sortie_medicale" && (
                <Button size="sm" variant="outline" onClick={() => run(closeStay, { id: h.id })}>
                  Clôture administrative
                </Button>
              )}
            </div>
          )}
        </ComponentCard>
      )}

      {tab === "docs" && (
        <ComponentCard collapsible="open" foldKey="hospitalizationdetail-documents-du-sejour" title="Documents du séjour">
          <LinkedDocuments refs={[{ kind: "hospitalisation", id: h.id }]} addTo={{ kind: "hospitalisation", id: h.id }} />
        </ComponentCard>
      )}

      <AppModal
        isOpen={dischargeModal.isOpen}
        onClose={dischargeModal.closeModal}
        title="Sortie médicale"
        footer={
          <>
            <Button size="sm" variant="outline" onClick={dischargeModal.closeModal}>
              Annuler
            </Button>
            <Button size="sm" disabled={!discharge.notes.trim()} onClick={() => run(dischargePatient, { id: h.id, notes: discharge.notes, followUpDate: discharge.followUpDate || undefined, followUpNotes: discharge.followUpNotes }).ok && dischargeModal.closeModal()}>
              Prononcer la sortie
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <DemoNotice tone="warning">La sortie médicale ne règle pas le solde financier : la facture et les paiements restent à traiter séparément.</DemoNotice>
          <TextAreaField label="Compte rendu de sortie" required value={discharge.notes} onChange={(x) => setDischarge({ ...discharge, notes: x })} rows={3} />
          <FormGrid>
            <TextField label="Suivi post-sortie le" type="date" value={discharge.followUpDate} onChange={(x) => setDischarge({ ...discharge, followUpDate: x })} />
            <TextField label="Objet du suivi" value={discharge.followUpNotes} onChange={(x) => setDischarge({ ...discharge, followUpNotes: x })} />
          </FormGrid>
        </div>
      </AppModal>

      <PrescriptionModal isOpen={rx.isOpen} onClose={rx.closeModal} patientId={h.patientId} hospitalizationId={h.id} />
      <DeliveryModal prescription={deliver} onClose={() => setDeliver(null)} />
    </div>
  );
}
