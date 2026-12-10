/**
 * Relation client : anniversaires des animaux, médicaments prescrits non pris, registre des comptes rendus.
 * Les messages partent depuis le téléphone de la clinique (lien WhatsApp) : Cliva ne fait que préparer et tracer.
 */
import { birthdaySettings, upcomingBirthdays } from "../birthdays";
import { addDays, uid } from "../format";
import type { BirthdayAction, BirthdaySettings, DemoDB, WrittenReport } from "../types";
import { audit, fail, must, nextCode, produce, type Service } from "./core";

/* ---------------- Anniversaires ---------------- */

export const saveBirthdaySettings: Service<BirthdaySettings> = (db, ctx, input) =>
  produce(db, (d) => {
    if (!(input.daysBefore >= 0 && input.daysBefore <= 60)) fail("Délai : entre 0 et 60 jours.");
    if (!(input.discountPct >= 0 && input.discountPct <= 50)) fail("Remise : entre 0 et 50 %.");
    if (input.discountPct > d.settings.discountDelegationPct && ctx.user.roleId !== "dg") fail(`Remise au-delà de la délégation (${d.settings.discountDelegationPct} %) : réservée au DG.`);
    if (!input.message.trim()) fail("Message requis.");
    d.settings.birthday = { ...input, offer: input.offer.trim(), message: input.message.trim(), validDays: Math.max(1, Math.round(input.validDays || 30)) };
    audit(d, ctx, { module: "Relation client", action: "Réglage des anniversaires", target: `${input.daysBefore} j avant · ${input.discountPct} %` });
    return { message: "Réglages des anniversaires enregistrés." };
  });

export const setBirthdayConsent: Service<{ patientId: string; birthdayWish?: boolean; socialConsent?: boolean }> = (db, ctx, input) =>
  produce(db, (d) => {
    const p = must(d.patients.find((x) => x.id === input.patientId), "Animal introuvable.");
    if (input.birthdayWish !== undefined) p.birthdayWish = input.birthdayWish;
    if (input.socialConsent !== undefined) p.socialConsent = input.socialConsent;
    audit(d, ctx, { module: "Patients", action: "Accords du propriétaire", target: p.name, newValue: `anniversaire ${p.birthdayWish ? "oui" : "non"} · photo réseaux ${p.socialConsent ? "oui" : "non"}` });
    return { message: "Accords enregistrés." };
  });

