import { composeReport, RURAL_LABEL, ruralTypeOf } from "../rural";
import { settingsOf } from "../followup";
import { startPlanInDraft } from "./followUpService";
import { lotBlockReason, pickLotsFEFO } from "../calc";
import { uid } from "../format";
import type { ActionCtx, DemoDB, InvoiceLine, Mission, MissionEstimate, MissionEstimateLine, MissionStatus, MissionStockLine } from "../types";
import { notify, audit, fail, must, nextCode, positive, produce, today, type Service } from "./core";
import { applyMovement } from "./inventoryService";
import { buildInvoice, splitDraft } from "./invoicesService";
import { queueIfOffline } from "./syncService";

export type MissionInput = Pick<
  Mission,
  "objective" | "category" | "serviceType" | "serviceLabel" | "date" | "endDate" | "location" | "leaderId" | "teamIds" | "farmIds" | "clientIds" | "plannedInterventions" | "ruralType" | "emergency"
> &
  Partial<Pick<Mission, "departAt" | "returnAt" | "meetingPoint" | "farmerDirectives" | "teamDirectives" | "equipment">>;

export function fieldNotice(d:DemoDB,ctx:ActionCtx,m:Mission,status:MissionStatus){
  if(status==="terminee"&&m.fieldWorkflow&&m.validation!=="approved")fail("Soumettez le rapport terrain au DG avant la clôture.");
  if(status==="planifiee"||status==="en_cours"){
    const people=[...new Set([m.leaderId,...m.teamIds])].filter(id=>id!==ctx.user.id);
    if(people.length)notify(d,ctx,{title:(m.ruralType==="urgence"?"Urgence":status==="planifiee"?"Mission planifiée":"Mission démarrée")+" · "+m.code,body:m.date+" · "+m.objective,level:m.ruralType==="urgence"?"alerte":"info",toUserIds:people,link:"/missions/"+m.id,push:true});
  }
}
export const createMission: Service<MissionInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    if (!input.objective.trim()) fail("Objectif requis.");
    if (!input.date) fail("Date requise.");
    if (input.endDate < input.date) fail("La date de fin précède la date de début.");
    const id = uid("mis");
    const code = nextCode(d, "mission", "MIS");
    const urgent = input.ruralType === "urgence";
    if (urgent && !input.emergency?.reason.trim()) fail("Indiquez le motif de l'appel d'urgence.");
    if (urgent && !input.farmIds.length && !input.location.trim()) fail("Indiquez l'exploitation ou le lieu de l'urgence.");
    d.missions.unshift({ ...input, id, code, establishmentId: ctx.establishmentId, interventionsDone: [], stock: [], observedHeadcounts: [], report: "", actionItems: [], status: urgent ? "en_cours" : "brouillon" });
    if(urgent)fieldNotice(d,ctx,d.missions[0],"en_cours");
    audit(d, ctx, { module: "Missions", action: urgent ? "Urgence ouverte" : "Création", target: code });
    return { message: urgent ? `Urgence ${code} ouverte : départ à enregistrer, puis rapport et facture.` : `${input.ruralType === "visite" ? "Visite" : "Mission"} ${code} créée en brouillon.`, data: id };
  });

export const updateMission: Service<{ id: string; patch: Partial<MissionInput> }> = (db, ctx, { id, patch }) =>
  produce(db, (d) => {
    const m = must(d.missions.find((x) => x.id === id));
    if (m.status === "terminee" || m.status === "annulee") fail("Mission close.");
    Object.assign(m, patch);
    return { message: "Mission mise à jour." };
  });

const FLOW: Record<MissionStatus, MissionStatus[]> = {
  brouillon: ["planifiee", "annulee"],
  planifiee: ["en_cours", "annulee", "brouillon"],
  en_cours: ["terminee"],
  terminee: [],
  annulee: [],
};
export const missionTransitions = (s: MissionStatus) => FLOW[s];

