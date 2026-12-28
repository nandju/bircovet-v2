"use client";
import {RemovalGate} from "@/components/approvals/RemovalTools";
import { BillActions, VisitActs } from "@/components/common/WorkTools";
import ConsultationDriveCard from "./ConsultationDriveCard";
import TravelFeeCard from "@/components/common/TravelFeeCard";

import MoreMenu, { type MoreItem } from "@/components/common/MoreMenu";
import { removalMode } from "@/lib/removal";
import FinishVisitModal from "./FinishVisitModal";
import ExamReportModal from "@/components/reports/ExamReportModal";
import LabResultModal from "@/components/lab/LabResultModal";
import DocFooter from "@/components/print/DocFooter";
import ClientReportModal from "@/components/reports/ClientReportModal";
import { EXAM_REPORT_KINDS } from "@/lib/services/examReportService";

import PaymentModal from "@/components/finances/PaymentModal";
import { OrderGroupsList } from "@/components/prescriptions/OrdersView";
import { validateInvoice } from "@/lib/services/invoicesService";
import { invoiceBalance } from "@/lib/calc";
import { useFormDraft } from "@/hooks/useFormDraft";
import RecordNotFound from "@/components/common/RecordNotFound";
import ConsentButton from "@/components/patients/ConsentForms";
import SignedConsentsCard from "@/components/patients/SignedConsentsCard";
import { lifestyleText } from "@/lib/lifestyle";
import PatientNutritionCard from "@/components/nutrition/PatientNutritionCard";
import { PatientThumb } from "@/components/patients/PatientAvatar";
import { vitalsText } from "@/lib/vitals";
import AccessDenied from "@/components/common/AccessDenied";
import ComponentCard from "@/components/common/ComponentCard";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import DemoNotice from "@/components/common/DemoNotice";
import InfoGrid from "@/components/common/InfoGrid";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import StatusBadge from "@/components/common/StatusBadge";
import LinkedDocuments from "@/components/documents/LinkedDocuments";
import { DeliveryModal, PrescriptionModal } from "@/components/prescriptions/PrescriptionModals";
import PrescriptionsTable from "@/components/prescriptions/PrescriptionsTable";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useModal } from "@/hooks/useModal";
import { markBilledBeforeCliva, unmarkBilledBeforeCliva } from "@/lib/services/legacyService";
import { Link, useRouter } from "@/i18n/navigation";
import { PlusIcon, PrinterIcon } from "@/icons";
import { clientName, patientName, userName } from "@/lib/calc";
import { formatDate, formatDateTime, formatXOF } from "@/lib/format";
import {
  decidePaymentException,
  markPrepaid,
  recordEuthanasia,
  requestPaymentException,
  returnToDraft,
  submitConsultation,
  amendDiagnosis,
  updateConsultation,
  validateConsultation,
  type ConsultationInput,
} from "@/lib/services/consultationsService";
import { counterDueOf } from "@/lib/counterDue";
import { recallFromCounter, sendToCounter } from "@/lib/services/counterDueService";
import { clinicRxToBill, createGroupedInvoice } from "@/lib/services/invoicesService";
import { rxUnitPrice } from "@/lib/services/prescriptionsService";
import type { Prescription } from "@/lib/types";
import { PageLetterhead } from "@/components/print/PageLetterhead";
import { printPage } from "@/utils/export";
import {ClinicalPaper,ClinicalReview} from "./ClinicalReview";
import { PrintFrame } from "@/components/print/PrintSheet";
import { useEffect, useState } from "react";
import { ConsultationChainCard } from "./ContinuityCard";
import ConsultationEditor from "./ConsultationEditor";
import ConsultationTeamCard from "./ConsultationTeamCard";
import { seenByOf } from "@/lib/consultationTeam";
import { ConsultationAdvice, ConsultationPhotos } from "./ConsultationExtras";
import ExamRequestsCard from "./ExamRequestsCard";
import { createPrescriptionOrder } from "@/lib/services/prescriptionsService";
import { emptyRx, rxFilled, rxProblem, type RxDraft } from "./RxDraftEditor";
import { CONTEXT_LABELS, examModule, moduleText } from "@/lib/consultationExam";
import { systemExamSummary } from "@/lib/systemExam";
import { useToast } from "@/context/ToastContext";
import { baseRole } from "@/lib/permissions";
import DeleteWithReason from "@/components/common/DeleteWithReason";
import { deleteConsultation } from "@/lib/services/trashService";

