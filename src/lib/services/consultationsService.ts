import {paperImport,type PaperOrigin} from "../paperVisit";
import {necError} from "../condition";
import { checkVaccinesChange, syncVaccines } from "./vaccinationService";
import { syncAdministered } from "./clinicUseService";
import { settingsOf } from "../followup";
import { startPlanInDraft } from "./followUpService";
import { can, CLINICAL_VALIDATORS, RESPONSIBLE_VET_ROLES, roleIn } from "../permissions";
import { addDays, uid } from "../format";
import type { ActionCtx, AdviceNote, BillableAct, Consultation, ConsultationPhoto, DemoDB, ExamFile, RoleId } from "../types";
import { cleanAdvice } from "./adviceService";
import { canReceive, seenByOf } from "../consultationTeam";
import { createTask } from "./tasksService";
import { audit, fail, must, nextCode, notify, produce, requireOnline, requireRole, type Service } from "./core";

export type ConsultationInput = Omit<
  Consultation,
  "id" | "code" | "authorId" | "status" | "validatedById" | "validatedAt" | "invoiceId" | "paymentException" | "establishmentId" | "syncStatus"
> & { establishmentId?: string };

const MAX_EXAM_FILES = 8;
/** Contrôle des pièces d'un résultat : lien https, image ou PDF de taille raisonnable. */
function cleanExamFiles(files: ExamFile[] | undefined): ExamFile[] | undefined {
  if (!files?.length) return undefined;
  if (files.length > MAX_EXAM_FILES) fail(`${MAX_EXAM_FILES} pièces au plus par examen.`);
  for (const f of files) {
    if (f.kind === "lien" && !/^https:\/\/\S+$/i.test(f.url ?? "")) fail("Le lien du résultat doit commencer par https://");
    if (f.kind === "image" && !/^data:image\//.test(f.dataUrl ?? "")) fail("Image de résultat illisible.");
    if (f.kind === "pdf" && !/^data:application\/pdf/.test(f.dataUrl ?? "")) fail("Le fichier doit être un PDF.");
    if ((f.dataUrl?.length ?? 0) > 2_800_000) fail(`« ${f.name} » est trop lourd (2 Mo au plus) : mettez-le sur le Drive et collez le lien.`);
  }
  return files;
}

/**
 * Examens complémentaires : un résultat saisi passe l'examen en « résultat » et le reporte dans le dossier du patient
 * (une seule fois ; une correction met à jour l'examen du dossier).
 */
function syncExamResults(d: DemoDB, ctx: { now: string; user: { id: string } }, c: Consultation) {
  const p = d.patients.find((x) => x.id === c.patientId);
  for (const r of c.examRequests ?? []) {
    r.files = cleanExamFiles(r.files);
    const text = (r.result ?? "").trim() || (r.files?.length ? `Résultat joint (${r.files.length} pièce${r.files.length > 1 ? "s" : ""})` : "");
    if (!text) continue;
    if (r.status !== "resultat") {
      r.status = "resultat";
      r.resultAt = ctx.now;
      r.resultById = ctx.user.id;
    }
    if (!p) continue;
    const ex = r.patientExamId ? p.exams.find((e) => e.id === r.patientExamId) : undefined;
    if (ex) {
      ex.result = text;
      ex.files = r.files;
    } else {
      const id = uid("exm");
      p.exams.unshift({ id, date: (r.resultAt ?? ctx.now).slice(0, 10), type: r.type, label: r.label, result: text, files: r.files, consultationId: c.id, authorId: ctx.user.id });
      r.patientExamId = id;
    }
  }
}

/**
 * Plan de consignes : chaque étape retenue devient une ligne du suivi à domicile (à cocher jour par jour),
 * le premier contrôle fixe la date de suivi si elle est vide. Une étape retirée disparaît du suivi tant que rien n'y est coché.
 */
function syncCareSteps(d: DemoDB, ctx: { now: string; user: { id: string } }, c: Consultation) {
  const steps = (c.careSteps ?? []).filter((x) => x.text.trim() && x.day >= 0 && x.day <= 365);
  c.careSteps = steps.length ? steps : undefined;
  d.treatments = d.treatments ?? [];
  const keep = new Set(steps.map((x) => x.treatmentId).filter(Boolean));
  d.treatments = d.treatments.filter((t) => !(t.planId === `care-${c.id}` && !keep.has(t.id) && !t.doses.length));
  const p = d.patients.find((x) => x.id === c.patientId);
  for (const st of steps) {
    const start = addDays(c.date.slice(0, 10), st.day);
    const existing = st.treatmentId ? d.treatments.find((t) => t.id === st.treatmentId) : undefined;
    if (existing) {
      Object.assign(existing, { label: st.text.slice(0, 90), instructions: st.text, startDate: start, days: Math.max(1, st.days) });
      continue;
    }
    const id = uid("trt");
    d.treatments.unshift({ id, code: nextCode(d, "trt", "TRT"), patientId: c.patientId, clientId: p?.ownerId ?? c.clientId, setting: "domicile", consultationId: c.id, label: st.text.slice(0, 90), dose: st.kind === "controle" ? "Contrôle" : "Consigne", route: st.kind === "controle" ? "Visite" : "Consigne", slots: ["08:00"], startDate: start, days: Math.max(1, st.days), vetId: c.vetId, instructions: st.text, status: "actif", doses: [], evolution: [], createdAt: ctx.now, planId: `care-${c.id}` });
    st.treatmentId = id;
  }
  const ctrl = steps.find((x) => x.kind === "controle");
  if (ctrl && !c.followUpDate) c.followUpDate = addDays(c.date.slice(0, 10), ctrl.day);
}

/** Mode de vie : photos contrôlées, et la fiche de l'animal garde le dernier état connu pour la prochaine fois. */
function syncLifestyle(d: DemoDB, c: Consultation) {
  const l = c.lifestyle;
  if (!l) return;
  const photos = (l.photos ?? []).filter((ph) => ph.dataUrl);
  if (photos.length > 8) fail("8 photos au plus pour le mode de vie.");
  for (const ph of photos) {
    if (!/^data:image\//.test(ph.dataUrl)) fail("Photo du mode de vie illisible.");
    if (ph.dataUrl.length > 2_000_000) fail("Une photo du mode de vie est trop lourde.");
  }
  const clean = { ...l, photos: photos.length ? photos : undefined, mealsPerDay: l.mealsPerDay && l.mealsPerDay > 0 && l.mealsPerDay <= 10 ? Math.round(l.mealsPerDay) : undefined };
  const filled = Object.entries(clean).some(([, v]) => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== ""));
  c.lifestyle = filled ? clean : undefined;
  const p = d.patients.find((x) => x.id === c.patientId);
  if (p && filled && (!p.lifestyle?.updatedAt || p.lifestyle.updatedAt <= c.date)) p.lifestyle = { ...clean, updatedAt: c.date, consultationId: c.id };
}

/** La personne qui a reçu l'animal doit être un membre actif de l'équipe soignante. */
function checkSeenBy(db: { users: { id: string; roleId: RoleId; active: boolean }[] }, id: string) {
  const u = must(db.users.find((x) => x.id === id), "Personne qui a reçu l'animal introuvable.");
  if (!canReceive(u)) fail("« Reçu par » : choisissez un membre actif habilité de l'équipe.");
}

function checkVet(db: { users: { id: string; roleId: RoleId }[] }, vetId: string) {
  const vet = must(db.users.find((u) => u.id === vetId), "Vétérinaire responsable requis.");
  if (!roleIn(vet.roleId, RESPONSIBLE_VET_ROLES)) fail("Le responsable clinique doit être un vétérinaire habilité (un assistant ne peut pas être responsable).");
}

function createCompanions(d:DemoDB,ctx:ActionCtx,first:Consultation,ids?:string[]){
  delete first.groupIds;
  if(!ids?.length)return;
  const primary=must(d.patients.find(p=>p.id===first.patientId));
  if(primary.ownerId!==first.clientId)fail("Vérifiez le propriétaire du groupe.");
  first.visitGroup=first.id;
  for(const patientId of new Set(ids)){
    const p=must(d.patients.find(x=>x.id===patientId));
    if(p.id===primary.id||p.archived||p.ownerId!==first.clientId||p.species!==primary.species||p.vitalStatus!=="vivant")fail("Groupe incompatible. Vérifiez les patients.");
    const code=nextCode(d,"consultation","CONS");
    d.consultations.push({id:uid("con"),code,patientId,visitGroup:first.id,clientId:first.clientId,establishmentId:first.establishmentId,
      vetId:first.vetId,seenById:first.seenById,authorId:first.authorId,status:"brouillon",date:first.date,context:first.context,
      reason:first.reason,anamnesis:"",exam:"",hypotheses:"",diagnosis:"",complementaryExams:"",carePlan:"",observations:"",
      financialStatus:"non_regle",acts:[],syncStatus:first.syncStatus});
    audit(d,ctx,{module:"Consultations",action:"Consultation groupée",target:code,newValue:first.code});
  }
}

export const createConsultation: Service<ConsultationInput & {paperOrigin?:PaperOrigin}, string> = (db, ctx, input) =>
  produce(db, (d) => {
    if (!input.patientId || !input.clientId) fail("Client et patient requis.");
    if (!input.reason.trim()) fail("Motif requis.");
    checkVet(d, input.vetId);
    checkPhotos(input.photos);
    // Reçu par : la personne indiquée, sinon celle qui saisit si elle fait partie de l'équipe soignante, sinon le responsable.
    const me = d.users.find((u) => u.id === ctx.user.id);
    const seenById = input.seenById || (me && canReceive(me) ? me.id : input.vetId);
    checkSeenBy(d, seenById);
    const patient = must(d.patients.find((p) => p.id === input.patientId));
    const issue=necError(input.condition,patient.species);if(issue)fail(issue);
    if (patient.vitalStatus === "decede") fail("Impossible d'ouvrir une consultation pour un animal décédé.");
    const id = uid("con");
    const code = nextCode(d, "consultation", "CONS");
    d.consultations.unshift({
      ...input,
      advice: cleanAdvice(input.advice),
      id,
      code,
      establishmentId: input.establishmentId ?? ctx.establishmentId,
      seenById,
      authorId: ctx.user.id,
      status: "brouillon",
      acts: input.acts,
      syncStatus: ctx.offline ? "en_attente" : undefined,
    });
    createCompanions(d,ctx,d.consultations[0],input.groupIds);
    paperImport(d,ctx,d.consultations[0],input.paperOrigin);
    if (input.administered?.length) {
      if (ctx.offline) fail("Soins administrés : le prélèvement dans les flacons demande d'être en ligne.");
      syncAdministered(d, ctx, d.consultations[0], []);
    }
    if (input.vaccines?.length) {
      if (ctx.offline) fail("Vaccins : la sortie de stock demande d'être en ligne.");
      syncVaccines(d, ctx, d.consultations[0]!, []);
    }
    syncExamResults(d, ctx, d.consultations[0]!);
    syncCareSteps(d, ctx, d.consultations[0]!);
    syncLifestyle(d, d.consultations[0]!);
    if (input.appointmentId) {
      const a = d.appointments.find((x) => x.id === input.appointmentId);
      if (a) a.consultationId = id;
    }
    audit(d, ctx, { module: "Consultations", action: "Création (brouillon)", target: `${code} — ${patient.name}`, newValue: seenById !== input.vetId ? `Reçu par ${d.users.find((u) => u.id === seenById)?.name ?? "?"}, responsable ${d.users.find((u) => u.id === input.vetId)?.name ?? "?"}` : undefined });
    return { message: `Consultation ${code} enregistrée en brouillon.`, data: id };
  });

export const updateConsultation: Service<{ id: string; patch: Partial<ConsultationInput> }> = (db, ctx, { id, patch }) =>
  produce(db, (d) => {
    const c = must(d.consultations.find((x) => x.id === id));
    if (c.status === "valide") fail("Consultation validée : modification verrouillée. Ajoutez une observation complémentaire si nécessaire.");
    if (patch.vetId) checkVet(d, patch.vetId);
    if (patch.seenById) checkSeenBy(d, patch.seenById);
    checkPhotos(patch.photos);
    if(patch.condition){const issue=necError(patch.condition,must(d.patients.find(p=>p.id===(patch.patientId||c.patientId))).species);if(issue)fail(issue)}
    if (patch.seenById && patch.seenById !== seenByOf(c)) audit(d, ctx, { module: "Consultations", action: "Reçu par modifié", target: c.code, oldValue: d.users.find((u) => u.id === seenByOf(c))?.name, newValue: d.users.find((u) => u.id === patch.seenById)?.name });
    if (c.invoiceId && patch.administered && JSON.stringify(patch.administered)!==JSON.stringify(c.administered??[])) fail("Consultation déjà facturée : les soins administrés ne peuvent plus changer.");
    const before = (c.administered ?? []).map((x) => ({ ...x }));
    checkVaccinesChange(c, patch.vaccines, ctx.offline);
    const vaccinesBefore = (c.vaccines ?? []).map((x) => ({ ...x }));
    // Diagnostic écrit par un assistant : c'est une proposition, confirmée ou corrigée à la validation.
    if (patch.diagnosis !== undefined && patch.diagnosis.trim() && patch.diagnosis !== c.diagnosis && !roleIn(ctx.user.roleId, CLINICAL_VALIDATORS)) {
      c.diagnosisProposed = patch.diagnosis.trim();
      c.diagnosisProposedById = ctx.user.id;
    }
    Object.assign(c, patch);
    if (patch.advice) c.advice = cleanAdvice(patch.advice);
    if (patch.administered) {
      if (ctx.offline && JSON.stringify(before.map((x) => [x.id, x.qty, x.productId])) !== JSON.stringify(patch.administered.map((x) => [x.id, x.qty, x.productId]))) fail("Soins administrés : le prélèvement dans les flacons demande d'être en ligne.");
      syncAdministered(d, ctx, c, before);
      // Soin retiré de la fiche : son rappel disparaît du carnet.
      const owner = d.patients.find((p) => p.id === c.patientId);
      if (owner) owner.vaccinations = owner.vaccinations.filter((v) => !v.careId || v.consultationId !== c.id || c.administered?.some((a) => a.id === v.careId));
    }
    if (patch.vaccines) syncVaccines(d, ctx, c, vaccinesBefore);
    syncExamResults(d, ctx, c);
    if (patch.careSteps) syncCareSteps(d, ctx, c);
    if (patch.lifestyle) syncLifestyle(d, c);
    return { message: "Brouillon enregistré." };
  });

/**
 * Résultat d'un examen complémentaire : il peut arriver après la validation de la consultation
 * (laboratoire, test fait plus tard). Il est reporté dans le dossier du patient et le responsable est prévenu.
 */
export const recordExamResult: Service<{ consultationId: string; requestId: string; result: string; files?: ExamFile[] }> = (db, ctx, input) =>
  produce(db, (d) => {
    const c = must(d.consultations.find((x) => x.id === input.consultationId), "Consultation introuvable.");
    const r = must((c.examRequests ?? []).find((x) => x.id === input.requestId), "Examen introuvable.");
    const text = input.result.trim();
    if (input.files) r.files = cleanExamFiles(input.files);
    if (!text && !r.files?.length) fail("Saisissez le résultat ou joignez une image, un PDF ou un lien.");
    const first = r.status !== "resultat";
    r.result = text;
    if (!first) {
      r.resultAt = ctx.now;
      r.resultById = ctx.user.id;
    }
    syncExamResults(d, ctx, c);
    audit(d, ctx, { module: "Consultations", action: first ? "Résultat d'examen saisi" : "Résultat d'examen corrigé", target: `${c.code} — ${r.label}`, newValue: (text || `${r.files?.length ?? 0} pièce(s)`).slice(0, 120) });
    const pat = d.patients.find((p) => p.id === c.patientId);
    const to = [...new Set([c.vetId, seenByOf(c)])].filter((x) => x !== ctx.user.id);
    if (to.length) notify(d, ctx, { title: `Résultat : ${r.label}`, body: `${pat?.name ?? "Patient"} (${c.code}) — ${(text || "résultat joint").slice(0, 140)}`, level: "info", link: `/consultations/${c.id}`, toUserIds: to });
    return { message: "Résultat enregistré et reporté au dossier du patient." };
  });

export const submitConsultation: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    const c = must(d.consultations.find((x) => x.id === id));
    if (c.status !== "brouillon") fail("Seul un brouillon peut être soumis à validation.");
    if (!c.diagnosis.trim()) fail("Le diagnostic retenu doit être renseigné avant soumission.");
    c.status = "a_valider";
    audit(d, ctx, { module: "Consultations", action: "Soumission à validation", target: c.code });
    // Le vétérinaire responsable est prévenu quand le dossier vient de quelqu'un d'autre (assistant le plus souvent).
    if (ctx.user.id !== c.vetId) {
      const seen = d.users.find((u) => u.id === seenByOf(c));
      const pat = d.patients.find((p) => p.id === c.patientId);
      // Un diagnostic proposé par l'assistant part aussi chez le DG, qui peut le confirmer ou le corriger.
      const dgs = c.diagnosisProposed ? d.users.filter((u) => u.roleId === "dg" && u.active !== false && u.id !== c.vetId).map((u) => u.id) : [];
      notify(d, ctx, { title: `Consultation à relire : ${c.code}`, body: `${pat?.name ?? "Patient"} — ${c.reason}. Reçu par ${seen?.name ?? ctx.user.name}, à valider sous votre responsabilité.${c.diagnosisProposed ? ` Diagnostic proposé : « ${c.diagnosisProposed} ».` : ""}`, level: "info", link: `/consultations/${c.id}`, toUserIds: [c.vetId, ...dgs] });
    }
    return { message: "Consultation soumise à la validation du vétérinaire responsable." };
  });

