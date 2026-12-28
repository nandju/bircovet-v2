/** v120 : dossier de reproduction : prévoir, accoupler, suivre la gestation, noter la mise bas en direct. */
import { uid } from "../format";
import { dropPlans, guideOf, matingAt, matingRank, plannedOf, stageOf } from "../reproCase";
import { guideHash, REPRO_GUIDE, type LimitKey, type ReproKey } from "../reproGuide";
import { matingCountOk, matingTotal } from "../repro";
import type { DemoDB, ReproBirth, ReproCase } from "../types";
import { profileOf, youngKey } from "../young";
import { CLINICAL_VALIDATORS } from "../permissions";
import { saveAgendaEvent } from "./agendaEventService";
import { audit, fail, must, nextCode, produce, requireRole, today, type Service } from "./core";
import { createLitter } from "./litterService";

const ROLES = ["dg", "vet", "assistant", "accueil"] as const;
const CARE = ["dg", "vet", "assistant"] as const;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const find = (d: DemoDB, id: string) => { const c = must((d.reproCases ?? []).find((x) => x.id === id), "Dossier de reproduction introuvable."); return c; };
const open = (d: DemoDB, id: string) => { const c = find(d, id); if (c.closed) fail("Ce dossier est clos."); return c; };
const female = (d: DemoDB, c: ReproCase) => must(d.patients.find((p) => p.id === c.femaleId), "Femelle introuvable.");
const pastTime = (at: string, now: string) => { if (!TIME.test(at)) fail("Heure invalide."); if (at.slice(0, 16) > now.slice(0, 16)) fail("L'heure est dans le futur."); };

export interface ReproInput { femaleId: string; maleId?: string; maleName?: string; plannedOn?: string; agreement?: ReproCase["agreement"]; note?: string }
function checkInput(d: DemoDB, i: ReproInput) {
  const f = must(d.patients.find((p) => p.id === i.femaleId), "Choisissez la femelle.");
  if (f.sex !== "femelle") fail("Choisissez une femelle non stérilisée.");
  if (f.vitalStatus !== "vivant") fail("Cette femelle est décédée.");
  if (!guideOf(f)) fail("Cette espèce n'a pas encore de dossier de reproduction.");
  if (i.maleId) {
    const m = must(d.patients.find((p) => p.id === i.maleId), "Mâle introuvable.");
    if (m.sex !== "male") fail("Choisissez un mâle non castré.");
    if (youngKey(m.species) !== youngKey(f.species)) fail("Le mâle et la femelle ne sont pas de la même espèce.");
  }
  if (i.plannedOn && !DAY.test(i.plannedOn)) fail("Date prévue invalide.");
  if (i.agreement?.amount != null && !(i.agreement.amount >= 0)) fail("Montant de l'accord invalide.");
  return f;
}
const fields = (i: ReproInput) => ({ maleId: i.maleId || undefined, maleName: i.maleId ? undefined : i.maleName?.trim() || undefined, plannedOn: i.plannedOn || undefined, agreement: i.agreement && i.agreement.kind !== "aucun" ? { kind: i.agreement.kind, amount: i.agreement.amount, note: i.agreement.note?.trim() || undefined } : undefined, note: i.note?.trim() || undefined });

export const createRepro: Service<ReproInput & { heatId?: string }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "reproduction");
    const f = checkInput(d, input);
    const busy = (d.reproCases ?? []).find((c) => c.femaleId === f.id && !["termine", "annule", "suites", "vide"].includes(stageOf(d, c)));
    if (busy) fail(`${f.name} a déjà un dossier en cours (${busy.code}).`);
    if (input.heatId && !f.heats?.some((h) => h.id === input.heatId)) fail("Chaleurs introuvables.");
    const c: ReproCase = { id: uid("rep"), code: nextCode(d, "repro", "REPRO"), femaleId: f.id, ...fields(input), heatId: input.heatId, createdAt: ctx.now, createdById: ctx.user.id };
    (d.reproCases = d.reproCases ?? []).unshift(c);
    audit(d, ctx, { module: "Patients", action: "Dossier de reproduction ouvert", target: `${c.code} (${f.name})` });
    return { message: `Dossier ${c.code} ouvert pour ${f.name}.`, data: c.id };
  });