export const addMissionAction: Service<{ id: string; label: string; assigneeId?: string; dueDate?: string }> = (db, ctx, { id, label, assigneeId, dueDate }) =>
  produce(db, (d) => {
    const m = must(d.missions.find((x) => x.id === id));
    if (!label.trim()) fail("Libellé d'action requis.");
    m.actionItems.push({ id: uid("ma"), label: label.trim(), assigneeId, dueDate, done: false });
    return { message: "Action à mener ajoutée." };
  });

export const toggleMissionAction: Service<{ id: string; actionId: string; note?: string }> = (db, ctx, { id, actionId, note }) =>
  produce(db, (d) => {
    const m = must(d.missions.find((x) => x.id === id));
    const a = must(m.actionItems.find((x) => x.id === actionId), "Action introuvable.");
    a.done = !a.done;
    a.note = note ?? a.note;
    return { message: a.done ? "Action marquée réalisée." : "Action rouverte." };
  });

export const setMissionStatus: Service<{ id: string; status: MissionStatus; reason?: string }> = (db, ctx, { id, status, reason }) =>
  produce(db, (d) => {
    const m = must(d.missions.find((x) => x.id === id));
    if (!FLOW[m.status].includes(status)) fail("Transition non autorisée.");
    if (status === "annulee") {
      if (!reason?.trim()) fail("Motif d'annulation requis.");
      if (m.stock.some((s) => !s.reconciled)) fail("Du stock a été transféré : effectuez le rapprochement (retours) avant annulation.");
    }
    if (status === "terminee" && !m.report.trim()) fail("Le rapport de mission est requis pour terminer.");
    fieldNotice(d,ctx,m,status);
    m.status = status;
    audit(d, ctx, { module: "Missions", action: `Statut : ${status}`, target: m.code, reason });
    if (status === "terminee") {
      // Historique de l'exploitation : chaque visite ou urgence clôturée y laisse une trace.
      for (const farmId of m.farmIds) {
        const farm = d.farms.find((f) => f.id === farmId);
        if (farm && !farm.visits.some((v) => v.missionId === m.id)) farm.visits.unshift({ id: uid("fv"), date: m.endDate || m.date, vetId: m.leaderId, teamIds:[...new Set([m.leaderId,...m.teamIds])], purpose: `${RURAL_LABEL[ruralTypeOf(m)]} — ${m.objective}`, report: m.report.slice(0, 600), missionId: m.id });
      }
    }
    if (status === "terminee" && settingsOf(d).autoStart.mission) {
      for (const farmId of m.farmIds) {
        const farm = d.farms.find((f) => f.id === farmId);
        if (farm) startPlanInDraft(d, ctx, { clientId: farm.clientId, farmId, context: "rente", source: "mission", sourceId: m.id, label: `Mission ${m.code} — ${farm.name}`, motif: m.objective, startDate: m.date.slice(0, 10), ownerId: m.leaderId });
      }
    }
    return { message: "Statut de la mission mis à jour." };
  });