/** v112 : conclusions des actes préventifs sur un animal examiné et apte. */
export const PREVENTIVE_DIAGNOSES = ["Animal apte à la vaccination", "Animal apte au traitement préventif"];

export const validateConsultation: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    requireRole(ctx, CLINICAL_VALIDATORS, "validation clinique");
    requireOnline(ctx, "Validation clinique");
    const c = must(d.consultations.find((x) => x.id === id));
    if (c.status === "valide") fail("Déjà validée.");
    if (!c.diagnosis.trim()) fail("Diagnostic retenu manquant.");
    if (ctx.user.roleId !== "dg" && c.vetId !== ctx.user.id) fail("Seul le vétérinaire responsable (ou le DG) peut valider ce dossier.");
    if (c.diagnosisProposed && c.diagnosisProposed !== c.diagnosis) audit(d, ctx, { module: "Consultations", action: "Diagnostic corrigé à la validation", target: c.code, oldValue: c.diagnosisProposed, newValue: c.diagnosis });
    c.status = "valide";
    c.validatedById = ctx.user.id;
    c.validatedAt = ctx.now;
    audit(d, ctx, { module: "Consultations", action: "Validation clinique", target: c.code, oldValue: "En attente", newValue: "Validé", decision: `Validé par ${ctx.user.name}` });
    if (seenByOf(c) !== ctx.user.id) notify(d, ctx, { title: `Consultation validée : ${c.code}`, body: `Validée par ${ctx.user.name}.`, level: "succes", link: `/consultations/${c.id}`, toUserIds: [seenByOf(c)] });
    // Visite groupée : les animaux simplement vaccinés ou traités en prévention partagent un seul suivi, pour ne pas envoyer dix messages au même client.
    const shared = !!c.visitGroup && PREVENTIVE_DIAGNOSES.includes(c.diagnosis) && d.followUps?.some((f) => f.status === "actif" && f.source === "consultation" && d.consultations.some((x) => x.id === f.sourceId && x.visitGroup === c.visitGroup));
    if (!shared && settingsOf(d).autoStart.consultation) {
      const pat = d.patients.find((p) => p.id === c.patientId);
      startPlanInDraft(d, ctx, { clientId: c.clientId, patientId: c.patientId, source: "consultation", sourceId: c.id, label: `Consultation ${c.code} — ${pat?.name ?? "patient"}`, motif: c.reason, startDate: c.date.slice(0, 10), ownerId: c.vetId });
      return { message: `Consultation validée par ${ctx.user.name}. Suivi client programmé (J0 à J120).` };
    }
    return { message: `Consultation validée par ${ctx.user.name}.` };
  });