export const updateRepro: Service<Omit<ReproInput, "femaleId"> & { id: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "reproduction");
    const c = open(d, input.id);
    checkInput(d, { ...input, femaleId: c.femaleId });
    Object.assign(c, fields({ ...input, femaleId: c.femaleId }));
    return { message: "Dossier mis à jour." };
  });

export const setReproCheck: Service<{ id: string; key: string; on: boolean }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "reproduction");
    const c = open(d, input.id);
    c.checks = { ...(c.checks ?? {}), [input.key]: input.on };
  });

export const addProgesterone: Service<{ id: string; date: string; value: number }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...CARE], "dosage");
    const c = open(d, input.id);
    if (!DAY.test(input.date) || input.date > today(ctx)) fail("Date du dosage invalide.");
    if (!(input.value >= 0 && input.value <= 100)) fail("Valeur invalide : saisissez des ng/mL (1 ng/mL = 3,18 nmol/L).");
    (c.prog = c.prog ?? []).push({ id: uid("prg"), date: input.date, value: input.value });
    c.prog.sort((a, b) => a.date.localeCompare(b.date));
    return { message: "Dosage noté." };
  });
export const removeProgesterone: Service<{ id: string; progId: string }> = (db, ctx, input) =>
  produce(db, (d) => { requireRole(ctx, [...CARE], "dosage"); const c = open(d, input.id); c.prog = (c.prog ?? []).filter((x) => x.id !== input.progId); });
export const setDayZero: Service<{ id: string; date?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet"], "jour zéro");
    const c = open(d, input.id);
    if (input.date && (!DAY.test(input.date) || input.date > today(ctx))) fail("Date invalide.");
    c.dayZero = input.date || undefined;
    return { message: input.date ? "Jour zéro retenu : le calendrier est recalculé." : "Jour zéro retiré." };
  });

/** Saillie ou IA : notée dans les chaleurs de la femelle (épisode créé si besoin), visible sur le dossier du mâle. */
export const addReproMating: Service<{ id: string; date: string; time?: string; count?: number; kind: "saillie" | "ia"; plannedId?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "saillie");
    const c = open(d, input.id), f = female(d, c);
    if (c.labour) fail("La mise bas a commencé.");
    if (!DAY.test(input.date) || input.date > today(ctx)) fail("Date invalide.");
    if (input.time) { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time)) fail("Heure invalide."); pastTime(`${input.date}T${input.time}`, ctx.now); }
    if (!matingCountOk(input.count)) fail("Nombre de saillies : de 1 à 50.");
    let h = f.heats?.find((x) => x.id === c.heatId);
    if (h && input.date < h.date) fail("La saillie précède le début des chaleurs.");
    if (!h) {
      h = { id: uid("heat"), date: input.date, signs: [], method: "observation", matings: [], note: `Créé par le dossier ${c.code}`, authorId: ctx.user.id, createdAt: ctx.now };
      (f.heats = f.heats ?? []).unshift(h);
      c.heatId = h.id;
    }
    if (h.matings.some((x) => x.date === input.date && (x.time ?? "") === (input.time ?? ""))) fail(input.time ? "Cet accouplement est déjà noté." : "Un accouplement est déjà noté ce jour-là : augmentez son nombre, ou ajoutez l'heure.");
    const male = d.patients.find((p) => p.id === c.maleId);
    h.matings.push({ id: uid("mat"), date: input.date, time: input.time || undefined, count: input.count && input.count > 1 ? input.count : undefined, kind: input.kind, male: male?.name ?? c.maleName, maleId: c.maleId });
    h.matings.sort((a, b) => matingAt(a).localeCompare(matingAt(b)));
    audit(d, ctx, { module: "Patients", action: input.kind === "ia" ? "Insémination notée" : "Saillie notée", target: `${c.code} (${f.name})`, newValue: input.date });
    const n = matingTotal(h.matings);
    if (input.plannedId) dropPlans(d, c, input.plannedId);
    return { message: n > 1 ? `${n} accouplements notés : le calendrier part du dernier.` : "Noté. Le calendrier de gestation est prêt." };
  });