/** Transfert de stock vers une mission : n'est PAS une vente. */
export const transferToMission: Service<{ id: string; lotId: string; qty: number; opKey: string; /** Suivre au volume (mL) : contenance d'un flacon. */ capacity?: number }> = (db, ctx, input) =>
  produce(db, (d) => {
    const m = must(d.missions.find((x) => x.id === input.id));
    if (!["planifiee", "en_cours"].includes(m.status)) fail("Le transfert est possible pour une mission planifiée ou en cours.");
    if (m.stock.some((s) => s.transferMovementId && d.movements.find((mv) => mv.id === s.transferMovementId)?.opKey === input.opKey)) return { message: "Transfert déjà enregistré." };
    positive(input.qty, "La quantité");
    const lot = must(d.lots.find((l) => l.id === input.lotId));
    const reason = lotBlockReason(lot, today(ctx));
    if (reason) fail(`Transfert bloqué : ${reason}`);
    const mvId = applyMovement(d, ctx, { lotId: lot.id, type: "mission_sortie", qty: -input.qty, ref: { kind: "mission", id: m.id }, note: `Transfert vers ${m.code} (non vendu)`, opKey: input.opKey });
    const prod = d.products.find((p) => p.id === lot.productId);
    const cap = input.capacity && input.capacity > 0 ? input.capacity : undefined;
    m.stock.push({
      id: uid("ms"), productId: lot.productId, lotId: lot.id, transferred: input.qty, consumed: 0, delivered: 0, lost: 0, returned: 0, transferMovementId: mvId, reconciled: false,
      ...(cap ? { vol: { unit: prod?.clinicUse?.unit || "mL", capacity: cap, out: cap * input.qty, used: 0, billed: 0, lost: 0, back: 0 } } : {}),
    });
    audit(d, ctx, { module: "Missions", action: "Transfert de stock vers mission", target: `${m.code} — ${lot.ref}`, newValue: String(input.qty) });
    return { message: "Stock transféré vers la mission (ce n'est pas une vente)." };
  });

export const recordMissionUsage: Service<{ id: string; lineId: string; consumed: number; delivered: number; lost: number; returned: number }> = (db, ctx, input) =>
  produce(db, (d) => {
    const m = must(d.missions.find((x) => x.id === input.id));
    const l = must(m.stock.find((s) => s.id === input.lineId));
    if (l.reconciled) fail("Ligne déjà rapprochée : modification impossible.");
    const vals = [input.consumed, input.delivered, input.lost, input.returned];
    if (vals.some((v) => v < 0 || !Number.isFinite(v))) fail("Quantités invalides.");
    const sum = vals.reduce((s, v) => s + v, 0);
    if (sum > l.transferred) fail(`Total (${sum}) supérieur à la quantité transférée (${l.transferred}).`);
    if(input.delivered<(l.billed??0))fail("Conservez les unités déjà facturées dans les délivrances.");
    Object.assign(l, { consumed: input.consumed, delivered: input.delivered, lost: input.lost, returned: input.returned });
    return { message: "Utilisation enregistrée." };
  });

/** Rapprochement : écart nul exigé ; seuls les retours ré-entrent en stock (une fois). */
export const reconcileMission: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    const m = must(d.missions.find((x) => x.id === id));
    if (!m.stock.length) fail("Aucun stock transféré.");
    for (const l of m.stock) {
      if (l.reconciled) continue;
      if (l.vol) {
        const v = l.vol;
        const gap = Math.round((v.out - v.used - v.billed - v.lost - v.back) * 100) / 100;
        if (gap !== 0) fail(`${d.products.find((p) => p.id === l.productId)?.name ?? "Produit"} : écart de ${gap} ${v.unit} (emporté ${v.out} = utilisé + facturé + perdu + rapporté).`);
        continue;
      }
      const sum = l.consumed + l.delivered + l.lost + l.returned;
      if (sum !== l.transferred) fail(`Écart non justifié sur le lot ${d.lots.find((x) => x.id === l.lotId)?.ref} : ${l.transferred - sum} unité(s).`);
    }
    for (const l of m.stock) {
      if (l.reconciled) continue;
      if (l.vol) {
        reconcileVolume(d, ctx, m, l);
        l.reconciled = true;
        continue;
      }
      if (l.returned > 0) applyMovement(d, ctx, { lotId: l.lotId, type: "mission_retour", qty: l.returned, ref: { kind: "mission", id: m.id }, note: `Retour ${m.code}`, opKey: `mis-ret-${l.id}` });
      if (l.lost > 0) d.movements.unshift({ id: uid("mv"), date: ctx.now, productId: l.productId, lotId: l.lotId, establishmentId: d.lots.find((x) => x.id === l.lotId)!.establishmentId, type: "perte", qty: 0, userId: ctx.user.id, ref: { kind: "mission", id: m.id }, note: `Perte déclarée en mission ${m.code} : ${l.lost} (déjà sortie au transfert — trace documentaire)`, opKey: `mis-loss-${l.id}` });
      l.reconciled = true;
    }
    m.reconciledAt = ctx.now;
    audit(d, ctx, { module: "Missions", action: "Rapprochement après mission", target: m.code });
    return { message: "Rapprochement effectué : retours réintégrés au stock, consommations et pertes tracées." };
  });