/** Corriger le diagnostic d'une consultation validée (DG ou vétérinaire responsable), avec le motif ; l'historique est gardé. */
export const amendDiagnosis: Service<{ id: string; diagnosis: string; reason: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, CLINICAL_VALIDATORS, "correction du diagnostic");
    const c = must(d.consultations.find((x) => x.id === input.id));
    if (ctx.user.roleId !== "dg" && c.vetId !== ctx.user.id) fail("Seul le vétérinaire responsable (ou le DG) peut corriger ce diagnostic.");
    const to = input.diagnosis.trim();
    if (!to) fail("Diagnostic vide.");
    if (!input.reason.trim()) fail("Indiquez pourquoi le diagnostic change (résultat d'examen, évolution…).");
    if (to === c.diagnosis) fail("Le diagnostic n'a pas changé.");
    (c.diagnosisAmends = c.diagnosisAmends ?? []).push({ at: ctx.now, byId: ctx.user.id, from: c.diagnosis, to, reason: input.reason.trim() });
    audit(d, ctx, { module: "Consultations", action: "Diagnostic corrigé", target: c.code, oldValue: c.diagnosis, newValue: to, decision: input.reason.trim() });
    c.diagnosis = to;
    return { message: "Diagnostic corrigé ; l'ancien reste dans l'historique." };
  });