/** Prévoit l'accouplement suivant, à quelques heures ou quelques jours, avec un rappel à l'équipe. */
export const planMating: Service<{ id: string; at: string; kind: "saillie" | "ia" }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "accouplement");
    const c = open(d, input.id), f = female(d, c);
    if (!["prevu", "saillie"].includes(stageOf(d, c))) fail("La gestation est déjà contrôlée.");
    if (!TIME.test(input.at)) fail("Choisissez la date et l'heure.");
    const at = input.at.slice(0, 16);
    if (at <= ctx.now.slice(0, 16)) fail("Cette heure est passée : notez l'accouplement s'il a eu lieu.");
    if (Date.parse(at) - Date.parse(ctx.now) > 60 * 86400000) fail("Prévoyez au plus 60 jours à l'avance.");
    if ((c.planned ?? []).some((p) => p.at === at)) fail("Un accouplement est déjà prévu à cette heure.");
    if ((c.planned ?? []).length >= 10) fail("10 accouplements prévus au plus.");
    const p = { id: uid("pla"), at, kind: input.kind };
    (c.planned = c.planned ?? []).push(p);
    const rank = matingRank(d, c, plannedOf(d, c).findIndex((x) => x.id === p.id));
    const end = new Date(Date.parse(`${at}:00Z`) + 1800000).toISOString().slice(0, 16);
    const r = saveAgendaEvent(d, ctx, { kind: "rappel", title: `${f.name} : ${rank}`, start: at, end, participantIds: [], visibility: "equipe", othersSee: "occupe", blocksAppointments: false, patientId: f.id, clientId: f.ownerId });
    if (r.ok) { Object.assign(d, r.db); find(d, input.id).planned!.find((x) => x.id === p.id)!.eventId = r.data; }
    return { message: "Prévu, avec un rappel à l'agenda." };
  });
export const cancelPlannedMating: Service<{ id: string; plannedId: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "accouplement");
    dropPlans(d, open(d, input.id), input.plannedId);
    return { message: "Accouplement prévu retiré." };
  });
export const removeReproMating: Service<{ id: string; matingId: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...CARE], "saillie");
    const c = open(d, input.id), h = must(female(d, c).heats?.find((x) => x.id === c.heatId));
    if (c.labour || h.pregnancy) fail("Un contrôle de gestation ou une mise bas s'appuie sur cette date.");
    h.matings = h.matings.filter((m) => m.id !== input.matingId);
    return { message: "Saillie retirée." };
  });

export const toggleReproStep: Service<{ id: string; key: string; done: boolean }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "reproduction");
    const c = open(d, input.id);
    const g = guideOf(female(d, c));
    if (!g?.steps.some((s) => s.key === input.key)) fail("Étape inconnue.");
    c.steps = { ...(c.steps ?? {}) };
    if (input.done) c.steps[input.key] = today(ctx); else delete c.steps[input.key];
  });
export const setExpected: Service<{ id: string; count?: number }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...CARE], "comptage");
    const c = open(d, input.id);
    if (input.count != null && !(Number.isInteger(input.count) && input.count >= 1 && input.count <= 30)) fail("Nombre de petits invalide.");
    c.expected = input.count;
    return { message: "Nombre attendu enregistré." };
  });

/** Ajoute à l'agenda de l'équipe les étapes à venir qui n'y sont pas encore. */
export const reproToAgenda: Service<{ id: string; steps: { date: string; label: string }[] }> = (db, ctx, input) =>
  produce(db, (d) => {
    const c = open(d, input.id), f = female(d, c);
    let n = 0;
    for (const s of input.steps) {
      const title = `${f.name} : ${s.label}`;
      if (s.date < today(ctx) || (d.agendaEvents ?? []).some((e) => e.title === title && e.start.slice(0, 10) === s.date)) continue;
      const r = saveAgendaEvent(d, ctx, { kind: "rappel", title, start: `${s.date}T08:00`, end: `${s.date}T08:30`, participantIds: [], visibility: "equipe", othersSee: "occupe", blocksAppointments: false, patientId: f.id, clientId: f.ownerId });
      if (!r.ok) fail(r.error);
      Object.assign(d, r.db);
      n++;
    }
    return { message: n ? `${n} rappel(s) ajouté(s) à l'agenda.` : "Tout est déjà dans l'agenda." };
  });