export const saveMissionReport: Service<{ id: string; report: string; interventionsDone: string[]; observed: Mission["observedHeadcounts"]; sections?: Record<string, string> }> = (db, ctx, input) =>
  produce(db, (d) => {
    const m = must(d.missions.find((x) => x.id === input.id));
    if (m.status === "annulee") fail("Mission annulée.");
    if(m.fieldWorkflow&&m.status==="terminee")fail("Rapport validé et clôturé.");
    if(m.validation==="pending")m.validation=undefined;
    if (input.sections) {
      m.reportSections = input.sections;
      m.report = composeReport(ruralTypeOf(m), input.sections);
    } else m.report = input.report;
    m.interventionsDone = input.interventionsDone;
    m.observedHeadcounts = input.observed;
    m.reportSyncStatus = ctx.offline ? "en_attente" : "synchronise";
    m.reportUpdatedAt = ctx.now;
    m.reportById = ctx.user.id;
    queueIfOffline(d, ctx, "rapport_mission", { kind: "mission", id: m.id }, input.report, `Rapport ${m.code}`, `rep-${m.id}-${ctx.now}`);
    return { message: ctx.offline ? "Rapport enregistré localement — en attente de synchronisation." : "Rapport de mission enregistré." };
  });

export const invoiceMission: Service<{ id: string; clientId: string; serviceAmount: number; extras?: { label: string; amount: number }[]; lines?: { label: string; qty: number; unitPrice: number }[] }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    const m = must(d.missions.find((x) => x.id === input.id));
    const type = ruralTypeOf(m);
    // Une urgence se facture dès la prise en charge (paiement souvent sur place) ; le reste après clôture.
    if (type === "urgence" ? m.status !== "en_cours" && m.status !== "terminee" : m.status !== "terminee") fail(type === "urgence" ? "L'urgence doit être en cours ou terminée." : "La mission doit être terminée.");
    if (d.invoices.some((i) => i.status !== "annulee" && i.clientId === input.clientId && (i.ruralMission===m.id||i.lines.some((l) => l.source?.kind === "mission" && l.source.id === m.id)))) fail("Cette mission est déjà facturée pour ce client.");
    const src = { kind: "mission" as const, id: m.id, label: m.code };
    const head = type === "urgence" ? "Prise en charge d'urgence" : type === "visite" ? "Visite de ferme" : "Intervention terrain";
    const lines: InvoiceLine[] = [];
    if (input.lines) {
      // Lignes de l'estimation, ajustées sur place (actes en plus, quantités réelles).
      for (const x of input.lines) if (x.label.trim() && x.qty > 0 && x.unitPrice >= 0) lines.push({ id: uid("il"), label: x.label.trim(), kind: "service", qty: x.qty, unitPrice: x.unitPrice, discountPct: 0, source: src });
      if (!lines.length) fail("Ajoutez au moins une ligne (visite, transport, acte).");
    } else {
      lines.push({ id: uid("il"), label: `${head} — ${m.objective}`, kind: "service", qty: 1, unitPrice: input.serviceAmount, discountPct: 0, source: src });
      for (const x of input.extras ?? []) if (x.amount > 0 && x.label.trim()) lines.push({ id: uid("il"), label: x.label.trim(), kind: "service", qty: 1, unitPrice: x.amount, discountPct: 0, source: src });
    }
    for (const l of m.stock.filter((s) => s.delivered > 0)) {
      const p = d.products.find((x) => x.id === l.productId)!;
      lines.push({ id: uid("il"), label: p.name, kind: "produit", productId: p.id, qty: l.delivered, unitPrice: p.salePrice, discountPct: 0, source: src });
    }
    const invId = buildInvoice(d, ctx, { clientId: input.clientId, lines, notes: `Mission ${m.code}` });
    return { message: `Document de vente créé en brouillon et lié à ${m.code} : bon de livraison tant que le numéro FNE n'est pas saisi (produits délivrés uniquement, pas les transferts).`, data: invId };
  });

