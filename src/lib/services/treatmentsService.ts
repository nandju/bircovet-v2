import { uid } from "../format";
import { courseEnd } from "../treatments";
import type { DoseLog, EvolutionNote, TreatmentCourse } from "../types";
import { audit, fail, must, nextCode, notify, produce, type Service } from "./core";

export type TreatmentInput = Pick<TreatmentCourse, "patientId" | "setting" | "hospitalizationId" | "consultationId" | "label" | "productId" | "dose" | "route" | "slots" | "startDate" | "days" | "vetId" | "responsibleId" | "instructions">;

export const createTreatment: Service<TreatmentInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    if (!input.label.trim()) fail("Médicament ou soin requis.");
    if (!input.slots.length) fail("Au moins un horaire de prise.");
    if (!(input.days >= 1 && input.days <= 120)) fail("Durée entre 1 et 120 jours.");
    const p = must(d.patients.find((x) => x.id === input.patientId), "Patient introuvable.");
    if (input.setting === "hospitalisation") {
      const h = must(d.hospitalizations.find((x) => x.id === input.hospitalizationId), "Choisissez le séjour d'hospitalisation.");
      if (h.patientId !== p.id) fail("Le séjour ne correspond pas au patient.");
    }
    const id = uid("trt");
    const code = nextCode(d, "trt", "TRT");
    d.treatments = d.treatments ?? [];
    d.treatments.unshift({ ...input, slots: [...input.slots].sort(), id, code, clientId: p.ownerId, status: "actif", doses: [], evolution: [], createdAt: ctx.now });
    audit(d, ctx, { module: "Traitements", action: "Mise en place", target: `${code} — ${input.label}` });
    return { message: `Traitement ${code} mis en place.`, data: id };
  });

/** Une molécule d'un plan de traitement. */
export type PlanDrug = Pick<TreatmentCourse, "label" | "productId" | "dose" | "route" | "slots"> & { days?: number };

/**
 * Plan de traitement : plusieurs molécules pour le même animal, mises en place en une fois.
 * Chaque molécule garde ses horaires et sa durée ; elles se cochent ensemble, créneau par créneau.
 */
export const createTreatmentPlan: Service<Omit<TreatmentInput, "label" | "productId" | "dose" | "route" | "slots"> & { drugs: PlanDrug[] }, string[]> = (db, ctx, input) =>
  produce(db, (d) => {
    const drugs = input.drugs.filter((x) => x.label.trim() || x.productId);
    if (!drugs.length) fail("Ajoutez au moins une molécule.");
    const p = must(d.patients.find((x) => x.id === input.patientId), "Patient introuvable.");
    if (input.setting === "hospitalisation") {
      const h = must(d.hospitalizations.find((x) => x.id === input.hospitalizationId), "Choisissez le séjour d'hospitalisation.");
      if (h.patientId !== p.id) fail("Le séjour ne correspond pas au patient.");
    }
    const planId = uid("plan");
    const ids: string[] = [];
    d.treatments = d.treatments ?? [];
    for (const [i, x] of drugs.entries()) {
      const label = x.label.trim() || d.products.find((y) => y.id === x.productId)?.name || "";
      if (!label) fail(`Molécule ${i + 1} : nom requis.`);
      if (!x.dose.trim()) fail(`${label} : dose par prise requise.`);
      if (!x.slots.length) fail(`${label} : au moins un horaire de prise.`);
      const days = x.days ?? input.days;
      if (!(days >= 1 && days <= 120)) fail(`${label} : durée entre 1 et 120 jours.`);
      const id = uid("trt");
      const code = nextCode(d, "trt", "TRT");
      d.treatments.unshift({ ...input, label, productId: x.productId, dose: x.dose.trim(), route: x.route, slots: [...x.slots].sort(), days, id, code, clientId: p.ownerId, status: "actif", doses: [], evolution: [], createdAt: ctx.now, planId });
      ids.push(id);
    }
    audit(d, ctx, { module: "Traitements", action: "Plan de traitement", target: `${p.name} — ${drugs.length} molécule(s)` });
    return { message: `Plan de traitement mis en place : ${ids.length} molécule(s) pour ${p.name}.`, data: ids };
  });

