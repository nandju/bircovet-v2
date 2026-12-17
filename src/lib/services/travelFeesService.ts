/**
 * Frais de déplacement remis directement à l'intervenant (assistant, vétérinaire) : un registre à part pour savoir
 * qui a perçu quoi, sans passer par la caisse ni par la facture de la clinique.
 */
import { uid } from "../format";
import type { TravelFee } from "../types";
import { audit, fail, must, positive, produce, requireRole, type Service } from "./core";

export const addTravelFee: Service<Omit<TravelFee, "id" | "createdById" | "status" | "collectedAt"> & { collected?: boolean }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "assistant", "accueil", "gerant"], "frais de déplacement");
    positive(input.amount, "Le montant");
    must(d.users.find((u) => u.id === input.userId), "Choisissez l'intervenant.");
    must(d.clients.find((c) => c.id === input.clientId), "Choisissez le client.");
    if (input.appointmentId && (d.travelFees ?? []).some((f) => f.appointmentId === input.appointmentId)) fail("Ces frais sont déjà notés pour cette visite.");
    const id = uid("tfee");
    (d.travelFees = d.travelFees ?? []).unshift({ id, date: input.date.slice(0, 10), userId: input.userId, clientId: input.clientId, patientId: input.patientId, appointmentId: input.appointmentId, consultationId: input.consultationId, farmId: input.farmId, interventionId: input.interventionId, missionId: input.missionId, paidBy: input.paidBy, amount: Math.round(input.amount), address: input.address?.trim() || undefined, note: input.note?.trim() || undefined, status: input.collected ? "percu" : "a_percevoir", collectedAt: input.collected ? ctx.now : undefined, createdById: ctx.user.id });
    audit(d, ctx, { module: "Agenda", action: "Frais de déplacement notés (hors caisse)", target: id, newValue: String(input.amount) });
    return { message: "Frais de déplacement notés pour l'intervenant (hors caisse).", data: id };
  });

export const markTravelFeeCollected: Service<{ id: string; collected: boolean }> = (db, ctx, { id, collected }) =>
  produce(db, (d) => {
    const f = must((d.travelFees ?? []).find((x) => x.id === id), "Frais introuvables.");
    if (ctx.user.roleId !== "dg" && ctx.user.id !== f.userId) fail("Seul l'intervenant ou le DG confirme la perception.");
    f.status = collected ? "percu" : "a_percevoir";
    f.collectedAt = collected ? ctx.now : undefined;
    return { message: collected ? "Frais notés comme perçus par l'intervenant." : "Remis à percevoir." };
  });

export const deleteTravelFee: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "suppression de frais de déplacement");
    must((d.travelFees ?? []).find((x) => x.id === id), "Frais introuvables.");
    d.travelFees = (d.travelFees ?? []).filter((x) => x.id !== id);
    audit(d, ctx, { module: "Agenda", action: "Frais de déplacement supprimés", target: id });
    return { message: "Frais supprimés." };
  });

/** Total par intervenant sur une période (mois « 2026-12 »). */
export function travelFeesByUser(list: TravelFee[] | undefined, month: string) {
  const out = new Map<string, { total: number; collected: number; count: number }>();
  for (const f of list ?? []) {
    if (!f.date.startsWith(month)) continue;
    const r = out.get(f.userId) ?? { total: 0, collected: 0, count: 0 };
    r.total += f.amount;
    r.count += 1;
    if (f.status === "percu") r.collected += f.amount;
    out.set(f.userId, r);
  }
  return out;
}

/** v103 : transport d'un client (hors comptabilité), au total et sur une période. */
export function travelFeesForClient(list: TravelFee[] | undefined, clientId: string, since?: string) {
  const rows = (list ?? []).filter((f) => f.clientId === clientId && (!since || f.date >= since));
  const byClient = rows.filter((f) => f.paidBy !== "interne");
  return { count: rows.length, total: rows.reduce((s, f) => s + f.amount, 0), paidByClient: byClient.reduce((s, f) => s + f.amount, 0), internal: rows.reduce((s, f) => s + (f.paidBy === "interne" ? f.amount : 0), 0) };
}

/** Frais rattachés à une consultation, une exploitation, une intervention ou une mission. */
export function travelFeesFor(list: TravelFee[] | undefined, ref: { consultationId?: string; farmId?: string; interventionId?: string; missionId?: string; appointmentId?: string }) {
  return (list ?? []).filter((f) => (ref.consultationId && f.consultationId === ref.consultationId) || (ref.farmId && f.farmId === ref.farmId) || (ref.interventionId && f.interventionId === ref.interventionId) || (ref.missionId && f.missionId === ref.missionId) || (ref.appointmentId && f.appointmentId === ref.appointmentId));
}
