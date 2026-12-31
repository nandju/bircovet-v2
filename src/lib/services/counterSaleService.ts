/**
 * Vente au comptoir de la pharmacie : facture validée, sortie de stock FEFO,
 * encaissement, et collecte du profil éleveur (cheptel, effectifs, lieu de la ferme)
 * rattaché au dossier client unique.
 */
import { activatePlannedFor } from "../treatments";
import { invoiceBalance, pickLotsFEFO, invoiceTotal } from "../calc";
import { phoneKey, WALK_IN_ID } from "../clientActivity";
import { uid } from "../format";
import type { Client, DemoDB, Farm, FarmType, PaymentMethod, MobileOperator } from "../types";
import { can } from "../permissions";
import { audit, fail, must, nextCode, positive, produce, requireRole, today, type Service, notify } from "./core";
import { applyMovement } from "./inventoryService";

export const HERD_SPECIES = ["Volaille", "Bovin", "Ovin", "Caprin", "Porcin", "Lapin", "Poisson", "Équidé"] as const;

import {attachFarmSale} from "../farmDossier";
import type {CounterTarget} from "../types";
import {paperSaleLines} from "../paperVisit";
export interface CounterSaleInput {
  paperVisit?:{id:string;version:string};
  /** v136 : actes encaissés avec la vente, sans passer par une consultation. */
  acts?: { label: string; qty: number; unitPrice: number; tariffId?: string; floorUnit?: number; givenProductId?: string; givenUntil?: string }[];
  target?:CounterTarget;
  /** Client existant, ou nouveau client, ou client de passage (aucun des deux). */
  clientId?: string;
  newClient?: { name: string; phone: string; city: string; referredBy?: string; acquisition?: string };
  /** Profil éleveur : effectifs par espèce et lieu de l'exploitation. */
  herd?: { species: string; count: number }[];
  farm?: { name?: string; location: string };
  /** rxId : ligne d'ordonnance servie par cette vente (le stock sort ici, pas une seconde fois). */
  lines: { productId: string; qty: number; unitPrice: number; discountPct: number; rxId?: string }[];
  /** Lignes d'ordonnance que le client ne prend pas aujourd'hui : gardées pour le rappel. */
  rxSkipped?: string[];
  /** Factures déjà validées du client (consultation…) réglées avec le même encaissement. */
  settleInvoiceIds?: string[];
  payment: { method: PaymentMethod; accountId: string; amount: number; reference?: string; operator?: MobileOperator };
  /** v102 : autres moyens de paiement de la même vente (une partie en espèces, une partie en Mobile Money…). */
  extraPayments?: { method: PaymentMethod; accountId: string; amount: number; reference?: string; operator?: MobileOperator }[];
  /** v137 : date promise pour le reste à payer (sinon échéance le jour même). */
  dueDate?: string;
  /** Taxes appliquées à cette vente (TVA…), parmi celles du régime de la clinique. */
  taxIds?: string[];
  species?: string;
  purpose?: string;
  /** Client de passage : coordonnées facultatives. */
  walkIn?: { name?: string; phone?: string };
  opKey: string;
}

function farmTypeOf(herd: { species: string; count: number }[]): FarmType {
  const s = herd.filter((h) => h.count > 0).map((h) => h.species);
  if (s.length > 1) return "mixte";
  return ({ Volaille: "avicole", Bovin: "bovin", Porcin: "porcin", Ovin: "ovin_caprin", Caprin: "ovin_caprin", Poisson: "piscicole" } as Record<string, FarmType>)[s[0]] ?? "mixte";
}

function ensureWalkIn(d: DemoDB, ctx: { establishmentId: string; now: string }): Client {
  let c = d.clients.find((x) => x.id === WALK_IN_ID);
  if (!c) {
    c = { id: WALK_IN_ID, code: "CLI-PASSAGE", type: "particulier", name: "Client de passage (comptoir)", phoneCode: "+225", phone: "", email: "", address: "", city: "", contacts: [], commPrefs: { sms: false, whatsapp: false, email: false, call: false }, segment: "standard", payerName: "", payerTaxId: "", notes: [], status: "actif", establishmentId: ctx.establishmentId, createdAt: ctx.now.slice(0, 10), lastActivityAt: ctx.now.slice(0, 10), isWalkIn: true };
    d.clients.push(c);
  }
  return c;
}