/** Coche (ou déclare manqué) un même créneau pour plusieurs molécules d'un coup. */
export const logSlotForAll: Service<{ courseIds: string[]; day: string; slot: string; status: DoseLog["status"]; by: DoseLog["by"]; channel?: DoseLog["channel"]; note?: string; onlyMissing?: boolean }, number> = (db, ctx, input) =>
  produce(db, (d) => {
    let n = 0;
    for (const id of input.courseIds) {
      const c = getCourse(d, id);
      if (c.status !== "actif" || !c.slots.includes(input.slot) || input.day < c.startDate || input.day > courseEnd(c)) continue;
      if (input.onlyMissing && c.doses.some((g) => g.day === input.day && g.slot === input.slot)) continue;
      putDose(c, ctx.user.id, ctx.now, input);
      n++;
    }
    if (!n) fail("Aucune prise à enregistrer pour ce créneau.");
    if (input.by === "proprietaire" && input.channel && input.channel !== "sur_place") {
      const c = getCourse(d, input.courseIds[0]!);
      d.interactions.unshift({ id: uid("int"), clientId: c.clientId, date: ctx.now, channel: input.channel === "visite" ? "visite" : input.channel, summary: `Suivi traitement : prises de ${input.slot} le ${input.day} ${input.status === "donne" ? "confirmées" : "non faites"} (${n} molécule(s))${input.note ? ` — ${input.note}` : ""}`, userId: ctx.user.id, simulated: false });
    }
    return { message: input.status === "donne" ? `${n} prise(s) enregistrée(s) pour ${input.slot}.` : `${n} prise(s) manquée(s) enregistrée(s).`, data: n };
  });

const getCourse = (d: Parameters<Service<unknown>>[0], id: string) => must((d.treatments ?? []).find((x) => x.id === id), "Traitement introuvable.");

export interface DoseInput {
  courseId: string;
  day: string;
  slot: string;
  status: DoseLog["status"];
  by: DoseLog["by"];
  channel?: DoseLog["channel"];
  note?: string;
}

function putDose(c: TreatmentCourse, userId: string, now: string, x: Omit<DoseInput, "courseId">) {
  if (x.day < c.startDate || x.day > courseEnd(c)) fail("Date hors de la période du traitement.");
  if (!c.slots.includes(x.slot)) fail("Horaire inconnu pour ce traitement.");
  if ((x.status === "manque" || x.status === "refuse") && !x.note?.trim()) fail("Précisez la raison de la prise manquée.");
  const log: DoseLog = { id: uid("dose"), day: x.day, slot: x.slot, status: x.status, by: x.by, userId, at: now, channel: x.channel, note: x.note?.trim() || undefined };
  const i = c.doses.findIndex((g) => g.day === x.day && g.slot === x.slot);
  if (i >= 0) c.doses[i] = log;
  else c.doses.push(log);
}

/** Une prise : faite par l'équipe en clinique, ou confirmée par le propriétaire. */
export const logDose: Service<DoseInput> = (db, ctx, input) =>
  produce(db, (d) => {
    const c = getCourse(d, input.courseId);
    if (c.status !== "actif") fail("Traitement terminé ou arrêté.");
    putDose(c, ctx.user.id, ctx.now, input);
    if (input.by === "proprietaire" && input.channel && input.channel !== "sur_place") {
      d.interactions.unshift({ id: uid("int"), clientId: c.clientId, date: ctx.now, channel: input.channel === "visite" ? "visite" : input.channel, summary: `Suivi traitement ${c.code} (${c.label}) : prise du ${input.day} ${input.slot} ${input.status === "donne" ? "confirmée" : "non faite"}${input.note ? ` — ${input.note}` : ""}`, userId: ctx.user.id, simulated: false });
    }
    return { message: input.status === "donne" ? "Prise enregistrée." : "Prise manquée enregistrée." };
  });