export default function ConsultationDetail({ id }: { id: string }) {
  const { db, run, user, can } = useDemo();
  const router = useRouter();
  const c = db.consultations.find((x) => x.id === id);
  const [draft, setDraft] = useState<ConsultationInput | null>(null);
  const [deliver, setDeliver] = useState<Prescription | null>(null);
  const rx = useModal();
  const ret = useModal();
  const exc = useModal();
  const before = useModal();
  const [beforeAmount, setBeforeAmount] = useState("");
  const [beforeDate, setBeforeDate] = useState("");
  const euth = useModal();
  const [del, setDel] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [ownerMode,setOwnerMode]=useState(false);
  const [amend, setAmend] = useState<{ diagnosis: string; reason: string } | null>(null);
  const [rxDraft, setRxDraft] = useState<RxDraft>(emptyRx);
  const [consent, setConsent] = useState(false);
  const [recap, setRecap] = useState(false);
  const [payInvoice, setPayInvoice] = useState<string | null>(null);
  const toast = useToast();
  useEffect(() => {
    if (c && c.status !== "valide") setDraft({ ...c });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c?.id, c?.status]);
  // Saisie en cours gardée sur le poste (aller au calculateur de ration et revenir sans rien perdre).
  const local = useFormDraft<{ v: ConsultationInput | null; rx: RxDraft }>(c && c.status !== "valide" ? `consultation.edit-${c.id}` : null, { v: draft, rx: rxDraft }, (d) => {
    if (d.v) setDraft(d.v);
    setRxDraft(d.rx);
  }, { enabled: !!draft, isEmpty: (d) => !d.v });
  if (!c) return <RecordNotFound what="Consultation" href="/consultations" list="consultations" />;
  if (user?.roleId === "confrere" && (!(user.sharedPatientIds ?? []).includes(c.patientId) || c.status !== "valide")) return <AccessDenied what="Cette consultation (non partagée)" />;

  const prescriptions = db.prescriptions.filter((p) => p.consultationId === c.id);
  const isVetResp = user?.roleId === "dg" || (!!user && baseRole(user.roleId) === "vet" && user.id === c.vetId);
  const editing = c.status !== "valide" && draft && can("consultations", "create");
  const rxBill = c.invoiceId ? [] : clinicRxToBill(db, c.id);
  const total = c.acts.reduce((s, a) => s + a.qty * a.unitPrice, 0) + rxBill.reduce((s, r) => s + r.quantity * rxUnitPrice(db, r), 0);
  /** Enregistre le brouillon et l'ordonnance rédigée avec lui. */
  const saveDraft = (silent = false) => {
    if (!draft) return false;
    const problem = rxProblem(rxDraft);
    if (problem) {
      toast.show("error", problem);
      return false;
    }
    if (!run(updateConsultation, { id: c.id, patch: draft }, { silent }).ok) return false;
    if (rxFilled(rxDraft).length && run(createPrescriptionOrder, { patientId: c.patientId, consultationId: c.id, vetId: draft.vetId, lines: rxFilled(rxDraft), note: rxDraft.note, advice: draft.advice }).ok) setRxDraft(emptyRx());
    local.clear();
    return true;
  };

  const due = counterDueOf(db, [c]);
  const atCounter = !!c.counter && !c.counter.closedAt && due.total > 0;
  const canFinish = !!editing && (isVetResp || c.status === "brouillon");
  const canSend = !c.legacy && !atCounter && due.total > 0 && (can("consultations", "create") || can("facturation", "create"));
  const openRecap = () => {
    const problem = editing ? rxProblem(rxDraft) : "";
    if (problem) return toast.show("error", problem);
    setRecap(true);
  };
  /** Enregistre, valide (ou soumet au vétérinaire), puis envoie les prix au comptoir. */
  const finishAndSend = (send: boolean, note: string) => {
    if (canFinish) {
      if (!saveDraft(true)) return;
      if (!(isVetResp ? run(validateConsultation, { id: c.id }) : run(submitConsultation, { id: c.id })).ok) return;
    }
    if (send && !run(sendToCounter, { consultationIds: [c.id], note }).ok) return;
    setRecap(false);
  };
  const recapActs = c.legacy || c.invoiceId || c.financialStatus === "regle_avance" ? [] : editing ? draft.acts : c.acts;
  const drafted = editing ? rxFilled(rxDraft) : [];
  const medName = (pid?: string) => { const p = db.products.find((x) => x.id === pid); return p?.brandName ?? p?.name ?? "Produit"; };
  const recapMeds = c.legacy ? [] : [
    ...due.meds.map((m) => ({ id: m.rx.id, label: medName(m.rx.productId), qty: m.qty, price: m.price })),
    ...drafted.filter((l) => l.productId && !l.external).map((l, i) => ({ id: `d${i}`, label: medName(l.productId), qty: l.quantity, price: l.unitPrice ?? db.products.find((p) => p.id === l.productId)?.salePrice ?? 0 })),
  ];
  const stay = db.hospitalizations.find((x) => x.consultationId === c.id) ?? db.hospitalizations.find((x) => x.patientId === c.patientId && x.status === "en_cours");
  const billable = !c.invoiceId && !c.legacy && c.financialStatus !== "regle_avance" && can("facturation", "create") && c.acts.length > 0;
  const canValidateBill = user?.roleId === "dg" || (!!user && baseRole(user.roleId) === "accueil");
  const bill = (pay: boolean) => {
    const r = run(createGroupedInvoice, { clientId: c.clientId, consultationIds: [c.id] }, { silent: pay });
    if (!r.ok || !r.data) return;
    if (pay && run(validateInvoice, { id: r.data }, { silent: true }).ok) setPayInvoice(r.data);
    else router.push(`/facturation/factures/${r.data}`);
  };
  const removal = removalMode(db, user, "consultation");
  /** Tout ce qui ne sert pas à chaque visite. */
  const menu: MoreItem[] = [
    { label: "Compte rendu propriétaire · PDF", onClick: () => { setOwnerMode(true); setSheet(true); } },
    { label: "Consentement à signer", onClick: () => setConsent(true) },
    ...(stay && can("hospitalisation") ? [{ label: `Séjour ${stay.code}`, href: `/hospitalisation/${stay.id}` }] : can("hospitalisation", "create") && db.patients.find((p) => p.id === c.patientId)?.vitalStatus !== "decede" ? [{ label: "Hospitaliser", href: `/hospitalisation?consultation=${c.id}` }] : []),
    ...(c.status !== "valide" && isVetResp ? [{ label: "Valider sans envoyer au comptoir", onClick: () => { if (saveDraft(true)) run(validateConsultation, { id: c.id }); } }] : []),
    ...(editing && c.status === "brouillon" ? [{ label: "Soumettre à validation", hint: "Le vétérinaire responsable validera", onClick: () => { if (saveDraft(true)) run(submitConsultation, { id: c.id }); } }] : []),
    ...(c.status === "a_valider" && isVetResp ? [{ label: "Renvoyer en brouillon", onClick: ret.openModal }] : []),
    ...(editing && canSend ? [{ label: "Envoyer au comptoir sans terminer", hint: "Le client paie avant la fin", onClick: () => { if (saveDraft(true)) run(sendToCounter, { consultationIds: [c.id] }); } }] : []),
    ...(billable ? [{ label: "Facturer", onClick: () => bill(false) }] : []),
    ...(billable && canValidateBill && can("encaissement", "create") ? [{ label: "Facturer et encaisser ici", hint: formatXOF(total), onClick: () => bill(true) }] : []),
    { label: "Imprimer l'écran", onClick: printPage },
    ...(removal === "role" && can("consultations", "delete") ? [{ label: "Supprimer la consultation", danger: true, onClick: () => setDel(true) }] : []),
  ];

  return (
    <div className="space-y-4 md:space-y-6">
      {!sheet && <PageLetterhead forClient title={`Consultation n° ${c.code}`} sub={<p>du {formatDate(c.date)}</p>} />}
      <PrintFrame open={sheet} onClose={() => setSheet(false)} title={`Consultation ${c.code}`}>
        <ClinicalPaper v={c} client={ownerMode} />
      </PrintFrame>
      {c.legacy && <p className="rounded-2xl border border-blue-light-200 bg-blue-light-50 px-4 py-2.5 text-theme-sm text-blue-light-800 dark:border-blue-light-500/30 dark:bg-blue-light-500/10 dark:text-blue-light-300"><strong>{c.legacy.invoiceId ? "Facturée avant Cliva (ancien dossier)" : c.legacyPrevStatus !== undefined ? "Facturée avant Cliva (ancien cahier)" : "Visite reprise du dossier papier"}</strong>{c.legacy.date ? ` le ${c.legacy.date.split("-").reverse().join("/")}` : ""}, hors comptabilité{c.legacy.amount ? ` · montant noté : ${c.legacy.amount.toLocaleString("fr-FR")} F (estimation, non compté dans le chiffre d'affaires)` : ""}.</p>}
      <PageBreadcrumb
        pageTitle={`${c.code} — ${patientName(db, c.patientId)}`}
        subtitle={`${formatDateTime(c.date)} · ${c.reason}`}
        trail={[{ label: "Consultations", href: "/consultations" }]}
        records={{ clientId: c.clientId, patientId: c.patientId }}
        actions={
          <>
            <Button size="sm" variant="outline" startIcon={<PrinterIcon />} onClick={() => {setOwnerMode(false);setSheet(true)}}>
              Fiche médicale
            </Button>
            <MoreMenu items={menu} />
          </>
        }
      />
      <DeleteWithReason
        isOpen={del}
        title={`Supprimer la consultation ${c.code}`}
        onClose={() => setDel(false)}
        onConfirm={(reason) => {
          const r = run(deleteConsultation, { id: c.id, reason });
          if (r.ok) router.push("/consultations");
          return r.ok;
        }}
      >
        <p className="text-sm text-gray-700 dark:text-gray-300">
          Reçue par {userName(db, seenByOf(c))}{c.teamIds?.length ? " avec "+c.teamIds.map(id=>userName(db,id)).join(", ") : ""}, saisie par {userName(db, c.authorId)}{c.status === "valide" ? `, validée par ${userName(db, c.validatedById ?? c.vetId)}` : ""}. Une consultation facturée ou dont une ordonnance a été délivrée ne peut pas être supprimée.
          {prescriptions.length > 0 && ` Ses ${prescriptions.length} ordonnance(s) non délivrée(s) seront retirées avec elle.`}
        </p>
      </DeleteWithReason>

      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <span className="text-sm text-gray-500">Statut clinique :</span>
        <StatusBadge kind="clinical" value={c.status} size="md" />
        <span className="ms-3 text-sm text-gray-500">Statut financier :</span>
        <StatusBadge kind="financial" value={c.financialStatus} size="md" />
        {atCounter ? (
          <span className="flex flex-wrap items-center gap-2 text-sm text-success-700 dark:text-success-300" data-testid="at-counter">Au comptoir : {formatXOF(due.total)} à régler <button type="button" className="text-theme-xs text-gray-500 underline" onClick={() => run(recallFromCounter, { consultationIds: [c.id] })}>Reprendre</button></span>
        ) : null}
        {(() => {
          // Raccourcis : facturer, encaisser, voir la facture, sans descendre en bas de la fiche.
          const inv = c.invoiceId ? db.invoices.find((i) => i.id === c.invoiceId) : undefined;
          const bal = inv && inv.kind === "facture" && inv.status !== "brouillon" && inv.status !== "annulee" ? invoiceBalance(db, inv) : 0;
          if (inv && bal > 0 && can("encaissement", "create"))
            return (
              <span className="flex flex-wrap gap-2" data-testid="quick-billing">
                <Button size="xs" variant="accent" onClick={() => setPayInvoice(inv.id)}>Encaisser {formatXOF(bal)}</Button>
                <Link href={`/facturation/factures/${inv.id}`} className="inline-flex h-8 items-center rounded-xl border border-gray-300 px-3 text-theme-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300">Facture {inv.code}</Link>
              </span>
            );
          if (inv) return <Link href={`/facturation/factures/${inv.id}`} className="text-theme-sm font-medium text-brand-600 hover:underline">Facture {inv.code}{inv.status === "brouillon" ? " (à valider)" : bal === 0 ? " · réglée" : ""}</Link>;
          return null;
        })()}
        {c.syncStatus && <StatusBadge kind="sync" value={c.syncStatus} />}
      </div>

      {consent && <ConsentButton patientId={c.patientId} act={c.diagnosis ? `prise en charge de : ${c.diagnosis}` : ""} onClosed={() => setConsent(false)} />}
      {recap && (
        <FinishVisitModal
          title={canFinish ? "Terminer la consultation" : "Envoyer au comptoir"}
          acts={recapActs.map((x) => ({ id: x.id, label: x.label, qty: x.qty, price: x.unitPrice }))}
          meds={recapMeds}
          invoices={due.invoices.map((x) => ({ id: x.inv.id, code: x.inv.code, due: x.due }))}
          outside={drafted.filter((l) => !l.productId || l.external).length + prescriptions.filter((r) => r.external && r.status !== "annulee").length}
          blocking={canFinish && isVetResp && !draft?.diagnosis.trim() ? "Écrivez le diagnostic retenu avant de terminer." : undefined}
          finishing={canFinish}
          onClose={() => setRecap(false)}
          onConfirm={finishAndSend}
        />
      )}
      {payInvoice && <PaymentModal isOpen onClose={() => setPayInvoice(null)} invoiceId={payInvoice} />}

      {!editing && prescriptions.length > 0 && (
        <ComponentCard title="Ordonnance remise au propriétaire" desc="Dépliez pour relire ; imprimez ou envoyez-la avec les conseils" className="print:hidden" collapsible="open" foldKey="cons-ordonnance-rapide" summary={`${new Set(prescriptions.map((p) => p.orderId ?? p.id)).size} ordonnance(s)`}>
          <OrderGroupsList rows={prescriptions} openFirst />
        </ComponentCard>
      )}

      {!editing && <ConsultationReportsCard consultationId={c.id} patientId={c.patientId} />}

      <ConsultationTeamCard c={c} />
      {!editing && <ComponentCard title="Aperçu médical complet" className="print:hidden" collapsible="closed" summary="Toutes les rubriques et pièces jointes"><ClinicalReview v={c}/></ComponentCard>}
      {!editing && <ConsultationChainCard c={c} />}

      {editing && draft ? (
        <ConsultationEditor value={draft} onChange={setDraft} lockParties actsLocked={!!c.invoiceId} rx={rxDraft} onRx={setRxDraft} existingRx={prescriptions} selfId={c.id} />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3 xl:gap-6">
          <div className="space-y-4 xl:col-span-2">
            <ComponentCard title="Compte rendu de consultation" desc={c.status === "valide" ? <span className="print:hidden">Validé par {userName(db, c.validatedById)} le {formatDateTime(c.validatedAt)}</span> : undefined}>
              <InfoGrid
                items={[
                  { label: "Client", value: clientName(db, c.clientId) },
                  { label: "Patient", value: <Link className="inline-flex items-center gap-2 text-brand-600 hover:underline" href={`/patients/${c.patientId}`}><PatientThumb patient={db.patients.find((x) => x.id === c.patientId)} size="md" />{patientName(db, c.patientId)}</Link> },
                  { label: "Reçu par", value: <span className="print:hidden">{userName(db, seenByOf(c))}</span> },
                  { label: "Vétérinaire responsable", value: userName(db, c.vetId) },
                  { label: "Constantes", value: vitalsText(c) || "—", wide: true },
                  { label: "Contrôle recommandé", value: c.followUpDate ? formatDate(c.followUpDate) : "—" },
                  { label: "Anamnèse", value: c.anamnesis, wide: true },
                  { label: "Cadre", value: CONTEXT_LABELS[c.context ?? "clinique"] },
                  ...((c.systemExam ?? []).length ? [{ label: "Examen par appareil", value: <span className="whitespace-pre-line">{systemExamSummary(c.systemExam, db.patients.find((x) => x.id === c.patientId)?.species)}</span>, wide: true }] : []),
                  { label: "Examen clinique", value: c.exam, wide: true },
                  ...(c.examModules ?? []).map((m) => ({ label: `Volet ${examModule(m.key)?.label ?? m.key}`, value: moduleText(m).replace(/^[^—]+— /, ""), wide: true })),
                  { label: "Hypothèses", value: c.hypotheses, wide: true },
                  {
                    label: c.status !== "valide" && c.diagnosisProposed && c.diagnosis === c.diagnosisProposed ? "Diagnostic proposé (à confirmer)" : "Diagnostic retenu",
                    value: (
                      <span className="block space-y-1">
                        <span className="block">{c.diagnosis || "—"}</span>
                        {c.diagnosisProposed && c.diagnosisProposed !== c.diagnosis && <span className="block text-theme-xs text-gray-500 print:hidden">Proposé par {userName(db, c.diagnosisProposedById)} : « {c.diagnosisProposed} »</span>}
                        {(c.diagnosisAmends ?? []).map((a) => <span key={a.at} className="block text-theme-xs text-gray-500 print:hidden">Corrigé le {formatDateTime(a.at)} par {userName(db, a.byId)} (avant : « {a.from} ») — {a.reason}</span>)}
                        {c.status === "valide" && isVetResp && !amend && <button type="button" className="text-theme-xs font-medium text-brand-600 hover:underline print:hidden" onClick={() => setAmend({ diagnosis: c.diagnosis, reason: "" })}>Corriger le diagnostic</button>}
                        {amend && (
                          <span className="block space-y-1.5 rounded-lg border border-gray-200 p-2 print:hidden dark:border-gray-700">
                            <textarea aria-label="Nouveau diagnostic" value={amend.diagnosis} onChange={(e) => setAmend({ ...amend, diagnosis: e.target.value })} rows={2} className="w-full rounded-md border border-gray-300 bg-transparent p-1.5 text-sm dark:border-gray-700" />
                            <input aria-label="Motif de la correction" value={amend.reason} onChange={(e) => setAmend({ ...amend, reason: e.target.value })} placeholder="Pourquoi (résultat d'examen, évolution…)" className="h-8 w-full rounded-md border border-gray-300 bg-transparent px-1.5 text-sm dark:border-gray-700" />
                            <span className="flex gap-2"><Button size="xs" onClick={() => run(amendDiagnosis, { id: c.id, ...amend }).ok && setAmend(null)}>Enregistrer</Button><Button size="xs" variant="ghost" onClick={() => setAmend(null)}>Annuler</Button></span>
                          </span>
                        )}
                      </span>
                    ),
                    wide: true,
                  },
                  { label: "Examens complémentaires", value: c.complementaryExams, wide: true },
                  ...(c.watchNote ? [{ label: "Mise en observation", value: c.watchNote, wide: true }] : []),
                  ...(lifestyleText(c.lifestyle).length ? [{ label: "Mode de vie, alimentation, comportement", value: <span className="block space-y-0.5">{lifestyleText(c.lifestyle).map((t) => <span key={t} className="block">{t}</span>)}{c.lifestyle?.photos?.length ? <span className="mt-1 flex flex-wrap gap-1.5">{c.lifestyle.photos.map((ph) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={ph.id} src={ph.dataUrl} alt={ph.caption ?? "Photo"} title={ph.caption} className="size-20 rounded-lg object-cover" />
                  ))}</span> : null}</span>, wide: true }] : []),
                  ...(c.rxProposal ? [{ label: "Traitement proposé (assistant)", value: c.rxProposal, wide: true }] : []),
                  { label: "Plan de soins", value: <span className="whitespace-pre-wrap">{c.carePlan}</span>, wide: true },
                  { label: "Observations", value: c.observations, wide: true },
                ]}
              />
              {(c.administered?.length ?? 0) > 0 && (
                <div className="mt-3 rounded-xl border border-gray-200 p-3 dark:border-gray-700">
                  <p className="text-theme-xs font-semibold uppercase tracking-wide text-gray-500">Soins administrés au cabinet</p>
                  <ul className="mt-1 space-y-0.5 text-sm text-gray-700 dark:text-gray-300">
                    {c.administered!.map((x) => {
                      const p = db.products.find((y) => y.id === x.productId);
                      return <li key={x.id}>{p?.brandName ?? p?.name} — {x.qty.toLocaleString("fr-FR")} {p?.clinicUse?.unit ?? ""} {x.route}{x.draws?.length ? ` · lot ${[...new Set(x.draws.map((d) => d.lotRef))].join(", ")}` : ""}</li>;
                    })}
                  </ul>
                </div>
              )}
              {(c.vaccines?.length ?? 0) > 0 && (
                <div data-testid="consult-vaccines" className="mt-3 rounded-xl border border-gray-200 p-3 dark:border-gray-700">
                  <p className="text-theme-xs font-semibold uppercase tracking-wide text-gray-500">Vaccins faits</p>
                  <ul className="mt-1 space-y-0.5 text-sm text-gray-700 dark:text-gray-300">
                    {c.vaccines!.map((x) => {
                      const p = db.products.find((y) => y.id === x.productId);
                      return <li key={x.id}>{p?.brandName ?? p?.name} — {x.qty} {(p?.stockUnit ?? "dose").toLowerCase()}{x.draws?.length ? ` · lot ${x.draws.map((d) => d.lotRef).join(", ")}` : ""}{x.nextDue ? ` · rappel le ${formatDate(x.nextDue)}` : ""}</li>;
                    })}
                  </ul>
                </div>
              )}
              {c.euthanasiaRecorded && <DemoNotice tone="warning">Un acte d&apos;euthanasie a été saisi. Conformément aux règles de la démonstration, le statut vital du patient n&apos;est pas modifié automatiquement.</DemoNotice>}
              <div className="hidden print:block"><DocFooter /></div>
            </ComponentCard>
          </div>
          <ComponentCard title="Actes">
            <VisitActs visit={c}/>
            {db.invoices.filter(inv=>inv.id===c.invoiceId).map(inv=><div className="print:hidden" key={inv.id}><p>Corriger les lignes sur la facture {inv.code}</p><BillActions inv={inv}/></div>)}
            {c.acts.map((a) => (
              <div key={a.id} className="flex justify-between text-sm">
                <span>
                  {a.label} × {a.qty}
                </span>
                <span>{formatXOF(a.qty * a.unitPrice)}</span>
              </div>
            ))}
            <p className="border-t border-gray-100 pt-2 text-end text-sm font-semibold dark:border-gray-800">{formatXOF(total)}</p>
          </ComponentCard>
        </div>
      )}

      {!editing && <ExamRequestsCard c={c} />}
      {!editing && <ConsultationDriveCard c={c} />}
      {!editing && <TravelFeeCard refs={{ consultationId: c.id, appointmentId: c.appointmentId }} clientId={c.clientId} patientId={c.patientId} date={c.date} title="Transport de cette consultation" />}
      {!editing && <SignedConsentsCard patientId={c.patientId} consultationId={c.id} />}
      {!editing && <ConsultationPhotos c={c} />}
      {!editing && <ConsultationAdvice c={c} live={draft ? [draft.reason, draft.anamnesis, draft.exam, draft.diagnosis].filter(Boolean).join(" \n ") : undefined} />}
      {(() => {
        const pt = db.patients.find((x) => x.id === c.patientId);
        return pt && /^(chien|chat)/i.test(pt.species) ? <PatientNutritionCard patient={pt} /> : null;
      })()}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6 print:hidden">
        <ComponentCard title="Statut financier" desc="Règle habituelle : paiement préalable. Exceptions soumises à approbation DG.">
          <div className="space-y-3 text-sm">
            {c.paymentException && (
              <p className="text-gray-600 dark:text-gray-400">
                Exception demandée par {userName(db, c.paymentException.requestedById)} : « {c.paymentException.reason} »{c.paymentException.decision && ` — ${c.paymentException.decision === "approuvee" ? "approuvée" : "refusée"} par ${userName(db, c.paymentException.decidedById)}`}
              </p>
            )}
            {c.invoiceId && (
              <p>
                Facturée :{" "}
                <Link className="font-medium text-brand-600 hover:underline" href={`/facturation/factures/${c.invoiceId}`}>
                  {db.invoices.find((i) => i.id === c.invoiceId)?.code}
                </Link>
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {c.financialStatus === "non_regle" && can("facturation", "create") && (
                <>
                  <Button size="xs" variant="soft" onClick={() => run(markPrepaid, { id: c.id })}>
                    Constater le paiement préalable
                  </Button>
                  <Button size="xs" variant="outline" onClick={exc.openModal}>
                    Demander une exception
                  </Button>
                </>
              )}
              {c.financialStatus === "exception_demandee" && user?.roleId === "dg" && (
                <>
                  <Button size="xs" onClick={() => run(decidePaymentException, { id: c.id, approve: true })}>Approuver (DG)</Button>
                  <Button size="xs" variant="outline" onClick={() => run(decidePaymentException, { id: c.id, approve: false })}>Refuser</Button>
                </>
              )}
              {!c.invoiceId && !c.legacy && can("facturation", "create") && (
                <Button size="xs" variant="ghost" onClick={() => { setBeforeAmount(c.acts.length ? String(total) : ""); setBeforeDate(c.date.slice(0, 10)); before.openModal(); }}>
                  Déjà facturée avant Cliva
                </Button>
              )}
              {c.legacy && c.legacyPrevStatus !== undefined && can("facturation", "create") && (
                <Button size="xs" variant="ghost" onClick={() => run(unmarkBilledBeforeCliva, { id: c.id })}>
                  Remettre à facturer dans Cliva
                </Button>
              )}
              {!c.invoiceId && !c.legacy && can("facturation", "create") && (
                <Button size="xs" variant="secondary" onClick={() => { const r = run(createGroupedInvoice, { clientId: c.clientId, consultationIds: [c.id] }); if (r.ok && r.data) router.push(`/facturation/factures/${r.data}`); }}>
                  Facturer actes et produits
                </Button>
              )}
            </div>
          </div>
        </ComponentCard>
        <ComponentCard title="Suivi et contrôle">
          <div className="flex flex-wrap gap-2">
            {can("agenda", "create") && (
              <Button size="xs" variant="outline" onClick={() => router.push("/agenda?nouveau=1")}>
                Planifier un contrôle
              </Button>
            )}
            {(user?.roleId === "dg" || baseRole(user?.roleId) === "vet") && !c.euthanasiaRecorded && (
              <Button size="xs" variant="ghost" onClick={euth.openModal}>
                Saisir un acte d&apos;euthanasie
              </Button>
            )}
          </div>
          <p className="text-theme-xs text-gray-500">La déclaration de décès se fait séparément depuis la fiche patient, avec confirmation explicite.</p>
        </ComponentCard>
      </div>

      <ComponentCard
        title="Prescriptions"
        className="print:hidden"
        actions={
          can("prescriptions", "create") && (
            <Button size="sm" variant="outline" startIcon={<PlusIcon />} onClick={rx.openModal}>
              Prescrire
            </Button>
          )
        }
      >
        <PrescriptionsTable rows={prescriptions} onDeliver={setDeliver} />
      </ComponentCard>

      <ComponentCard title="Examens et documents" className="print:hidden">
        <LinkedDocuments refs={[{ kind: "consultation", id: c.id }]} addTo={{ kind: "consultation", id: c.id }} />
      </ComponentCard>

      {removal !== "role" && <div className="flex justify-end print:hidden"><RemovalGate kind="consultation" id={c.id} /></div>}
      {(editing || canSend) && (
        <div data-testid="visit-bar" className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 me-16 flex flex-wrap items-center justify-end gap-2 rounded-2xl border border-gray-200 bg-white p-2 shadow-theme-lg md:bottom-4 md:ms-auto md:me-20 md:w-fit md:p-3 dark:border-gray-800 dark:bg-gray-900 print:hidden">
          {editing && <Button size="sm" variant="outline" className="max-sm:flex-1" onClick={() => saveDraft()}>Enregistrer</Button>}
          {canFinish ? <Button size="sm" variant="accent" className="max-sm:flex-1" onClick={openRecap}>{c.legacy ? "Terminer" : <><span className="sm:hidden">Terminer</span><span className="max-sm:hidden">Terminer et envoyer au comptoir</span></>}</Button>
            : canSend && !editing ? <Button size="sm" variant="accent" className="max-sm:flex-1" onClick={openRecap}>Envoyer au comptoir · {formatXOF(due.total)}</Button> : null}
        </div>
      )}

      <PrescriptionModal isOpen={rx.isOpen} onClose={rx.closeModal} patientId={c.patientId} consultationId={c.id} />
      <DeliveryModal prescription={deliver} onClose={() => setDeliver(null)} />
      <ConfirmDialog isOpen={ret.isOpen} onClose={ret.closeModal} title="Renvoyer en brouillon" message="L'auteur pourra compléter le dossier." reasonLabel="Motif" onConfirm={(reason) => run(returnToDraft, { id: c.id, reason }).ok} />
      <ConfirmDialog
        isOpen={before.isOpen}
        onClose={before.closeModal}
        title="Déjà facturée avant Cliva"
        confirmLabel="Marquer hors comptabilité"
        message="Cette consultation a été facturée et encaissée dans l'ancien cahier ou l'ancien logiciel. Elle ne créera ni facture, ni encaissement dans Cliva, et ne comptera pas dans le chiffre d'affaires. Le montant noté sert seulement au panier moyen du client."
        onConfirm={() => run(markBilledBeforeCliva, { id: c.id, date: beforeDate || undefined, amount: beforeAmount.trim() ? Number(beforeAmount.replace(/\s/g, "").replace(",", ".")) : undefined }).ok}
      >
        <label className="mt-3 block text-sm font-medium text-gray-700 dark:text-gray-300">
          Date réelle de la facture (pour les analyses de l&apos;année)
          <input type="date" value={beforeDate} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setBeforeDate(e.target.value)} aria-label="Date réelle de la facture" className="mt-1 h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700" />
        </label>
        <label className="mt-3 block text-sm font-medium text-gray-700 dark:text-gray-300">
          Montant noté dans l&apos;ancien cahier (FCFA, facultatif)
          <input value={beforeAmount} onChange={(e) => setBeforeAmount(e.target.value)} inputMode="numeric" aria-label="Montant noté dans l'ancien cahier" className="mt-1 h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700" />
        </label>
      </ConfirmDialog>
      <ConfirmDialog isOpen={exc.isOpen} onClose={exc.closeModal} title="Exception au paiement préalable" message="La demande sera soumise à l'approbation du DG." reasonLabel="Motif" onConfirm={(reason) => run(requestPaymentException, { id: c.id, reason }).ok} />
      <ConfirmDialog isOpen={euth.isOpen} onClose={euth.closeModal} title="Saisir un acte d'euthanasie" tone="danger" message="L'acte est tracé. Le statut vital du patient NE sera PAS modifié automatiquement : une déclaration de décès distincte reste nécessaire." confirmLabel="Saisir l'acte" onConfirm={() => run(recordEuthanasia, { id: c.id }).ok} />
    </div>
  );
}