/** Urgence : heure d'arrivée sur place (délai d'intervention). */
export const recordArrival: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    const m = must(d.missions.find((x) => x.id === id));
    if (!m.emergency) fail("Cette intervention n'est pas une urgence.");
    m.emergency.arrivedAt = ctx.now;
    return { message: "Arrivée sur place enregistrée." };
  });

export const MAX_REPORT_PHOTOS = 8;

export const addMissionPhoto: Service<{ id: string; dataUrl: string; caption: string; section?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const m = must(d.missions.find((x) => x.id === input.id));
    if (m.status === "annulee") fail("Mission annulée.");
    if (!input.dataUrl.startsWith("data:image/")) fail("Format d'image non reconnu.");
    if ((m.photos ?? []).length >= MAX_REPORT_PHOTOS) fail(`${MAX_REPORT_PHOTOS} photos maximum par rapport.`);
    m.photos = [...(m.photos ?? []), { id: uid("ph"), dataUrl: input.dataUrl, caption: input.caption.trim(), section: input.section, takenAt: ctx.now, byId: ctx.user.id }];
    return { message: "Photo ajoutée au rapport." };
  });

export const updateMissionPhoto: Service<{ id: string; photoId: string; caption?: string; section?: string; remove?: boolean; hidden?: boolean }> = (db, _ctx, input) =>
  produce(db, (d) => {
    const m = must(d.missions.find((x) => x.id === input.id));
    if (input.remove) {
      m.photos = (m.photos ?? []).filter((p) => p.id !== input.photoId);
      return { message: "Photo retirée." };
    }
    const ph = must((m.photos ?? []).find((p) => p.id === input.photoId));
    if (input.caption !== undefined) ph.caption = input.caption;
    if (input.section !== undefined) ph.section = input.section || undefined;
    if (input.hidden !== undefined) {
      ph.hidden = input.hidden || undefined;
      return { message: input.hidden ? "Photo retirée du rapport imprimé (gardée dans la mission)." : "Photo ajoutée au rapport imprimé." };
    }
    return { message: "Légende enregistrée." };
  });

/** Estimation chiffrée pour le client : transport, consultation du cheptel, actes prévus. Modifiable tant que la mission n'est pas facturée. */
export const saveMissionEstimate: Service<{ id: string; lines: MissionEstimateLine[]; note?: string; markSent?: boolean }> = (db, ctx, input) =>
  produce(db, (d) => {
    const m = must(d.missions.find((x) => x.id === input.id));
    if (m.status === "annulee") fail("Mission annulée.");
    const lines = input.lines.filter((l) => l.label.trim() && l.qty > 0 && l.unitPrice >= 0).map((l) => ({ ...l, label: l.label.trim() }));
    if (lines.some((l) => !Number.isFinite(l.unitPrice) || !Number.isFinite(l.qty))) fail("Montants invalides.");
    m.estimate = { lines, note: input.note?.trim() || undefined, sentAt: input.markSent ? ctx.now : m.estimate?.sentAt };
    const total = estimateTotal(m.estimate);
    audit(d, ctx, { module: "Missions", action: "Estimation client", target: m.code, newValue: String(total) });
    return { message: input.markSent ? `Estimation de ${total.toLocaleString("fr-FR")} F marquée comme remise au client.` : `Estimation enregistrée : ${total.toLocaleString("fr-FR")} F.` };
  });

export const estimateTotal = (e?: MissionEstimate) => (e?.lines ?? []).reduce((t, l) => t + l.qty * l.unitPrice, 0);