/** Le propriétaire confirme (ou non) toutes les prises d'une journée en un seul contact. */
export const logDay: Service<Omit<DoseInput, "slot"> & { slots?: string[] }> = (db, ctx, input) =>
  produce(db, (d) => {
    const c = getCourse(d, input.courseId);
    if (c.status !== "actif") fail("Traitement terminé ou arrêté.");
    for (const slot of input.slots ?? c.slots) putDose(c, ctx.user.id, ctx.now, { ...input, slot });
    if (input.by === "proprietaire" && input.channel && input.channel !== "sur_place") {
      d.interactions.unshift({ id: uid("int"), clientId: c.clientId, date: ctx.now, channel: input.channel === "visite" ? "visite" : input.channel, summary: `Suivi traitement ${c.code} (${c.label}) : journée du ${input.day} ${input.status === "donne" ? "confirmée" : "non suivie"}${input.note ? ` — ${input.note}` : ""}`, userId: ctx.user.id, simulated: false });
    }
    return { message: "Journée enregistrée." };
  });

export const addEvolution: Service<{ courseId: string; trend: EvolutionNote["trend"]; text: string; source: EvolutionNote["source"] }> = (db, ctx, input) =>
  produce(db, (d) => {
    const c = getCourse(d, input.courseId);
    if (!input.text.trim()) fail("Décrivez l'évolution.");
    c.evolution.push({ id: uid("evo"), date: ctx.now, trend: input.trend, text: input.text.trim(), source: input.source, userId: ctx.user.id });
    if (input.trend === "aggravation") notify(d, ctx, { title: `Aggravation — ${c.label}`, body: `Évolution défavorable signalée sur le traitement ${c.code}.`, level: "alerte", link: "/traitements" });
    if (input.trend === "gueri") c.status = "termine";
    return { message: "Évolution enregistrée." };
  });

export const stopTreatment: Service<{ courseId: string; status: "termine" | "arrete"; reason: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const c = getCourse(d, input.courseId);
    if (input.status === "arrete" && !input.reason.trim()) fail("Motif d'arrêt requis.");
    c.status = input.status;
    c.stopReason = input.reason.trim() || undefined;
    audit(d, ctx, { module: "Traitements", action: input.status === "arrete" ? "Arrêt" : "Fin", target: c.code });
    return { message: input.status === "arrete" ? "Traitement arrêté." : "Traitement terminé." };
  });

/** Démarrer des traitements prévus à la consultation (le propriétaire a les produits, ou les avait déjà). */
export const startPlannedTreatments: Service<{ ids: string[]; startDate: string }> = (db, ctx, { ids, startDate }) =>
  produce(db, (d) => {
    if (!ids.length) fail("Aucun traitement choisi.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) fail("Date de début requise.");
    let n = 0;
    for (const id of ids) {
      const c = must((d.treatments ?? []).find((x) => x.id === id), "Traitement introuvable.");
      if (c.status !== "prevu") continue;
      c.status = "actif";
      c.startDate = startDate;
      n++;
    }
    audit(d, ctx, { module: "Traitements", action: "Mise en place du traitement prévu", target: `${n} médicament(s)` });
    return { message: n ? `${n} traitement(s) démarré(s) le ${startDate.split("-").reverse().join("/")}.` : "Déjà démarrés." };
  });

/** Ne pas mettre en place (le propriétaire ne prend pas, traitement changé…). */
export const dropPlannedTreatments: Service<{ ids: string[]; reason: string }> = (db, ctx, { ids, reason }) =>
  produce(db, (d) => {
    if (!reason.trim()) fail("Indiquez pourquoi.");
    for (const id of ids) {
      const c = must((d.treatments ?? []).find((x) => x.id === id), "Traitement introuvable.");
      if (c.status !== "prevu") continue;
      c.status = "arrete";
      c.stopReason = `Non mis en place : ${reason.trim()}`;
    }
    audit(d, ctx, { module: "Traitements", action: "Traitement prévu non mis en place", target: reason.trim() });
    return { message: "Retiré du suivi." };
  });