/** Trace une action d'anniversaire. L'offre est valable quelques jours après la date ; la publication crée une tâche pour la communication. */
export const logBirthdayAction: Service<{ patientId: string; kind: BirthdayAction["kind"]; note?: string; assigneeId?: string; withOffer?: boolean }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    const p = must(d.patients.find((x) => x.id === input.patientId), "Animal introuvable.");
    const b = upcomingBirthdays(d, ctx.now.slice(0, 10), 60, { all: true }).find((x) => x.patient.id === p.id);
    if (!b) fail("Aucun anniversaire proche pour cet animal (date de naissance à vérifier).");
    if (input.kind === "publication" && !p.socialConsent) fail("Le propriétaire n'a pas donné son accord pour publier la photo : cochez l'accord sur la fiche de l'animal après lui avoir demandé.");
    const list = (d.birthdayActions ??= []);
    const s = birthdaySettings(d);
    const offerUntil = addDays(b!.date, s.validDays);
    const already = (k: BirthdayAction["kind"]) => list.some((a) => a.patientId === p.id && a.year === b!.year && a.kind === k);
    if (input.withOffer && input.kind === "voeux" && !already("offre")) list.unshift({ id: uid("bda"), patientId: p.id, year: b!.year, kind: "offre", at: ctx.now, byId: ctx.user.id, until: offerUntil });
    if (already(input.kind)) return { message: "Déjà noté pour cette année.", data: "" };
    const until = input.kind === "offre" ? offerUntil : undefined;
    const id = uid("bda");
    list.unshift({ id, patientId: p.id, year: b!.year, kind: input.kind, at: ctx.now, byId: ctx.user.id, note: input.note?.trim() || undefined, until });
    if (input.kind === "publication") {
      d.tasks.unshift({
        id: uid("tsk"),
        title: `Publier l'anniversaire de ${p.name} sur les réseaux`,
        description: `${p.name} fête ses ${b!.age} an${b!.age > 1 ? "s" : ""} le ${b!.date.split("-").reverse().join("/")}. Photo de la fiche (accord du propriétaire noté). Identifier le propriétaire seulement s'il le souhaite.`,
        assigneeId: input.assigneeId || ctx.user.id,
        priority: "normale",
        dueDate: b!.date < ctx.now.slice(0, 10) ? ctx.now.slice(0, 10) : b!.date,
        status: "a_faire",
        category: "suivi_client",
        clientId: p.ownerId,
        patientId: p.id,
        result: "",
        history: [{ date: ctx.now, userId: ctx.user.id, action: "Tâche créée (anniversaire)" }],
        assignedById: ctx.user.id,
      });
    }
    if (input.kind === "voeux" || input.kind === "appel") d.interactions.unshift({ id: uid("int"), clientId: p.ownerId, date: ctx.now, channel: input.kind === "appel" ? "appel" : "whatsapp", summary: `Anniversaire de ${p.name} (${b!.age} an${b!.age > 1 ? "s" : ""}) : ${input.kind === "appel" ? "appel" : "vœux envoyés"}${input.note ? ` — ${input.note}` : ""}`, userId: ctx.user.id, simulated: false });
    audit(d, ctx, { module: "Relation client", action: `Anniversaire : ${input.kind}`, target: p.name });
    const msg = { voeux: input.withOffer ? `Vœux et offre notés (valable jusqu'au ${offerUntil.split("-").reverse().join("/")}).` : "Vœux notés.", offre: `Offre notée, valable jusqu'au ${until?.split("-").reverse().join("/")}.`, publication: "Tâche de publication créée.", appel: "Appel noté." }[input.kind];
    return { message: msg, data: id };
  });

/* ---------------- Médicaments non pris ---------------- */

export interface UntakenLine {
  id: string;
  orderId?: string;
  orderCode: string;
  productName: string;
  remaining: number;
  date: string;
  skippedAt: string;
  patientId: string;
  clientId: string;
  consultationId?: string;
  lastFollowUp?: { at: string; outcome: string; note?: string };
}

/** Lignes d'ordonnance non prises au comptoir (et pas servies depuis), encore à suivre. */
export function untakenMeds(db: DemoDB, filter: { patientId?: string; clientId?: string } = {}): UntakenLine[] {
  return db.prescriptions
    .filter((r) => r.counterSkippedAt && !r.skipClosedAt && r.status !== "delivree" && r.status !== "annulee" && (!filter.patientId || r.patientId === filter.patientId) && (!filter.clientId || r.clientId === filter.clientId))
    .map((r) => {
      const last = r.skipFollowUp?.[r.skipFollowUp.length - 1];
      return {
        id: r.id,
        orderId: r.orderId,
        orderCode: r.orderCode ?? r.code,
        productName: db.products.find((p) => p.id === r.productId)?.name ?? "Médicament",
        remaining: r.quantity - r.deliveries.reduce((s, x) => s + x.qty, 0),
        date: r.date,
        skippedAt: r.counterSkippedAt!,
        patientId: r.patientId,
        clientId: r.clientId,
        consultationId: r.consultationId,
        lastFollowUp: last ? { at: last.at, outcome: last.outcome, note: last.note } : undefined,
      };
    })
    .sort((a, b) => b.skippedAt.localeCompare(a.skippedAt));
}

export const OUTCOME_LABELS = { relance: "Client relancé", pris_ailleurs: "Pris ailleurs", abandon: "Traitement abandonné", autre: "Autre" } as const;