export const counterSale: Service<CounterSaleInput, { invoiceId: string; clientId: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "accueil", "assistant"], "vente au comptoir");
    if (!can(ctx.user.roleId, "encaissement", "create") && [input.payment, ...(input.extraPayments ?? [])].some(p => p.amount > 0)) fail("Encaissement non autorisé.");
    // Vente possible sans réseau (choix de la clinique) : enregistrée sur le poste, confirmée par le serveur au retour
    // du réseau, ou refusée s'il manque du stock entre-temps. La clé opKey empêche toute double vente.
    const done = d.invoices.find((i) => i.channel === "comptoir" && i.notes.includes(`[${input.opKey}]`));
    if (done) return { message: "Vente déjà enregistrée.", data: { invoiceId: done.id, clientId: done.clientId } };
    if (!input.lines.length&&!input.paperVisit&&!input.acts?.length) fail("Ajoutez au moins un produit.");

    // 1. Client : existant, nouveau (sans doublon de téléphone) ou de passage.
    let client: Client;
    if (input.clientId) client = must(d.clients.find((c) => c.id === input.clientId), "Client introuvable.");
    else if (input.newClient) {
      const n = input.newClient;
      if (!n.name.trim()) fail("Nom du client requis.");
      if (!n.phone.trim()) fail("Téléphone requis pour suivre le client.");
      const dup = d.clients.find((c) => !c.isWalkIn && c.status === "actif" && phoneKey(c.phone) === phoneKey(n.phone));
      if (dup) fail(`Ce numéro appartient déjà à ${dup.name} (${dup.code}) : sélectionnez ce client au lieu d'en créer un nouveau.`);
      client = { id: uid("cli"), code: nextCode(d, "client", "CLI"), type: "particulier", name: n.name.trim(), phoneCode: "+225", phone: n.phone.trim(), email: "", address: n.city.trim(), city: n.city.trim(), contacts: [], commPrefs: { sms: true, whatsapp: true, email: false, call: true }, segment: input.herd?.some((h) => h.count > 0) ? "eleveur" : "standard", payerName: "", payerTaxId: "", notes: [], status: "actif", establishmentId: ctx.establishmentId, createdAt: today(ctx), lastActivityAt: today(ctx), referredBy: n.referredBy?.trim() || undefined, acquisition: n.acquisition || "Comptoir pharmacie" };
      d.clients.unshift(client);
      audit(d, ctx, { module: "Clients", action: "Création au comptoir", target: `${client.code} — ${client.name}` });
    } else client = ensureWalkIn(d, ctx);

    // 2. Profil éleveur → exploitation rattachée au client (créée ou mise à jour).
    const herd = (input.herd ?? []).filter((h) => h.count > 0);
    if (herd.length && !client.isWalkIn) {
      let farm = d.farms.find((f) => f.clientId === client.id&&(!input.target?.farmId||input.target.farmId===f.id));
      if (!farm) {
        const fid = uid("farm");
        farm = { id: fid, code: nextCode(d, "farm", "EXP"), name: input.farm?.name?.trim() || `Ferme de ${client.name}`, clientId: client.id, type: farmTypeOf(herd), location: input.farm?.location ?? client.city, region: "", gps: "", access: "", managerName: client.name, managerPhone: client.phone, contacts: [], status: "actif", buildings: [], lots: [], headcounts: [], movements: [], visits: [], createdAt: today(ctx) } as Farm;
        d.farms.unshift(farm);
        audit(d, ctx, { module: "Exploitations", action: "Création depuis le comptoir", target: `${farm.code} — ${farm.name}` });
      } else if (input.farm?.location && !farm.location) farm.location = input.farm.location;
      for (const h of herd) {
        let lot = farm.lots.find((l) => l.species === h.species && l.status === "actif");
        if (!lot) {
          lot = { id: uid("flot"), name: `Effectif ${h.species.toLowerCase()}`, species: h.species, startDate: today(ctx), status: "actif" };
          farm.lots.push(lot);
        }
        farm.headcounts.push({ id: uid("hc"), lotId: lot.id, date: today(ctx), count: h.count, authorId: ctx.user.id, source: "declaration" });
      }
      if (client.segment === "standard") client.segment = "eleveur";
    }

    // 3. Facture validée + sortie de stock FEFO (vente directe, pas de prescription).
    const invId = uid("inv");
    const code = nextCode(d, "invoice", d.settings.invoicePrefix);
    const review: string[] = [];
    const lines:import("../types").InvoiceLine[] = input.lines.map((l,index) => {
      const lineId=uid("il");
      const p = must(d.products.find((x) => x.id === l.productId), "Article introuvable.");
      positive(l.qty, `Quantité de ${p.name}`);
      if (l.unitPrice < 0) fail("Prix invalide.");
      if (l.discountPct < 0 || l.discountPct > 100) fail("Remise invalide.");
      // Remise au-delà de la délégation : la vente se fait quand même, le DG est prévenu et vérifie ensuite.
      if (l.discountPct > d.settings.discountDelegationPct && ctx.user.roleId !== "dg") review.push(`Remise de ${l.discountPct} % sur ${p.name} (délégation ${d.settings.discountDelegationPct} %)`);
      const pick = pickLotsFEFO(d, p.id, ctx.establishmentId, l.qty, today(ctx));
      if (!pick.ok) fail(`${p.name} : ${pick.error}`);
      for (const a of pick.allocations) applyMovement(d, ctx, { lotId: a.lotId, type: "delivrance", qty: -a.qty, ref: { kind: "facture", id: invId,lineId }, note: `Vente comptoir ${code}`, opKey: `${input.opKey}-${p.id}-${a.lotId}-${index}` });
      return { id: lineId, label: p.brandName ?? p.name, kind: "produit" as const, productId: p.id, qty: l.qty, unitPrice: l.unitPrice, discountPct: l.discountPct, source: { kind: "vente" as const, id: invId, label: "Comptoir" } };
    });
    const taxes = (d.settings.tax?.taxes ?? []).filter((t) => (input.taxIds ?? []).includes(t.id)).map((t) => ({ ...t }));
    lines.push(...paperSaleLines(d,ctx,client.id,invId,input.paperVisit,input.lines));
    for (const a of input.acts ?? []) {
      const label = a.label.trim();
      if (!label) fail("Donnez un nom à chaque acte.");
      if (!Number.isSafeInteger(a.qty) || a.qty < 1) fail(`Quantité de « ${label} » : entrez un nombre entier.`);
      if (!Number.isFinite(a.unitPrice) || a.unitPrice < 0) fail(`Prix de « ${label} » invalide.`);
      const tariff = a.tariffId ? must((d.tariffs ?? []).find((t) => t.id === a.tariffId), `« ${label} » n'est plus au tarif.`) : undefined;
      // Prix plancher relu ici : jamais plus bas que la plus petite limite de ce tarif, quoi qu'envoie l'écran.
      const lowest = tariff ? Math.min(tariff.floorPrice, ...tariff.variants.map((v) => v.floorPrice ?? v.price)) : 0;
      const floorUnit = tariff ? Math.max(a.floorUnit ?? 0, lowest) : undefined;
      if (floorUnit && a.unitPrice < floorUnit && ctx.user.roleId !== "dg") fail(`« ${label} » : prix sous la limite (${floorUnit.toLocaleString("fr-FR")} FCFA). Seul le DG peut descendre en dessous.`);
      lines.push({ id: uid("il"), label, kind: "service", qty: a.qty, unitPrice: a.unitPrice, discountPct: 0, tariffId: tariff?.id, floorUnit, ...(a.givenProductId ? { givenProductId: a.givenProductId, givenUntil: a.givenUntil } : {}), source: { kind: "vente", id: invId, label: "Comptoir" } });
    }
    const total = invoiceTotal({ lines, taxes });
    d.invoices.unshift({ id: invId, code, kind: "facture", channel: "comptoir", ...(taxes.length ? { taxes } : {}), clientId: client.id, payerName: client.isWalkIn ? input.walkIn?.name?.trim() || "Client de passage" : client.payerName || client.name, establishmentId: ctx.establishmentId, date: today(ctx), dueDate: input.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(input.dueDate) && input.dueDate > today(ctx) ? input.dueDate : today(ctx), lines, status: "validee", authorId: ctx.user.id, validatedById: ctx.user.id, validatedAt: ctx.now, creditNoteIds: [], fiscalStatus: "a_transmettre_backend", notes: `Vente comptoir [${input.opKey}]`, saleInfo: { species: input.species, purpose: input.purpose?.trim() || undefined, sellerId: ctx.user.id, contact: client.isWalkIn && (input.walkIn?.name?.trim() || input.walkIn?.phone?.trim()) ? { name: input.walkIn?.name?.trim() || undefined, phone: input.walkIn?.phone?.trim() || undefined } : undefined } });

    // 3 bis. Ordonnance servie : les lignes vendues sont remises (sans second mouvement de stock), les autres notées « non prises ».
    const unvalidated = new Map<string, string[]>();
    for (const l of input.lines.filter((x) => x.rxId)) {
      const rx = must(d.prescriptions.find((x) => x.id === l.rxId), "Ligne d'ordonnance introuvable.");
      if (rx.productId !== l.productId) fail("Le produit vendu ne correspond pas à l'ordonnance.");
      if (rx.status === "annulee" || rx.status === "delivree") fail(`Ordonnance ${rx.orderCode ?? rx.code} : déjà servie ou annulée.`);
      if (rx.billedInvoiceId) fail(`Ordonnance ${rx.orderCode ?? rx.code} : produit déjà facturé avec la consultation ; remettez-le depuis l'ordonnance (Délivrer), sans nouvelle vente.`);
      // Le vétérinaire peut être sur le terrain : l'ordonnance non encore validée se sert quand même, il est prévenu.
      if (rx.status !== "validee" && rx.status !== "partiellement_delivree" && !rx.servedUnvalidated) {
        rx.servedUnvalidated = { at: ctx.now, byId: ctx.user.id };
        unvalidated.set(rx.vetId, [...(unvalidated.get(rx.vetId) ?? []), rx.orderCode ?? rx.code]);
      }
      if (rx.clientId !== client.id) fail("Cette ordonnance est celle d'un autre client.");
      const rest = rx.quantity - rx.deliveries.reduce((t, x) => t + x.qty, 0);
      const qty = Math.min(rest, l.qty);
      if (qty > 0) rx.deliveries.push({ id: uid("dl"), date: ctx.now, qty, allocations: [], userId: ctx.user.id, movementIds: [], opKey: `sale-${invId}-${rx.id}`, kind: "delivrance" });
      rx.saleInvoiceId = invId;
      rx.counterSkippedAt = undefined;
      rx.counterSkippedById = undefined;
      rx.status = rx.deliveries.reduce((t, x) => t + x.qty, 0) >= rx.quantity ? "delivree" : "partiellement_delivree";
      activatePlannedFor(d, rx.id, ctx.now.slice(0, 10));
    }
    for (const [vetId, codes] of unvalidated) {
      const list = [...new Set(codes)].join(", ");
      notify(d, ctx, { title: `Ordonnance servie avant votre validation : ${list}`, body: `Servie au comptoir par ${ctx.user.name} (vente ${code}). Vérifiez-la et validez-la ; s'il faut corriger, faites-le sur l'ordonnance et la facture.`, level: "alerte", toUserIds: [vetId], toRoles: ["dg"], link: "/prescriptions", push: true });
      audit(d, ctx, { module: "Pharmacie", action: "Ordonnance servie avant validation", target: list, newValue: code });
    }
    if (review.length) {
      const inv = d.invoices.find((x) => x.id === invId)!;
      inv.review = { reasons: review, at: ctx.now, byId: ctx.user.id };
      notify(d, ctx, { title: `Vente ${code} à vérifier`, body: `${review.join(" ; ")}. Vente faite par ${ctx.user.name}.`, level: "alerte", toRoles: ["dg"], link: `/facturation/factures/${invId}`, push: true });
      audit(d, ctx, { module: "Pharmacie", action: "Vente hors délégation", target: code, newValue: review.join(" ; ") });
    }
    for (const id of input.rxSkipped ?? []) {
      const rx = d.prescriptions.find((x) => x.id === id && x.clientId === client.id);
      if (rx && rx.status !== "delivree" && rx.status !== "annulee") {
        rx.counterSkippedAt = ctx.now;
        rx.counterSkippedById = ctx.user.id;
      }
    }

    // 4. Encaissement (total ou partiel : le reste devient une créance du client). Il peut régler aussi la facture de la consultation.
    const settle = (input.settleInvoiceIds ?? []).map((id) => must(d.invoices.find((x) => x.id === id), "Facture introuvable.")).filter((i) => i.clientId === client.id && i.status === "validee" && i.kind === "facture");
    const owed = settle.map((i) => ({ i, rest: Math.max(0, invoiceBalance(d, i)) })).filter((x) => x.rest > 0);
    const parts = [input.payment, ...(input.extraPayments ?? [])].filter((p, i) => i === 0 || p.amount > 0);
    const cap = total + owed.reduce((t, x) => t + x.rest, 0);
    const paid = Math.min(parts.reduce((t, p) => t + Math.max(0, p.amount), 0), cap);
    if (client.isWalkIn && paid < total) fail("Un client de passage règle la totalité : enregistrez son nom et son téléphone pour un crédit.");
    // Ce qui reste à régler, dans l'ordre : la vente, puis les factures de consultation réglées en même temps.
    const targets = [{ invoiceId: invId, rest: total }, ...owed.map((o) => ({ invoiceId: o.i.id, rest: o.rest }))];
    let left = paid;
    for (const [k, part] of parts.entries()) {
      const amt = Math.min(Math.max(0, part.amount), left);
      if (amt <= 0) continue;
      left -= amt;
      const acc = must(d.accounts.find((a) => a.id === part.accountId), "Compte d'encaissement requis.");
      if (part.method === "especes" && acc.type !== "caisse") fail("Un paiement en espèces doit être affecté à une caisse.");
      if (part.method === "mobile_money" && acc.type !== "mobile_money") fail("Un paiement Mobile Money doit être affecté à un compte Mobile Money.");
      const allocations: { invoiceId: string; amount: number }[] = [];
      let toPlace = amt;
      for (const t of targets) {
        const a = Math.min(toPlace, t.rest);
        if (a > 0) { allocations.push({ invoiceId: t.invoiceId, amount: a }); t.rest -= a; toPlace -= a; }
      }
      d.payments.unshift({ id: uid("pay"), code: nextCode(d, "payment", "DEMO-ENC"), date: today(ctx), clientId: client.id, amount: amt, method: part.method, operator: part.method === "mobile_money" ? part.operator : undefined, accountId: acc.id, kind: "reglement", allocations, reference: part.reference ?? "", userId: ctx.user.id, opKey: k === 0 ? `${input.opKey}-pay` : `${input.opKey}-pay${k}`, note: `Vente comptoir ${code}${parts.length > 1 ? ` (part ${k + 1} sur ${parts.length})` : ""}` });
    }
    if (paid <= 0 && client.isWalkIn) fail("Un client de passage règle la totalité au comptoir.");
    if(input.target){
      const f=must(d.farms.find(f=>f.clientId===client.id&&(input.target!.farmId?f.id===input.target!.farmId:herd.length>0)),"Sélectionnez une exploitation ou créez son cheptel.");
      attachFarmSale(d,ctx,must(d.invoices.find(i=>i.id===invId)),{...input.target,farmId:f.id});
    }
    client.lastActivityAt = today(ctx);
    audit(d, ctx, { module: "Pharmacie", action: "Vente comptoir", target: `${code} — ${client.name}`, newValue: `${total} F (${paid} encaissés)` });
    const other = paid - Math.min(paid, total);
    const skipped = (input.rxSkipped ?? []).length;
    return { message: `Vente ${code} enregistrée : ${total.toLocaleString("fr-FR")} FCFA${paid < total ? ` (reste dû ${(total - paid).toLocaleString("fr-FR")} F)` : ""}.${other > 0 ? ` ${other.toLocaleString("fr-FR")} F réglés sur la facture de consultation.` : ""}${skipped ? ` ${skipped} médicament(s) non pris : rappel dans Relation client.` : ""}`, data: { invoiceId: invId, clientId: client.id } };
  });