export const startLabour: Service<{ id: string; at: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "mise bas");
    const c = open(d, input.id), f = female(d, c);
    if (c.labour) fail("La mise bas est déjà commencée.");
    if (!["saillie", "gestation"].includes(stageOf(d, c))) fail("Notez d'abord la saillie.");
    pastTime(input.at, ctx.now);
    c.labour = { startedAt: input.at.slice(0, 16), births: [] };
    audit(d, ctx, { module: "Patients", action: "Mise bas commencée", target: `${c.code} (${f.name})`, newValue: input.at });
    return { message: "Mise bas en cours : notez chaque petit." };
  });
export const cancelLabour: Service<{ id: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "mise bas");
    const c = open(d, input.id);
    if (c.labour?.births.length || c.labour?.endedAt) fail("Des petits sont déjà notés.");
    c.labour = undefined;
    return { message: "Retour à la gestation : c'était une fausse alerte." };
  });
export const markLabour: Service<{ id: string; what: "startedAt" | "strongAt" | "placentaAt"; at?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "mise bas");
    const l = must(open(d, input.id).labour, "La mise bas n'a pas commencé."), at = input.at?.slice(0, 16), first = l.births[0]?.at;
    if (at) pastTime(at, ctx.now);
    if (input.what === "startedAt") {
      if (!at) fail("Heure invalide.");
      if ((l.strongAt && at > l.strongAt) || (first && at > first)) fail("Le début doit précéder les efforts et les naissances.");
      l.startedAt = at;
      return;
    }
    if (at && at < l.startedAt) fail("Cette heure précède le début de la mise bas.");
    if (at && input.what === "strongAt" && first && at > first) fail("Les efforts précèdent la première naissance.");
    if (at && input.what === "placentaAt" && first && at < first) fail("Le placenta sort après la naissance.");
    l[input.what] = at;
  });
export const addBirth: Service<{ id: string; at: string; sex: ReproBirth["sex"]; state: ReproBirth["state"]; mark?: string; weightG?: number }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "mise bas");
    const c = open(d, input.id), l = must(c.labour, "La mise bas n'a pas commencé.");
    if (l.endedAt) fail("La mise bas est terminée.");
    pastTime(input.at, ctx.now);
    if (input.at.slice(0, 16) < l.startedAt) fail("Cette heure précède le début de la mise bas.");
    if (input.weightG != null && !(input.weightG > 0 && input.weightG < profileOf(female(d, c)).maxWeightG)) fail("Poids de naissance invalide.");
    const mark = input.mark?.trim() ?? "";
    if (input.state !== "mort" && mark && l.births.some((b) => b.state !== "mort" && b.mark?.toLowerCase() === mark.toLowerCase())) fail("Cette marque est déjà prise par un autre petit.");
    if (input.state !== "mort" && l.births.filter((b) => b.state !== "mort").length >= 20) fail("20 petits vivants au plus.");
    l.births.push({ id: uid("brt"), at: input.at.slice(0, 16), sex: input.sex, state: input.state, mark: mark || undefined, weightG: input.weightG });
    l.births.sort((a, b) => a.at.localeCompare(b.at));
    return { message: "Petit noté." };
  });
export const removeBirth: Service<{ id: string; birthId: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "mise bas");
    const l = must(open(d, input.id).labour);
    if (l.endedAt) fail("La mise bas est terminée.");
    l.births = l.births.filter((b) => b.id !== input.birthId);
  });

