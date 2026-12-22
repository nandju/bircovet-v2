"use client";

import { uid } from "@/lib/format";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useQueryParam } from "@/hooks/useQueryFlag";
import { useRouter } from "@/i18n/navigation";
import { createConsultation, submitConsultation, type ConsultationInput } from "@/lib/services/consultationsService";
import { createPrescriptionOrder } from "@/lib/services/prescriptionsService";
import { createGroupedInvoice } from "@/lib/services/invoicesService";
import { useToast } from "@/context/ToastContext";
import { emptyRx, rxFilled, rxProblem, type RxDraft } from "./RxDraftEditor";
import type { ConsultationContext } from "@/lib/types";
import { useEffect, useState } from "react";
import {PaperDesk} from "./PaperDesk";
import {clinicalEmpty} from "./ClinicalReview";
import { useFormDraft } from "@/hooks/useFormDraft";
import { formatDateTime } from "@/lib/format";
import ConsultationEditor, { emptyConsultation } from "./ConsultationEditor";
import { baseRole } from "@/lib/permissions";
import { canReceive } from "@/lib/consultationTeam";

export default function NewConsultation() {
  const { db, run, user, can } = useDemo();
  const router = useRouter();
  const toast = useToast();
  const patientParam = useQueryParam("patient");
  const rdvParam = useQueryParam("rdv");
  const contextParam = useQueryParam("cadre") as ConsultationContext | null;
  const suiteParam = useQueryParam("suite");
  const intakeRef=useQueryParam("inscription");
  const motifParam = useQueryParam("motif")??db.preRegistrations?.find(x=>x.id===intakeRef&&x.status==="client")?.request.reason??null;
  const [rx, setRx] = useState<RxDraft>(emptyRx);
  // Reçu par : la personne connectée si elle fait partie de l'équipe soignante (vétérinaire ou assistant).
  const [v, setV] = useState<ConsultationInput>(() => emptyConsultation("", "", user && ["dg", "vet"].includes(baseRole(user.roleId)) ? user.id : "", user && canReceive(user) ? user.id : ""));

  useEffect(() => {
    const appt = rdvParam ? db.appointments.find((a) => a.id === rdvParam) : undefined;
    const prevCons = suiteParam ? db.consultations.find((c) => c.id === suiteParam) : undefined;
    const patient = db.patients.find((p) => p.id === (appt?.patientId ?? patientParam ?? prevCons?.patientId));
    if (appt || patient) {
      setV((s) => ({
        ...s,
        clientId: appt?.clientId ?? patient?.ownerId ?? "",
        patientId: patient?.id ?? "",
        reason: appt?.reason ?? (prevCons ? `Contrôle — ${prevCons.reason}` : motifParam || s.reason),
        followsId: prevCons?.id ?? s.followsId,
        appointmentId: appt?.id, teamIds:appt?.teamIds,
        vetId: appt && db.users.find((u) => u.id === appt.practitionerId && ["dg", "vet"].includes(baseRole(u.roleId))) ? appt.practitionerId : s.vetId,
        // Rendez-vous pris avec un assistant : c'est lui qui reçoit l'animal.
        seenById: appt && db.users.find((u) => u.id === appt.practitionerId && canReceive(u)) ? appt.practitionerId : s.seenById,
        financialStatus: appt?.queueStatus === "regle" || appt?.queueStatus === "en_consultation" ? "regle_avance" : "non_regle",
        ...(appt?.home
          ? {
              context: "domicile" as const,
              reason: `${appt.home.reason === "urgence" ? "Urgence à domicile" : "Consultation à domicile"} — ${appt.reason}`,
              acts: [
                { id: uid("act"), label: appt.home.reason === "urgence" ? "Consultation d'urgence à domicile" : "Consultation à domicile", qty: 1, unitPrice: appt.home.reason === "urgence" ? 25000 : 20000 },
                ...(appt.home.travelFee > 0 && appt.home.travelFeeTo !== "intervenant" ? [{ id: uid("act"), label: `Frais de déplacement — ${appt.home.address}`, qty: 1, unitPrice: appt.home.travelFee }] : []),
              ],
            }
          : {}),
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientParam, rdvParam, suiteParam, motifParam]);

  useEffect(() => {
    // Urgence ou visite sur le terrain ouverte depuis « Consultations à domicile » : le cadre est déjà choisi.
    if (contextParam && ["urgence", "domicile", "teleconsultation", "clinique"].includes(contextParam)) {
      setV((s) => ({
        ...s,
        context: contextParam,
        acts: contextParam === "urgence" || contextParam === "domicile" ? [{ id: uid("act"), label: contextParam === "urgence" ? "Consultation d'urgence" : "Consultation à domicile", qty: 1, unitPrice: contextParam === "urgence" ? 25000 : 20000 }] : s.acts,
      }));
    }
  }, [contextParam]);

  /**
   * Enregistre la consultation, puis l'ordonnance rédigée avec elle ; « facturer » établit aussitôt la facture
   * des actes et soins (urgence, visite sur le terrain), à encaisser sur place.
   */
  // Brouillon gardé sur le poste : on peut aller calculer une ration ou consulter le dossier et revenir sans rien perdre.
  const draftKey = `consultation.${rdvParam ? `rdv-${rdvParam}` : patientParam ? `pt-${patientParam}` : suiteParam ? `suite-${suiteParam}` : "nouvelle"}`;
  const draft = useFormDraft<{ v: ConsultationInput; rx: RxDraft }>(draftKey, { v, rx }, (d) => {
    setV(d.v);
    setRx(d.rx);
  }, { isEmpty: clinicalEmpty });

  const save = (mode: "brouillon" | "soumettre" | "facturer") => {
    const problem = rxProblem(rx);
    if (problem) return toast.show("error", problem);
    const r = run(createConsultation, v);
    if (!r.ok || !r.data) return;
    const id = r.data;
    draft.clear();
    if (rxFilled(rx).length) run(createPrescriptionOrder, { patientId: v.patientId, consultationId: id, vetId: v.vetId, lines: rxFilled(rx), note: rx.note, advice: v.advice });
    if (mode === "soumettre") run(submitConsultation, { id });
    if (mode === "facturer") {
      const inv = run(createGroupedInvoice, { clientId: v.clientId, consultationIds: [id] });
      if (inv.ok && inv.data) return router.push(`/facturation/factures/${inv.data}`);
    }
    router.push(`/consultations/${id}`);
  };
  const ready = !!v.patientId && !!v.reason.trim() && !!v.vetId;
  const fieldCase = v.context === "urgence" || v.context === "domicile";

  return (
    <div>
      <PageBreadcrumb
        pageTitle="Nouvelle consultation"
        trail={[{ label: "Consultations", href: "/consultations" }]}
        actions={
          <>
            <Button size="sm" variant="outline" onClick={() => { draft.clear(); router.back(); }}>
              Annuler
            </Button>
            <Button size="sm" variant="outline" onClick={() => save("brouillon")} disabled={!ready}>
              Enregistrer le brouillon
            </Button>
            {can("facturation", "create") && (
              <Button size="sm" variant={fieldCase ? "primary" : "outline"} onClick={() => save("facturer")} disabled={!ready} title="Enregistre la consultation et établit la facture des actes et soins">
                Enregistrer et facturer
              </Button>
            )}
            <Button size="sm" variant={fieldCase ? "outline" : "primary"} onClick={() => save("soumettre")} disabled={!ready || !v.diagnosis.trim()}>
              Soumettre à validation
            </Button>
          </>
        }
      />
      {fieldCase && (
        <p className="mb-4 rounded-2xl border border-brand-200 bg-brand-25 p-3 text-theme-sm text-brand-800 dark:border-brand-800 dark:bg-brand-500/10 dark:text-brand-200">
          {v.context === "urgence" ? "Urgence" : "Visite sur le terrain"} : anamnèse, constantes, examen, soins faits sur place, ordonnance, puis « Enregistrer et facturer » pour établir la facture tout de suite. Les photos de l&apos;examen s&apos;ajoutent sur la fiche de la consultation.
        </p>
      )}
      {draft.restoredAt && (
        <p data-testid="draft-restored" className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-accent-300 bg-accent-50 p-3 text-theme-sm text-brand-800">
          Saisie reprise là où vous l&apos;aviez laissée ({formatDateTime(new Date(draft.restoredAt))}).
          <button type="button" className="font-medium underline" onClick={() => { draft.clear(); router.refresh(); window.location.reload(); }}>Repartir d&apos;une fiche vide</button>
        </p>
      )}
      <PaperDesk patientId={v.patientId} key={v.patientId}/>
      <ConsultationEditor value={v} onChange={setV} rx={rx} onRx={setRx} />
    </div>
  );
}