export const returnToDraft: Service<{ id: string; reason: string }> = (db, ctx, { id, reason }) =>
  produce(db, (d) => {
    requireRole(ctx, CLINICAL_VALIDATORS, "renvoi en brouillon");
    const c = must(d.consultations.find((x) => x.id === id));
    if (c.status !== "a_valider") fail("Seul un dossier en attente peut être renvoyé.");
    if (!reason.trim()) fail("Motif requis.");
    c.status = "brouillon";
    c.observations = `${c.observations}\n[Renvoyé en brouillon par ${ctx.user.name} : ${reason}]`.trim();
    audit(d, ctx, { module: "Consultations", action: "Renvoi en brouillon", target: c.code, reason });
    const back = [...new Set([seenByOf(c), c.authorId])].filter((x) => x !== ctx.user.id);
    if (back.length) notify(d, ctx, { title: `Consultation à reprendre : ${c.code}`, body: `${ctx.user.name} : ${reason}`, level: "alerte", link: `/consultations/${c.id}`, toUserIds: back });
    return { message: "Dossier renvoyé en brouillon." };
  });

export const setActs: Service<{ id: string; acts: BillableAct[] }> = (db, ctx, { id, acts }) =>
  produce(db, (d) => {
    const c = must(d.consultations.find((x) => x.id === id));
    if (c.invoiceId) fail("Actes déjà facturés : utilisez un avoir pour corriger.");
    if(c.legacy||(!can(ctx.user.roleId,"consultations","create")&&!can(ctx.user.roleId,"facturation","create")))fail("Correction non autorisée.");
    if(acts.some(a=>!a.label.trim()||!Number.isFinite(a.qty)||a.qty<=0||!Number.isFinite(a.unitPrice)||a.unitPrice<0))fail("Acte ou prix invalide.");
    audit(d,ctx,{module:"Consultations",action:"Correction des actes",target:c.code,oldValue:JSON.stringify(c.acts),newValue:JSON.stringify(acts)});
    c.acts = acts;
    return { message: "Actes facturables mis à jour." };
  });