/**
 * Retour d'un produit suivi au volume : le flacon entamé emporté revient avec ce qu'il reste ;
 * pour des flacons pleins, les flacons rapportés intacts retournent à la pharmacie et le reste devient un flacon entamé en clinique.
 */
function reconcileVolume(d: DemoDB, ctx: ActionCtx, m: Mission, l: MissionStockLine) {
  const v = l.vol!;
  const lot = d.lots.find((x) => x.id === l.lotId);
  const name = d.products.find((p) => p.id === l.productId)?.name ?? "Produit";
  if (l.containerId) {
    const c = (d.openContainers ?? []).find((x) => x.id === l.containerId);
    if (c) {
      c.missionId = undefined;
      c.remaining = Math.max(0, Math.round(v.back * 100) / 100);
      if (c.remaining > 0) {
        c.sealed = false;
        c.firstUseAt = c.firstUseAt ?? ctx.now;
      } else {
        c.closedAt = ctx.now;
        c.closeReason = `Vidé en mission ${m.code}`;
      }
    }
    Object.assign(l, { consumed: 1, delivered: 0, lost: 0, returned: 0 });
  } else {
    const full = Math.min(l.transferred, Math.floor(v.back / v.capacity + 1e-9));
    const rest = Math.round((v.back - full * v.capacity) * 100) / 100;
    if (full > 0) applyMovement(d, ctx, { lotId: l.lotId, type: "mission_retour", qty: full, ref: { kind: "mission", id: m.id }, note: `Retour ${m.code} : ${full} flacon(s) intact(s)`, opKey: `mis-ret-${l.id}` });
    if (rest > 0 && lot)
      (d.openContainers = d.openContainers ?? []).push({ id: uid("ctn"), productId: l.productId, lotId: l.lotId, lotRef: lot.ref, establishmentId: m.establishmentId, openedAt: ctx.now, firstUseAt: ctx.now, openedById: ctx.user.id, capacity: v.capacity, remaining: rest });
    Object.assign(l, { returned: full, consumed: l.transferred - full, delivered: 0, lost: 0 });
  }
  if (v.lost > 0) d.movements.unshift({ id: uid("mv"), date: ctx.now, productId: l.productId, lotId: l.lotId, establishmentId: m.establishmentId, type: "perte", qty: 0, userId: ctx.user.id, ref: { kind: "mission", id: m.id }, note: `Perte en mission ${m.code} : ${v.lost} ${v.unit} de ${name} (trace documentaire)`, opKey: `mis-vloss-${l.id}` });
}

/** Emporter en mission un flacon déjà entamé de la clinique : il est indisponible au cabinet jusqu'au retour. */
export const takeContainerToMission: Service<{ id: string; containerId: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const m = must(d.missions.find((x) => x.id === input.id));
    if (!["planifiee", "en_cours"].includes(m.status)) fail("Possible pour une mission planifiée ou en cours.");
    const c = must((d.openContainers ?? []).find((x) => x.id === input.containerId), "Flacon introuvable.");
    if (c.closedAt) fail("Ce flacon est fermé.");
    if (c.missionId) fail("Ce flacon est déjà parti en mission.");
    if (!(c.remaining > 0)) fail("Ce flacon est vide.");
    const p = d.products.find((x) => x.id === c.productId);
    c.missionId = m.id;
    m.stock.push({ id: uid("ms"), productId: c.productId, lotId: c.lotId, transferred: 1, consumed: 0, delivered: 0, lost: 0, returned: 0, reconciled: false, containerId: c.id, vol: { unit: p?.clinicUse?.unit || "mL", capacity: c.capacity, out: c.remaining, used: 0, billed: 0, lost: 0, back: 0 } });
    audit(d, ctx, { module: "Missions", action: "Flacon entamé emporté", target: `${m.code} — ${p?.name ?? ""} (lot ${c.lotRef})`, newValue: `${c.remaining} ${p?.clinicUse?.unit || "mL"}` });
    return { message: `Flacon entamé emporté : environ ${c.remaining} ${p?.clinicUse?.unit || "mL"} de ${p?.name ?? "produit"}.` };
  });