/** Fin de la mise bas : crée la portée et un dossier par petit vivant. */
export const endLabour: Service<{ id: string; at: string }, string | undefined> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "mise bas");
    let c = open(d, input.id);
    const l = must(c.labour, "La mise bas n'a pas commencé.");
    if (l.endedAt) fail("La mise bas est déjà terminée.");
    if (!l.births.length) fail("Notez au moins un petit, vivant ou mort-né.");
    pastTime(input.at, ctx.now);
    const last = l.births[l.births.length - 1]!.at;
    if (input.at.slice(0, 16) < last) fail("La fin précède la dernière naissance.");
    l.endedAt = input.at.slice(0, 16);
    const alive = l.births.filter((b) => b.state !== "mort"), dead = l.births.length - alive.length;
    if (!alive.length) return { message: "Mise bas terminée. Aucun petit vivant : aucune portée créée.", data: undefined };
    const maleId = c.maleId, father = d.patients.find((p) => p.id === maleId)?.name ?? c.maleName;
    const marks = alive.map((b, i) => b.mark || `petit ${i + 1}`);
    const r = createLitter(d, ctx, { motherId: c.femaleId, birthDate: l.births[0]!.at.slice(0, 10), stillborn: dead, father, note: `Dossier ${c.code}`, puppies: alive.map((b, i) => ({ sex: b.sex, mark: marks[i]!, weightG: b.weightG })) });
    if (!r.ok) fail(r.error);
    Object.assign(d, r.db);
    c = find(d, input.id);
    c.litterId = r.data;
    const litter = must(d.litters?.find((x) => x.id === r.data));
    litter.fatherId = maleId;
    alive.forEach((b, i) => {
      const p = d.patients.find((x) => x.litterId === litter.id && x.mark === marks[i]);
      if (!p) return;
      p.fatherId = maleId;
      if (p.vitals[0]) p.vitals[0].date = `${b.at}:00`;
      if (b.state === "faible") p.alerts.push("Faible à la naissance");
    });
    return { message: `Mise bas terminée. ${r.message ?? ""}`, data: r.data };
  });

export const closeRepro: Service<{ id: string; result: "termine" | "annule"; reason?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "reproduction");
    const c = open(d, input.id), s = stageOf(d, c);
    if (s === "mise_bas") fail("Terminez d'abord la mise bas.");
    if (input.result === "termine" && !["suites", "vide"].includes(s)) fail("La gestation n'est pas finie : annulez le dossier si elle s'est arrêtée.");
    if (input.result === "annule" && !input.reason?.trim()) fail("Indiquez pourquoi le dossier est annulé.");
    dropPlans(d, c);
    c.closed = { at: ctx.now, byId: ctx.user.id, result: input.result, reason: input.reason?.trim() || undefined };
    audit(d, ctx, { module: "Patients", action: input.result === "annule" ? "Dossier de reproduction annulé" : "Dossier de reproduction clos", target: c.code, newValue: input.reason?.trim() || undefined });
    return { message: "Dossier clos." };
  });
export const reopenRepro: Service<{ id: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet"], "reproduction");
    const c = find(d, input.id);
    const other = (d.reproCases ?? []).find((x) => x.id !== c.id && x.femaleId === c.femaleId && !["termine", "annule", "suites", "vide"].includes(stageOf(d, x)));
    if (other) fail(`Un autre dossier est en cours (${other.code}).`);
    c.closed = undefined;
    audit(d, ctx, { module: "Patients", action: "Dossier de reproduction rouvert", target: c.code });
    return { message: "Dossier rouvert." };
  });

export const validateReproGuide: Service<{ key: ReproKey; hash: string; hours: Partial<Record<LimitKey, number>> }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, CLINICAL_VALIDATORS, "validation des repères par un vétérinaire habilité");
    if (input.hash !== guideHash(input.key)) fail("Le contenu a changé : relisez-le avant de valider.");
    const hours: Partial<Record<LimitKey, number>> = {};
    for (const l of REPRO_GUIDE[input.key].limits) {
      const h = input.hours[l.key] ?? l.hours;
      if (!(h > 0 && h <= 72)) fail("Délai invalide.");
      if (h !== l.hours) hours[l.key] = h;
    }
    d.reproValidation = { ...(d.reproValidation ?? {}), [input.key]: { hash: input.hash, byId: ctx.user.id, at: ctx.now, hours } };
    audit(d, ctx, { module: "Paramètres", action: "Repères de reproduction validés", target: input.key });
    return { message: "Repères validés pour la clinique." };
  });
export const withdrawReproGuide: Service<{ key: ReproKey }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, CLINICAL_VALIDATORS, "validation des repères par un vétérinaire habilité");
    d.reproValidation = { ...(d.reproValidation ?? {}) };
    delete d.reproValidation[input.key];
    audit(d, ctx, { module: "Paramètres", action: "Validation des repères retirée", target: input.key });
    return { message: "Validation retirée." };
  });
