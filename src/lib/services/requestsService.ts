/**
 * v105 : appels et demandes. Celui qui reçoit l'appel (ou le message) le note en quelques secondes et l'envoie aux
 * collègues choisis : ils reçoivent une notification (push). On prend la demande en charge, on répond, on transfère,
 * puis on la marque traitée ; l'auteur est prévenu à chaque étape.
 */
import { uid } from "../format";
import type { ClientRequest, RequestKind } from "../types";
import { fail, must, nextCode, notify, produce, type Service } from "./core";

export const REQUEST_KIND_LABEL: Record<RequestKind, string> = {
  produit_introuvable: "Produit introuvable (ordonnance)",
  proforma: "Demande de pro forma",
  besoin: "Besoin du client",
  rendez_vous: "Rendez-vous à prendre",
  colis: "Colis reçu",
  message: "Message, commission",
  reclamation: "Réclamation",
  autre: "Autre",
};

export const REQUEST_KIND_EMOJI: Record<RequestKind, string> = { produit_introuvable: "💊", proforma: "🧾", besoin: "🙋", rendez_vous: "📅", colis: "📦", message: "💬", reclamation: "⚠️", autre: "📝" };

export type RequestInput = Omit<ClientRequest, "id" | "code" | "at" | "createdById" | "status" | "replies" | "seenBy" | "takenById" | "outcome" | "closedAt" | "closedById" | "links">;

const who = (d: { users: { id: string; name: string }[] }, id?: string) => d.users.find((u) => u.id === id)?.name ?? "—";

export const createRequest: Service<RequestInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    const subject = input.subject.trim();
    if (!subject) fail("Écrivez l'objet en quelques mots.");
    if (subject.length > 200) fail("Objet trop long : mettez le détail plus bas.");
    if (!REQUEST_KIND_LABEL[input.kind]) fail("Type de demande inconnu.");
    const to = [...new Set(input.toUserIds)].filter((id) => d.users.some((u) => u.id === id && u.active));
    if (!to.length) fail("Choisissez au moins une personne à prévenir.");
    if (input.clientId) must(d.clients.find((c) => c.id === input.clientId), "Client introuvable.");
    if (!input.clientId && !input.caller?.name?.trim() && !input.caller?.phone?.trim() && input.kind !== "colis" && input.kind !== "message") fail("Choisissez le client, ou notez le nom ou le téléphone de la personne.");
    if (input.dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(input.dueDate)) fail("Échéance invalide.");
    if (input.parcel?.count !== undefined && !(input.parcel.count > 0)) fail("Nombre de colis invalide.");
    const id = uid("req");
    const code = nextCode(d, "request", "DEM");
    const r: ClientRequest = {
      ...input, subject, details: input.details?.trim() || undefined, caller: input.caller?.name?.trim() || input.caller?.phone?.trim() ? { name: input.caller?.name?.trim() || undefined, phone: input.caller?.phone?.trim() || undefined } : undefined,
      id, code, at: ctx.now, createdById: ctx.user.id, status: "nouvelle", replies: [], toUserIds: to, seenBy: [ctx.user.id],
    };
    (d.clientRequests = d.clientRequests ?? []).unshift(r);
    const client = input.clientId ? d.clients.find((c) => c.id === input.clientId)?.name : input.caller?.name;
    const others = to.filter((x) => x !== ctx.user.id);
    if (others.length) notify(d, ctx, { title: `${input.urgent ? "URGENT · " : ""}${REQUEST_KIND_EMOJI[input.kind]} ${REQUEST_KIND_LABEL[input.kind]}`, body: `${ctx.user.name} : ${subject}${client ? ` — ${client}` : ""}`, level: input.urgent ? "alerte" : "info", link: `/demandes?id=${id}`, toUserIds: others, push: true });
    return { message: `Demande ${code} envoyée à ${to.map((x) => who(d, x)).join(", ")}.`, data: id };
  });

const canAct = (r: ClientRequest, userId: string, isDg: boolean) => isDg || r.createdById === userId || r.toUserIds.includes(userId);

export const takeRequest: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    const r = must((d.clientRequests ?? []).find((x) => x.id === id), "Demande introuvable.");
    if (!canAct(r, ctx.user.id, ctx.user.roleId === "dg")) fail("Cette demande ne vous est pas adressée.");
    if (r.status === "traitee") fail("Demande déjà traitée.");
    r.status = "en_cours";
    r.takenById = ctx.user.id;
    r.replies.push({ id: uid("rr"), at: ctx.now, byId: ctx.user.id, text: "Je m'en occupe." });
    if (r.createdById !== ctx.user.id) notify(d, ctx, { title: `${r.code} pris en charge`, body: `${ctx.user.name} s'occupe de : ${r.subject}`, level: "info", link: `/demandes?id=${r.id}`, toUserIds: [r.createdById] });
    return { message: "Vous vous en occupez : l'auteur est prévenu." };
  });