/** Point au retour pour un produit suivi au volume : utilisé (compris dans l'acte), perdu, rapporté. Le facturé vient de la facture. */
export const recordMissionVolume: Service<{ id: string; lineId: string; used: number; lost: number; back: number }> = (db, ctx, input) =>
  produce(db, (d) => {
    const m = must(d.missions.find((x) => x.id === input.id));
    const l = must(m.stock.find((s) => s.id === input.lineId));
    if (!l.vol) fail("Ce produit n'est pas suivi au volume.");
    if (l.reconciled) fail("Ligne déjà rapprochée : modification impossible.");
    const vals = [input.used, input.lost, input.back];
    if (vals.some((x) => !Number.isFinite(x) || x < 0)) fail("Volumes invalides.");
    const total = input.used + input.lost + input.back + l.vol.billed;
    if (total > l.vol.out + 1e-6) fail(`Total (${total} ${l.vol.unit}) supérieur au volume emporté (${l.vol.out} ${l.vol.unit}).`);
    Object.assign(l.vol, { used: input.used, lost: input.lost, back: input.back });
    return { message: `Volumes enregistrés : il reste ${Math.round((l.vol.out - total) * 100) / 100} ${l.vol.unit} à justifier.` };
  });

/** Prix d'une unité d'utilisation (mL…) : tarif « à l'unité » de l'usage en clinique, sinon prix de vente ÷ contenance. */
export function volumeUnitPrice(d: DemoDB, productId: string, capacity: number): number {
  const p = d.products.find((x) => x.id === productId);
  if (!p) return 0;
  if (p.clinicUse?.pricing === "unite" && p.clinicUse.defaultPrice > 0) return p.clinicUse.defaultPrice;
  return capacity > 0 ? Math.round((p.salePrice || 0) / capacity) : 0;
}

export interface FieldProductLine {
  /** « mission » : pris dans le stock emporté (ligne de la mission) ; « pharmacie » : sortie directe du stock du dépôt. */
  from: "mission" | "pharmacie";
  lineId?: string;
  productId: string;
  qty: number;
  unitPrice: number;
}

/**
 * Facturer une intervention de terrain (mission, visite, exploitation) : prestations et produits utilisés.
 * Les produits viennent du stock emporté (mission) ou directement du stock de la pharmacie (sortie FEFO).
 * Le document reste un bon de livraison tant que le numéro FNE n'est pas saisi.
 */