/** Suite donnée à un médicament non pris : relance (reste ouvert), pris ailleurs ou abandon (clos). */
export const followUpUntaken: Service<{ ids: string[]; outcome: keyof typeof OUTCOME_LABELS; note?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    if (!input.ids.length) fail("Aucun médicament sélectionné.");
    const rows = input.ids.map((id) => must(d.prescriptions.find((x) => x.id === id), "Ligne introuvable."));
    for (const r of rows) {
      (r.skipFollowUp ??= []).push({ at: ctx.now, byId: ctx.user.id, outcome: input.outcome, note: input.note?.trim() || undefined });
      if (input.outcome === "pris_ailleurs" || input.outcome === "abandon") r.skipClosedAt = ctx.now;
    }
    const pName = d.patients.find((p) => p.id === rows[0].patientId)?.name ?? "";
    d.interactions.unshift({ id: uid("int"), clientId: rows[0].clientId, date: ctx.now, channel: input.outcome === "relance" ? "whatsapp" : "appel", summary: `Médicaments non pris (${pName}) : ${OUTCOME_LABELS[input.outcome].toLowerCase()}${input.note ? ` — ${input.note}` : ""}`, userId: ctx.user.id, simulated: false });
    audit(d, ctx, { module: "Relation client", action: "Suivi des médicaments non pris", target: pName, newValue: OUTCOME_LABELS[input.outcome] });
    return { message: input.outcome === "relance" ? "Relance notée : le rappel reste ouvert jusqu'à ce que le client vienne." : "Rappel clos." };
  });

/* ---------------- Registre des comptes rendus ---------------- */

export type WrittenReportInput = Omit<WrittenReport, "id" | "code" | "authorId" | "createdAt" | "updatedAt"> & { id?: string; authorId?: string };

export const saveWrittenReport: Service<WrittenReportInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    const title = input.title.trim();
    if (!title) fail("Sujet du compte rendu requis.");
    if (!input.date) fail("Date requise.");
    const url = input.url?.trim() || undefined;
    if (url && !/^https:\/\/\S+$/i.test(url)) fail("Le lien doit commencer par https:// (Google Doc, Drive…).");
    if (!input.body?.trim() && !url) fail("Écrivez le compte rendu ou collez le lien du document.");
    const clean = {
      type: input.type,
      title,
      date: input.date,
      participants: input.participants.trim(),
      body: input.body?.trim() || undefined,
      url,
      decisions: input.decisions?.trim() || undefined,
      tags: Array.from(new Set(input.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))),
      clientId: input.clientId || undefined,
      farmId: input.farmId || undefined,
      missionId: input.missionId || undefined,
    };
    const list = (d.writtenReports ??= []);
    if (input.id) {
      const r = must(list.find((x) => x.id === input.id), "Compte rendu introuvable.");
      if (r.authorId !== ctx.user.id && ctx.user.roleId !== "dg") fail("Seul l'auteur ou le DG modifie ce compte rendu.");
      Object.assign(r, clean, { updatedAt: ctx.now });
      audit(d, ctx, { module: "Comptes rendus", action: "Modification", target: `${r.code} — ${title}` });
      return { message: "Compte rendu mis à jour.", data: r.id };
    }
    const id = uid("cr");
    const code = nextCode(d, "writtenReport", "CR");
    list.unshift({ id, code, ...clean, authorId: input.authorId || ctx.user.id, createdAt: ctx.now });
    audit(d, ctx, { module: "Comptes rendus", action: "Ajout", target: `${code} — ${title}` });
    return { message: `Compte rendu ${code} enregistré.`, data: id };
  });

export const deleteWrittenReport: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    const r = must((d.writtenReports ?? []).find((x) => x.id === id), "Compte rendu introuvable.");
    if (r.authorId !== ctx.user.id && ctx.user.roleId !== "dg") fail("Seul l'auteur ou le DG retire ce compte rendu.");
    d.writtenReports = (d.writtenReports ?? []).filter((x) => x.id !== id);
    audit(d, ctx, { module: "Comptes rendus", action: "Retrait", target: `${r.code} — ${r.title}` });
    return { message: "Compte rendu retiré." };
  });
