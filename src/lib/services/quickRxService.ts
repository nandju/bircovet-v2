/**
 * Ordonnance rapide : un client appelle (téléphone, appel vidéo), le vétérinaire prescrit « en attendant ».
 * Même sans fiche : le client et l'animal sont créés au minimum (fiches marquées « à compléter »),
 * une consultation « à distance » est ouverte en brouillon pour noter ensuite ce qui a été vu et dit,
 * et une tâche rappelle au vétérinaire de compléter le tout. L'ordonnance s'imprime ou part en PDF tout de suite.
 */
import {prepareProcedures,type QuickProcedures} from "../fastVisit";
import {paperActsError} from "../paperVisit";
import { addDays } from "../format";
import type { Patient } from "../types";
import { createConsultation } from "./consultationsService";
import { fail, type Service } from "./core";
import { createPrescriptionOrder, type OrderLineInput } from "./prescriptionsService";
import { quickRegister } from "./quickRegisterService";
import { createTask } from "./tasksService";

export interface QuickRxInput {
  procedures?:QuickProcedures;
  paperActs?:import("../types").BillableAct[];
  /** Animal déjà enregistré, sinon client et animal minimaux. */
  patientId?: string;
  clientId?: string;
  client?: { name: string; phone: string; city?: string; acquisition?: string };
  patient?: { name: string; species: string; sex?: Patient["sex"]; ageYears?: number; weightKg?: number };
  /** Ce que rapporte le propriétaire et ce qui a été vu (appel vidéo). */
  reason: string;
  notes?: string;
  channel: "telephone" | "video" | "sur place";
  vetId: string;
  lines: OrderLineInput[];
  note?: string;
}

export const quickPrescription: Service<QuickRxInput, { orderId: string; consultationId: string; patientId: string; clientId: string }> = (db, ctx, input) => {
  let prepared;
  try {
    prepared=prepareProcedures(db,ctx,input.channel,input.procedures,input.paperActs);
    if (!input.reason.trim()) fail("Motif requis : ce que rapporte le propriétaire.");
    if(input.paperActs?.length&&(!["dg","vet"].includes(ctx.user.roleId)||input.channel!=="sur place"||paperActsError(input.paperActs)))fail("Vérifiez le libellé, le prix et la quantité des actes.");
    if (!prepared&&!input.paperActs?.length&&!input.lines.some((l) => l.productId || l.molecule?.trim())) fail("Ajoutez au moins un médicament.");
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  let cur = db;
  let patientId = input.patientId ?? "";
  let clientId = input.clientId ?? "";
  if (patientId) clientId = cur.patients.find((p) => p.id === patientId)?.ownerId ?? clientId;
  else {
    if (!input.patient) return { ok: false, error: "Indiquez l'animal (nom et espèce)." };
    const r = quickRegister(cur, ctx, { clientId: input.clientId, client: input.client, patient: input.patient });
    if (!r.ok) return r;
    cur = r.db;
    patientId = r.data!.patientId;
    clientId = r.data!.clientId;
  }
  const how = input.channel === "video" ? "appel vidéo" : input.channel === "telephone" ? "appel téléphonique" : "sur place";
  const c = createConsultation(cur, ctx, {
    clientId,
    patientId,
    date: ctx.now,
    reason: input.reason.trim(),
    anamnesis: `Ordonnance rapide (${how}). ${input.notes?.trim() ?? ""}`.trim(),
    exam: "",
    hypotheses: "",
    diagnosis: "",
    complementaryExams: "",
    carePlan: "",
    observations: "",
    vetId: input.vetId,
    financialStatus: "non_regle",
    administered:prepared?.administered,vaccines:prepared?.vaccines,
    acts: prepared?.acts??(input.paperActs?.length?input.paperActs:[{ id: `act-${Date.now().toString(36)}`, label: input.channel === "sur place" ? "Consultation" : "Téléconsultation", qty: 1, unitPrice: 0 }]),
    context: input.channel === "sur place" ? "clinique" : "teleconsultation",
    fromQuickRx: true,
    weightKg: input.patient?.weightKg,
  });
  if (!c.ok) return c;
  cur = c.db;
  const consultationId = c.data!;
  const o = !input.lines.length?{ok:true as const,db:cur,data:""}:createPrescriptionOrder(cur, ctx, { patientId, consultationId, vetId: input.vetId, lines: input.lines, note: input.note });
  if (!o.ok) return o;
  cur = o.db;
  const pat = cur.patients.find((p) => p.id === patientId);
  const cli = cur.clients.find((x) => x.id === clientId);
  const todo = [pat?.incomplete && "l'animal", cli?.incomplete && "le client", "la consultation (examen, diagnostic)"].filter(Boolean).join(", ");
  const t = createTask(cur, ctx, {
    title: !input.lines.length?`Compléter les soins — ${pat?.name??"animal"}`:`Compléter après ordonnance rapide — ${pat?.name ?? "animal"}`,
    description: !input.lines.length?`Soins réalisés. Compléter puis valider le dossier · ${todo}.`:`Ordonnance faite par ${how}. À compléter : ${todo}. Puis valider l'ordonnance et la consultation.`,
    assigneeId: input.vetId,
    priority: "haute",
    dueDate: addDays(ctx.now.slice(0, 10), 1),
    category: "suivi_consultation",
    clientId,
    patientId,
  });
  if (t.ok) cur = t.db;
  return { ok: true, db: cur, message: !input.lines.length?"Actes enregistrés.":`Ordonnance prête pour ${pat?.name ?? "l'animal"}. À compléter ensuite : ${todo}.`, data: { orderId: o.data!, consultationId, patientId, clientId } };
};