export const invoiceField: Service<{ clientId: string; missionId?: string; farmId?: string; services: { label: string; qty: number; unitPrice: number }[]; products: FieldProductLine[]; note?: string; opKey: string; /** Deux documents : actes d'un côté, produits de l'autre. */ split?: boolean }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    const m = input.missionId ? must(d.missions.find((x) => x.id === input.missionId), "Mission introuvable.") : undefined;
    const farm = input.farmId ? must(d.farms.find((x) => x.id === input.farmId), "Exploitation introuvable.") : undefined;
    if (m) {
      const type = ruralTypeOf(m);
      if (m.status === "annulee" || m.status === "brouillon") fail("La mission doit être planifiée, en cours ou terminée.");
      if (type !== "urgence" && m.status === "planifiee") fail("Facturez la mission une fois démarrée.");
      if (d.invoices.some((i) => i.status !== "annulee" && i.clientId === input.clientId && (i.ruralMission===m.id||i.lines.some((l) => l.source?.kind === "mission" && l.source.id === m.id)))) fail("Cette mission est déjà facturée pour ce client : modifiez le document existant.");
    }
    const src = m ? { kind: "mission" as const, id: m.id, label: m.code } : undefined;
    const lines: InvoiceLine[] = [];
    for (const x of input.services) if (x.label.trim() && x.qty > 0 && x.unitPrice >= 0) lines.push({ id: uid("il"), label: x.label.trim(), kind: "service", qty: x.qty, unitPrice: x.unitPrice, discountPct: 0, ...(src ? { source: src } : {}) });
    const outs: { productId: string; qty: number; name: string }[] = [];
    for (const x of input.products) {
      if (!(x.qty > 0)) continue;
      const p = must(d.products.find((y) => y.id === x.productId), "Produit introuvable.");
      let label = p.name;
      if (x.from === "mission") {
        if (!m) fail("Produit « stock emporté » sans mission.");
        const l = must(m!.stock.find((s) => s.id === x.lineId), `${p.name} : ligne de stock de la mission introuvable.`);
        if (l.reconciled) fail(`${p.name} : le rapprochement est déjà validé. Ajoutez ce produit depuis la pharmacie.`);
        if (l.vol) {
          const free = l.vol.out - l.vol.used - l.vol.lost - l.vol.back - l.vol.billed;
          if (x.qty > free + 1e-6) fail(`${p.name} : ${x.qty} ${l.vol.unit} demandés, ${Math.max(0, Math.round(free * 100) / 100)} ${l.vol.unit} disponibles dans le stock emporté.`);
          l.vol.billed = Math.round((l.vol.billed + x.qty) * 100) / 100;
          label = `${p.name} — ${x.qty} ${l.vol.unit}`;
        } else {
          const billed = (l.billed ?? 0) + x.qty;
          const free = l.transferred - l.consumed - l.lost - l.returned;
          if (billed > free) fail(`${p.name} : ${billed} facturé(s) pour ${free} disponible(s) dans le stock emporté.`);
          l.billed = billed;
          l.delivered = Math.max(l.delivered, billed);
        }
      } else outs.push({ productId: p.id, qty: x.qty, name: p.name });
      lines.push({ id: uid("il"), label, kind: "produit", productId: p.id, qty: x.qty, unitPrice: x.unitPrice, discountPct: 0, ...(src ? { source: src } : {}) });
    }
    if (!lines.length) fail("Ajoutez au moins une prestation ou un produit.");
    const where = m ? `Mission ${m.code}` : farm ? `Exploitation ${farm.name}` : "Intervention terrain";
    const invId = buildInvoice(d, ctx, { clientId: input.clientId, lines, notes: [where, input.note?.trim()].filter(Boolean).join(" — ") });
    // Produits sortis directement de la pharmacie : FEFO, comme une vente.
    for (const o of outs) {
      const pick = pickLotsFEFO(d, o.productId, ctx.establishmentId, o.qty, today(ctx));
      if (!pick.ok) fail(`${o.name} : ${(pick as { error: string }).error}`);
      for (const a of (pick as { allocations: { lotId: string; qty: number }[] }).allocations)
        applyMovement(d, ctx, { lotId: a.lotId, type: "delivrance", qty: -a.qty, ref: { kind: "facture", id: invId }, note: `${where} : vente sur le terrain`, opKey: `${input.opKey}-${o.productId}-${a.lotId}` });
    }
    const code = d.invoices.find((i) => i.id === invId)?.code;
    audit(d, ctx, { module: "Missions", action: "Facturation terrain", target: `${where} — ${code}` });
    if ((input.split ?? d.settings.splitSales) && lines.some((l) => l.kind === "produit") && lines.some((l) => l.kind !== "produit")) {
      const secondId = splitDraft(d, ctx, invId);
      const second = d.invoices.find((i) => i.id === secondId)!;
      return { message: `Deux documents créés en brouillon (${where}) : ${code} (prestations) et ${second.code} (produits).`, data: invId };
    }
    return { message: `${code} créé en brouillon (${where}) : bon de livraison tant que le numéro FNE n'est pas saisi.${outs.length ? ` ${outs.length} produit(s) sorti(s) du stock de la pharmacie.` : ""}`, data: invId };
  });