export const markPrepaid: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    const c = must(d.consultations.find((x) => x.id === id));
    if (c.financialStatus === "facture") fail("Déjà facturée.");
    c.financialStatus = "regle_avance";
    audit(d, ctx, { module: "Consultations", action: "Paiement préalable constaté", target: c.code });
    return { message: "Paiement préalable constaté (statut financier distinct du statut clinique)." };
  });

export const requestPaymentException: Service<{ id: string; reason: string }> = (db, ctx, { id, reason }) =>
  produce(db, (d) => {
    const c = must(d.consultations.find((x) => x.id === id));
    if (!reason.trim()) fail("Motif requis.");
    if (c.financialStatus !== "non_regle") fail("Une exception ne peut être demandée que pour une consultation non réglée.");
    c.financialStatus = "exception_demandee";
    c.paymentException = { requestedById: ctx.user.id, reason, date: ctx.now };
    audit(d, ctx, { module: "Consultations", action: "Demande d'exception au paiement préalable", target: c.code, reason });
    return { message: "Exception demandée — en attente de l'approbation du DG." };
  });

export const decidePaymentException: Service<{ id: string; approve: boolean }> = (db, ctx, { id, approve }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "approbation DG");
    requireOnline(ctx, "Décision financière");
    const c = must(d.consultations.find((x) => x.id === id));
    if (c.financialStatus !== "exception_demandee" || !c.paymentException) fail("Aucune demande en attente.");
    c.paymentException.decidedById = ctx.user.id;
    c.paymentException.decision = approve ? "approuvee" : "refusee";
    c.financialStatus = approve ? "exception_approuvee" : "non_regle";
    audit(d, ctx, { module: "Consultations", action: "Décision d'exception de paiement", target: c.code, decision: approve ? "Approuvée" : "Refusée" });
    return { message: approve ? "Exception approuvée par le DG." : "Exception refusée." };
  });