/** Rapports d'examens complémentaires faits pendant ou après cette consultation. */
function ConsultationReportsCard({ consultationId, patientId }: { consultationId: string; patientId: string }) {
  const { db } = useDemo();
  const [open, setOpen] = useState(false);
  const [print, setPrint] = useState<string | null>(null);
  const [lab, setLab] = useState(false);
  const patient = db.patients.find((p) => p.id === patientId);
  if (!patient) return null;
  const list = (db.examReports ?? []).filter((r) => r.consultationId === consultationId);
  const labs = (db.labResults ?? []).filter((r) => r.consultationId === consultationId);
  return (
    <ComponentCard title="Rapports d'examen" desc="Échographie, radiographie, autopsie… avec images, ordonnance et conseils, à imprimer pour le propriétaire" className="print:hidden" collapsible={list.length ? "open" : "closed"} foldKey="cons-rapports" summary={list.length ? `${list.length} rapport(s)` : "Aucun"}
      actions={<div className="flex flex-wrap gap-2"><Button size="xs" variant="outline" onClick={() => setLab(true)}>Saisir des analyses de sang</Button><Button size="xs" variant="accent" onClick={() => setOpen(true)}>Nouveau rapport</Button></div>}>
      {!!labs.length && <p className="mb-2 text-theme-sm">Analyses de sang : {labs.map((r) => r.code).join(", ")} — <Link href={`/patients/${patient.id}?tab=analyses`} className="text-brand-600 hover:underline">voir dans le dossier</Link></p>}
      {list.length ? <ul className="space-y-1.5 text-theme-sm">{list.map((r) => <li key={r.id} className="flex flex-wrap items-center gap-2"><span className="font-medium">{r.code}</span><span>{EXAM_REPORT_KINDS[r.kind]}</span><span className="text-gray-500">{r.conclusion.slice(0, 80)}</span><Button size="xs" variant="outline" onClick={() => setPrint(r.id)}>Imprimer / PDF</Button></li>)}</ul> : <p className="text-theme-sm text-gray-500">Aucun rapport pour cette consultation.</p>}
      <ExamReportModal patient={patient} open={open} consultationId={consultationId} onClose={() => setOpen(false)} />
      <LabResultModal patient={patient} open={lab} consultationId={consultationId} onClose={() => setLab(false)} />
      <ClientReportModal patient={patient} open={!!print} examReportId={print ?? undefined} onClose={() => setPrint(null)} />
    </ComponentCard>
  );
}