export const replyRequest: Service<{ id: string; text: string }> = (db, ctx, { id, text }) =>
  produce(db, (d) => {
    const r = must((d.clientRequests ?? []).find((x) => x.id === id), "Demande introuvable.");
    if (!canAct(r, ctx.user.id, ctx.user.roleId === "dg")) fail("Cette demande ne vous est pas adressée.");
    const t = text.trim();
    if (!t) fail("Écrivez la réponse.");
    r.replies.push({ id: uid("rr"), at: ctx.now, byId: ctx.user.id, text: t });
    r.seenBy = [ctx.user.id];
    const to = [...new Set([r.createdById, ...r.toUserIds])].filter((x) => x !== ctx.user.id);
    if (to.length) notify(d, ctx, { title: `${r.code} · réponse de ${ctx.user.name}`, body: t.slice(0, 160), level: "info", link: `/demandes?id=${r.id}`, toUserIds: to, push: true });
    return { message: "Réponse envoyée." };
  });

export const forwardRequest: Service<{ id: string; toUserIds: string[]; note?: string }> = (db, ctx, { id, toUserIds, note }) =>
  produce(db, (d) => {
    const r = must((d.clientRequests ?? []).find((x) => x.id === id), "Demande introuvable.");
    if (!canAct(r, ctx.user.id, ctx.user.roleId === "dg")) fail("Cette demande ne vous est pas adressée.");
    const add = [...new Set(toUserIds)].filter((x) => !r.toUserIds.includes(x) && d.users.some((u) => u.id === x && u.active));
    if (!add.length) fail("Choisissez une nouvelle personne.");
    r.toUserIds.push(...add);
    r.replies.push({ id: uid("rr"), at: ctx.now, byId: ctx.user.id, text: `Transmis à ${add.map((x) => who(d, x)).join(", ")}${note?.trim() ? ` : ${note.trim()}` : ""}` });
    notify(d, ctx, { title: `${r.urgent ? "URGENT · " : ""}${REQUEST_KIND_EMOJI[r.kind]} ${REQUEST_KIND_LABEL[r.kind]} (transmis)`, body: `${ctx.user.name} vous transmet : ${r.subject}`, level: r.urgent ? "alerte" : "info", link: `/demandes?id=${r.id}`, toUserIds: add, push: true });
    return { message: "Demande transmise." };
  });

export const closeRequest: Service<{ id: string; outcome: string; invoiceId?: string; appointmentId?: string }> = (db, ctx, { id, outcome, invoiceId, appointmentId }) =>
  produce(db, (d) => {
    const r = must((d.clientRequests ?? []).find((x) => x.id === id), "Demande introuvable.");
    if (!canAct(r, ctx.user.id, ctx.user.roleId === "dg")) fail("Cette demande ne vous est pas adressée.");
    if (!outcome.trim()) fail("Dites en une phrase ce qui a été fait.");
    r.status = "traitee";
    r.outcome = outcome.trim();
    r.closedAt = ctx.now;
    r.closedById = ctx.user.id;
    if (invoiceId || appointmentId) r.links = { ...r.links, invoiceId: invoiceId || r.links?.invoiceId, appointmentId: appointmentId || r.links?.appointmentId };
    const to = [...new Set([r.createdById, ...r.toUserIds])].filter((x) => x !== ctx.user.id);
    if (to.length) notify(d, ctx, { title: `${r.code} traitée`, body: `${ctx.user.name} : ${r.outcome}`, level: "succes", link: `/demandes?id=${r.id}`, toUserIds: to });
    return { message: "Demande traitée : les personnes concernées sont prévenues." };
  });

export const reopenRequest: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    const r = must((d.clientRequests ?? []).find((x) => x.id === id), "Demande introuvable.");
    if (!canAct(r, ctx.user.id, ctx.user.roleId === "dg")) fail("Cette demande ne vous est pas adressée.");
    r.status = r.takenById ? "en_cours" : "nouvelle";
    r.replies.push({ id: uid("rr"), at: ctx.now, byId: ctx.user.id, text: "Demande rouverte." });
    return { message: "Demande rouverte." };
  });

export const markRequestSeen: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    const r = must((d.clientRequests ?? []).find((x) => x.id === id), "Demande introuvable.");
    if (!(r.seenBy ?? []).includes(ctx.user.id)) r.seenBy = [...(r.seenBy ?? []), ctx.user.id];
    return { message: "" };
  });

/** Ce qui attend l'utilisateur : demandes qui lui sont adressées et pas encore traitées. */
export const requestsForMe = (list: ClientRequest[] | undefined, userId: string) => (list ?? []).filter((r) => r.status !== "traitee" && (r.toUserIds.includes(userId) || r.takenById === userId));

/** Pro forma ou rendez-vous créé depuis la demande : lien gardé et noté dans le fil. */
export const linkRequest: Service<{ id: string; invoiceId?: string; appointmentId?: string }> = (db, ctx, { id, invoiceId, appointmentId }) =>
  produce(db, (d) => {
    const r = must((d.clientRequests ?? []).find((x) => x.id === id), "Demande introuvable.");
    const inv = invoiceId ? must(d.invoices.find((x) => x.id === invoiceId), "Document introuvable.") : undefined;
    const ap = appointmentId ? must(d.appointments.find((x) => x.id === appointmentId), "Rendez-vous introuvable.") : undefined;
    r.links = { ...r.links, invoiceId: inv?.id ?? r.links?.invoiceId, appointmentId: ap?.id ?? r.links?.appointmentId };
    if (r.status === "nouvelle") { r.status = "en_cours"; r.takenById = r.takenById ?? ctx.user.id; }
    r.replies.push({ id: uid("rr"), at: ctx.now, byId: ctx.user.id, text: inv ? `Pro forma ${inv.code} préparée.` : `Rendez-vous noté.` });
    return { message: "Lié à la demande." };
  });