/** Saisie d'un acte d'euthanasie : ne modifie PAS automatiquement le statut vital. */
export const recordEuthanasia: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet"], "saisie d'acte");
    const c = must(d.consultations.find((x) => x.id === id));
    c.euthanasiaRecorded = true;
    audit(d, ctx, { module: "Consultations", action: "Acte d'euthanasie saisi", target: c.code, newValue: "Statut vital inchangé (déclaration de décès distincte requise)" });
    return { message: "Acte saisi. Le statut vital n'est pas modifié : utilisez « Déclarer le décès » sur la fiche patient." };
  });

/* ---------------- Photos de l'examen et conseils ---------------- */

/** 5 photos au plus par consultation, réduites sur l'appareil (≈ 100 Ko chacune). */
export const MAX_CONSULT_PHOTOS = 12;
const MAX_PHOTO_CHARS = 600_000; // ≈ 450 Ko une fois décodée

/** Photos jointes pendant la saisie de la consultation : format, poids et nombre contrôlés. */
function checkPhotos(list: ConsultationPhoto[] | undefined) {
  if (!list) return;
  if (list.length > MAX_CONSULT_PHOTOS) fail(`${MAX_CONSULT_PHOTOS} photos au plus par consultation.`);
  for (const p of list) {
    if (!/^data:image\/(jpeg|png|webp);base64,/.test(p.dataUrl)) fail("Photo invalide (JPG ou PNG).");
    if (p.dataUrl.length > MAX_PHOTO_CHARS) fail("Photo trop lourde : reprenez-la depuis Cliva, elle sera réduite automatiquement.");
  }
}

export const addConsultationPhoto: Service<{ consultationId: string; dataUrl: string; caption?: string; section?: ConsultationPhoto["section"] }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    const c = must(d.consultations.find((x) => x.id === input.consultationId), "Consultation introuvable.");
    if (!/^data:image\/(jpeg|png|webp);base64,/.test(input.dataUrl)) fail("Choisissez une photo (JPG, PNG).");
    if (input.dataUrl.length > MAX_PHOTO_CHARS) fail("Photo trop lourde : reprenez-la depuis Cliva, elle sera réduite automatiquement.");
    c.photos ??= [];
    if (c.photos.length >= MAX_CONSULT_PHOTOS) fail(`${MAX_CONSULT_PHOTOS} photos au plus par consultation : retirez-en une avant d'en ajouter.`);
    const ph: ConsultationPhoto = { id: uid("cph"), dataUrl: input.dataUrl, caption: (input.caption ?? "").trim().slice(0, 140), section: input.section ?? "examen", takenAt: ctx.now, byId: ctx.user.id };
    c.photos.push(ph);
    audit(d, ctx, { module: "consultations", action: "update", target: `Photo ajoutée : ${c.code}` });
    return { data: ph.id, message: "Photo ajoutée à la consultation." };
  });

export const removeConsultationPhoto: Service<{ consultationId: string; photoId: string }> = (db, ctx, { consultationId, photoId }) =>
  produce(db, (d) => {
    const c = must(d.consultations.find((x) => x.id === consultationId), "Consultation introuvable.");
    if (c.status === "valide") fail("Consultation validée : ses photos font partie du dossier et ne peuvent plus être retirées.");
    const before = c.photos?.length ?? 0;
    c.photos = (c.photos ?? []).filter((p) => p.id !== photoId);
    if (c.photos.length === before) fail("Photo introuvable.");
    audit(d, ctx, { module: "consultations", action: "delete", target: `Photo retirée : ${c.code}` });
    return { message: "Photo retirée." };
  });

/** Corriger la légende ou la rubrique d'une photo, tant que la consultation n'est pas validée. */
export const updateConsultationPhoto: Service<{ consultationId: string; photoId: string; caption: string; section?: ConsultationPhoto["section"] }> = (db, ctx, input) =>
  produce(db, (d) => {
    const c = must(d.consultations.find((x) => x.id === input.consultationId), "Consultation introuvable.");
    if (c.status === "valide") fail("Consultation validée : ses photos font partie du dossier et ne peuvent plus être modifiées.");
    const ph = must((c.photos ?? []).find((p) => p.id === input.photoId), "Photo introuvable.");
    const caption = input.caption.trim().slice(0, 140);
    audit(d, ctx, { module: "consultations", action: "update", target: `Légende de photo : ${c.code}`, oldValue: ph.caption || "(sans légende)", newValue: caption || "(sans légende)" });
    ph.caption = caption;
    if (input.section) ph.section = input.section;
    return { message: "Photo mise à jour." };
  });

/** Conseils donnés au propriétaire : modifiables même après validation (ce n'est pas le compte rendu clinique). */
export const setConsultationAdvice: Service<{ consultationId: string; advice: AdviceNote[] }> = (db, ctx, { consultationId, advice }) =>
  produce(db, (d) => {
    const c = must(d.consultations.find((x) => x.id === consultationId), "Consultation introuvable.");
    c.advice = cleanAdvice(advice);
    audit(d, ctx, { module: "consultations", action: "update", target: `Conseils : ${c.code} (${c.advice?.length ?? 0})` });
    return { message: c.advice?.length ? `${c.advice.length} conseil(s) rattaché(s) à la consultation.` : "Conseils retirés." };
  });

/**
 * Question sur un dossier : à la personne qui a reçu l'animal ou au vétérinaire responsable.
 * Crée une tâche « suivi de consultation » à son nom (traçable, avec échéance) et la prévient.
 */
export const askAboutConsultation: Service<{ id: string; toUserId: string; question: string; dueDate?: string }, string> = (db, ctx, input) => {
  const c = db.consultations.find((x) => x.id === input.id);
  if (!c) return { ok: false, error: "Consultation introuvable." };
  if (!input.question.trim()) return { ok: false, error: "Écrivez votre question." };
  const to = db.users.find((u) => u.id === input.toUserId && u.active);
  if (!to) return { ok: false, error: "Destinataire introuvable." };
  if (to.id === ctx.user.id) return { ok: false, error: "Choisissez une autre personne que vous." };
  const pat = db.patients.find((p) => p.id === c.patientId);
  const t = createTask(db, ctx, {
    title: `Question sur ${c.code} — ${pat?.name ?? "patient"}`,
    description: `${input.question.trim()}\n\nDe ${ctx.user.name} · consultation ${c.code} du ${c.date.slice(0, 10)} (${c.reason}).`,
    assigneeId: to.id,
    priority: "normale",
    dueDate: input.dueDate || addDays(ctx.now.slice(0, 10), 1),
    category: "suivi_consultation",
    clientId: c.clientId,
    patientId: c.patientId,
  });
  if (!t.ok) return t;
  return produce(t.db, (d) => {
    const task = must(d.tasks.find((x) => x.id === t.data));
    task.assignedById = ctx.user.id;
    notify(d, ctx, { title: `Question de ${ctx.user.name}`, body: `${c.code} — ${pat?.name ?? ""} : ${input.question.trim().slice(0, 140)}`, level: "info", link: `/consultations/${c.id}`, toUserIds: [to.id] });
    audit(d, ctx, { module: "Consultations", action: "Question sur le dossier", target: c.code, newValue: to.name });
    return { message: `Question envoyée à ${to.name} (tâche créée).`, data: t.data };
  });
};
