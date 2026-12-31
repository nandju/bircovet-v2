/**
 * Visite express de ferme (v139) : tout ou rien. Crée au besoin l'éleveur et sa ferme, sort le stock des soins de groupe,
 * remplit l'historique, vend les produits laissés, facture les actes et le transport, encaisse, fait l'ordonnance de groupe
 * et ouvre une visite dont le compte rendu se complète plus tard. Au cabinet : refusée hors connexion
 * (l'encaissement passe par le serveur), jamais mise en file.
 */
import { waitRows } from "../waiting";
import { phoneKey } from "../clientActivity";
import { headsText, WORK_LABEL, workName, type FarmWorkKind } from "../farmExpress";
import { farmTypeFromHerd, speciesOf } from "../farmProfile";
import { addDays, uid } from "../format";
import { can, roleIn } from "../permissions";
import type { DemoDB } from "../types";
import { audit, fail, must, produce, requireOnline, requireRole, today, type Service } from "./core";
import { counterSale, type CounterSaleInput } from "./counterSaleService";
import { createFarm } from "./farmsService";
import { createPrescriptionOrder } from "./prescriptionsService";
import { addMinimalClient } from "./quickRegisterService";
import { farmGroupTreatment } from "./vaccinationService";

export interface FarmWorkInput {
  kind: FarmWorkKind;
  /** Produit du stock, ou nom libre (apporté par l'éleveur). */
  productId?: string;
  label?: string;
  groups: { label: string; count: number; dose: number }[];
  unit: string;
  perUnit?: number;
  /** Flacons ouverts. 0 : reste d'un flacon déjà sorti du stock. */
  units: number;
  pricePerHead: number;
  route?: string;
  /** v141 : dans l'eau de boisson, sur plusieurs jours. `text` : ce qui est écrit au compte rendu. */
  water?: { days: number; text: string };
}
export interface FarmExpressInput {
  farmId?: string;
  /** Nouvelle ferme : l'éleveur (retrouvé par son téléphone), le lieu. */
  owner?: { name: string; phone: string; place?: string };
  species: string;
  count: number;
  lotId?: string;
  vetId: string;
  reason: string;
  ref?: string;
  works: FarmWorkInput[];
  acts: NonNullable<CounterSaleInput["acts"]>;
  products: { productId: string; qty: number; unitPrice: number; discountPct: number }[];
  /** Transport facturé au client (FCFA). */
  transport: number;
  rx?: { productId: string; molecule?: string; dose: string; note?: string; quantity: number; taken: number }[];
  rxNote?: string;
  payment: CounterSaleInput["payment"];
  taxIds?: string[];
  dueDate?: string;
  opKey: string;
}
type Out = { farmId: string; visitId: string; invoiceId: string; orderId?: string };

export const farmExpress: Service<FarmExpressInput, Out> = (db, ctx, input) => {
  for (const f of db.farms) for (const v of f.visits) if (v.express && db.invoices.some((i) => i.id === v.express!.invoiceId && i.notes.includes(`[${input.opKey}]`))) return { ok: true, db, message: "Visite déjà enregistrée.", data: { farmId: f.id, visitId: v.id, invoiceId: v.express.invoiceId, orderId: v.express.orderId } };
  const rx = (input.rx ?? []).filter((r) => r.productId || r.molecule?.trim());
  const species = speciesOf(input.species);
  const checked = produce(db, (d) => {
    requireOnline(ctx, "Visite express de ferme");
    requireRole(ctx, ["dg", "vet", "vet_consultant", "assistant"], "visite de ferme");
    if (!can(ctx.user.roleId, "exploitations", "update")) fail("Modification de l'exploitation non autorisée.");
    if (!input.species) fail("Choisissez l'espèce.");
    if (!Number.isSafeInteger(input.count) || input.count < 1) fail("Écrivez le nombre d'animaux.");
    if (!roleIn(must(d.users.find((u) => u.id === input.vetId), "Choisissez le vétérinaire.").roleId, ["dg", "vet"])) fail("Le responsable doit être un vétérinaire.");
    if (!input.works.length && !input.acts.length && !input.products.length) fail("Ajoutez au moins un soin, un acte ou un produit.");
    if (!Number.isSafeInteger(input.transport) || input.transport < 0) fail("Transport : montant invalide.");
    for (const w of input.works) {
      if (w.water && !(Number.isInteger(w.water.days) && w.water.days > 0 && w.water.days <= 60)) fail(`${WORK_LABEL[w.kind]} : vérifiez le nombre de jours dans l'eau.`);
      if (!Number.isFinite(w.pricePerHead) || w.pricePerHead < 0) fail(`${WORK_LABEL[w.kind]} : écrivez le prix par animal (0 si offert).`);
      if (!Number.isSafeInteger(w.units) || w.units < 0) fail(`${WORK_LABEL[w.kind]} : nombre de flacons invalide.`);
      if (w.groups.some((g) => !Number.isSafeInteger(g.count) || g.count < 1)) fail(`${WORK_LABEL[w.kind]} : nombre d'animaux invalide.`);
      if (w.productId && !d.products.some((p) => p.id === w.productId)) fail("Produit introuvable.");
    }
    if (rx.length && !roleIn(ctx.user.roleId, ["dg", "vet"])) fail("Seul un vétérinaire peut écrire l'ordonnance.");
    for (const r of rx) {
      if (!r.dose.trim()) fail("Écrivez la posologie de chaque médicament de l'ordonnance, ou retirez-le de l'ordonnance.");
      if (!(r.quantity > 0) || r.taken > r.quantity) fail("Ordonnance : vérifiez les quantités.");
      if (r.productId && r.taken !== input.products.filter((p) => p.productId === r.productId).reduce((s, p) => s + p.qty, 0)) fail("La quantité laissée doit être celle du panier.");
    }
  });
  if (!checked.ok) return checked;

  // 1. La ferme : connue, ou créée avec le minimum.
  let cur: DemoDB = db, farmId = input.farmId;
  if (!farmId) {
    const o = input.owner;
    if (!o?.name.trim() && !db.clients.some((c) => !c.isWalkIn && phoneKey(c.phone) === phoneKey(o?.phone ?? ""))) return { ok: false, error: "Écrivez le nom et le téléphone de l'éleveur." };
    let clientId = "";
    const c = produce(cur, (d) => {
      const known = d.clients.find((x) => !x.isWalkIn && x.status === "actif" && phoneKey(x.phone) === phoneKey(o!.phone) && phoneKey(o!.phone).length >= 8);
      const client = known ?? addMinimalClient(d, ctx, { name: o!.name, phone: o!.phone, city: o!.place });
      if (client.segment === "standard") client.segment = "eleveur";
      clientId = client.id;
    });
    if (!c.ok) return c;
    cur = c.db;
    const who = cur.clients.find((x) => x.id === clientId)!;
    const f = createFarm(cur, ctx, { name: `Ferme de ${who.name}`, clientId, type: farmTypeFromHerd([species]), location: o!.place?.trim() || who.city || "", region: "", gps: "", access: "", managerName: who.name, managerPhone: who.phone, status: "actif", herd: [{ species, count: input.count }] });
    if (!f.ok) return f;
    cur = f.db;
    farmId = f.data!;
  }
  const farm0 = cur.farms.find((x) => x.id === farmId && x.status === "actif");
  if (!farm0) return { ok: false, error: "Exploitation introuvable ou inactive." };
  const lot = input.lotId ? farm0.lots.find((l) => l.id === input.lotId) : undefined;
  if (input.lotId && !lot) return { ok: false, error: "Bande ou lot introuvable." };

  // 2. Soins de groupe : stock et historique de la ferme.
  const day = today(ctx), done: string[] = [], acts: NonNullable<CounterSaleInput["acts"]> = [];
  const lastDay = (w: FarmWorkInput) => (w.water && w.water.days > 1 ? addDays(day, w.water.days - 1) : undefined);
  for (const [k, w] of input.works.entries()) {
    const p = cur.products.find((x) => x.id === w.productId), leftover = !!p && w.units === 0, name = p?.brandName ?? p?.name ?? w.label?.trim() ?? "";
    const r = farmGroupTreatment(cur, ctx, {
      farmId, kind: w.kind, species, productId: p && !leftover ? p.id : undefined, productLabel: p && !leftover ? undefined : name,
      groups: w.groups.map((g) => ({ ...g, label: g.label.trim() || species, lotId: lot?.id })), doseUnit: w.unit, perUnit: w.perUnit && w.perUnit > 0 ? w.perUnit : undefined, units: w.units || undefined,
      date: day, route: w.route, note: [w.water?.text, leftover && "reste d'un flacon déjà ouvert"].filter(Boolean).join(" · ") || undefined, remember: true, opKey: `${input.opKey}-w${k}`,
    });
    if (!r.ok) return r;
    cur = r.db;
    const heads = w.groups.reduce((s, g) => s + g.count, 0), qty = Math.round(w.groups.reduce((s, g) => s + g.count * g.dose, 0) * 100) / 100;
    if (p) {
      const m = produce(cur, (d) => {
        const it = d.farms.find((x) => x.id === farmId)!.interventions![0]!;
        it.productId = p.id;
        const lost = w.kind === "vaccination" && w.unit === "dose" && w.perUnit && w.units ? w.units * w.perUnit - qty : 0;
        if (lost > 0) it.wastedDoses = lost;
      });
      if (!m.ok) return m;
      cur = m.db;
    }
    const label = workName(w.kind, name), unit = (n: number) => (w.unit === "dose" && n > 1 ? "doses" : w.unit);
    done.push(w.water ? `${label} : ${headsText(heads, species)}, ${w.water.text}` : `${label} : ${headsText(heads, species)}, ${w.groups.map((g) => `${w.groups.length > 1 ? `${g.label || species} ${g.count} × ` : ""}${String(g.dose).replace(".", ",")} ${unit(g.dose)}`).join(" ; ")} par animal`);
    if (w.pricePerHead > 0) acts.push({ label: `${label} (${species.toLowerCase()})`, qty: heads, unitPrice: Math.round(w.pricePerHead), givenProductId: p?.id, givenUntil: lastDay(w) });
  }
  acts.push(...input.acts);
  if (input.transport > 0) acts.push({ label: "Transport", qty: 1, unitPrice: input.transport });

  // 3. Facture, stock des produits laissés, encaissement.
  const s = counterSale(cur, ctx, {
    clientId: farm0.clientId, lines: input.products, acts, payment: input.payment, taxIds: input.taxIds, dueDate: input.dueDate, species, purpose: input.reason, opKey: input.opKey,
    target: { farmId, lotId: lot?.id, species: lot?.species ?? species, group: lot?.name ?? "", problem: input.reason.trim() || "Visite de ferme", count: input.count, present: true },
  });
  if (!s.ok) return s;
  cur = s.db;
  const invoiceId = s.data!.invoiceId;

  // 4. Ordonnance de groupe, avec les délais d'attente de tout ce qui a été donné ou laissé.
  const line = (r: { name: string; text: string }) => `${r.name} : ${r.text}`;
  const given = waitRows(cur, input.works.map((w) => ({ productId: w.productId, givenOn: lastDay(w) ?? day })), species).map(line);
  const waits = [...given, ...waitRows(cur, input.products.map((p) => ({ productId: p.productId })), species).map(line)];
  let orderId: string | undefined;
  if (rx.length) {
    const o = createPrescriptionOrder(cur, ctx, {
      patientId: "", rural: { clientId: farm0.clientId, species, count: input.count, mark: lot?.name ?? "" }, vetId: input.vetId,
      note: [input.rxNote?.trim(), given.length ? `Donné ce jour par le vétérinaire. Délai d'attente : ${given.join(". ")}.` : ""].filter(Boolean).join("\n"),
      lines: rx.map((r) => ({ productId: r.productId, molecule: r.molecule, external: !r.productId || undefined, quantity: r.quantity, dose: r.dose.trim(), form: "", route: "", frequency: "", duration: "", instructions: r.note?.trim() ?? "" })),
    });
    if (!o.ok) return o;
    orderId = o.data;
    const m = produce(o.db, (d) => {
      const f = d.farms.find((x) => x.id === farmId)!;
      for (const row of d.prescriptions.filter((x) => x.orderId === orderId)) {
        row.rural = { ...row.rural!, farmId, lotId: lot?.id, target: `${f.name} · ${lot ? `Bande · ${lot.name}` : `Cheptel ${species}`}`, linkedAt: ctx.now, linkedBy: ctx.user.id };
        const taken = rx[(row.lineNo ?? 1) - 1]!.taken;
        if (row.external) continue;
        row.validatedById = ctx.user.id;
        // Produit laissé sur place : déjà sorti par la vente, donc remis. Le reste pourra être servi plus tard.
        if (taken > 0) { row.saleInvoiceId = invoiceId; row.deliveries = [{ id: uid("dl"), date: ctx.now, qty: taken, allocations: [], userId: ctx.user.id, movementIds: [], opKey: `sale-${invoiceId}-${row.id}`, kind: "delivrance" }]; }
        row.status = taken >= row.quantity ? "delivree" : taken > 0 ? "partiellement_delivree" : "validee";
      }
    });
    if (!m.ok) return m;
    cur = m.db;
  }

  // 5. La visite, à compléter plus tard.
  const visitId = uid("vis");
  const names = (ids: string[]) => ids.map((id) => { const p = cur.products.find((x) => x.id === id); return p?.brandName ?? p?.name ?? ""; });
  const report = [
    ...(done.length || input.acts.length ? [`Soins et actes réalisés\n${[...done, ...input.acts.map((a) => `${a.label}${a.qty > 1 ? ` × ${a.qty}` : ""}`)].join("\n")}`] : []),
    ...(input.products.length ? [`Produits laissés\n${names(input.products.map((p) => p.productId)).map((n, i) => `${n} × ${input.products[i]!.qty}`).join("\n")}`] : []),
    ...(waits.length ? [`Délais d'attente\n${waits.join("\n")}`] : []),
  ].join("\n\n");
  const v = produce(cur, (d) => {
    const f = d.farms.find((x) => x.id === farmId)!;
    f.visits.unshift({ id: visitId, date: day, vetId: input.vetId, teamIds: [...new Set([input.vetId, ctx.user.id])], lotId: lot?.id, examined: input.count, purpose: input.reason.trim() || "Visite de ferme", report, express: { invoiceId, orderId, ref: input.ref?.trim() || undefined, todo: true } });
    audit(d, ctx, { module: "Exploitations", action: "Visite express", target: f.code, newValue: s.message });
  });
  if (!v.ok) return v;
  return { ok: true, db: v.db, message: `${s.message ?? "Visite enregistrée."} Le compte rendu est à compléter plus tard.`, data: { farmId, visitId, invoiceId, orderId } };
};

/** Compléter la visite : anamnèse, constats, conseils. Les soins déjà notés restent tels quels. */
export const completeFarmVisit: Service<{ farmId: string; visitId: string; anamnesis: string; findings: string; diagnosis: string; advice: string; finished: boolean }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "vet_consultant", "assistant"], "compte rendu de visite");
    if (!can(ctx.user.roleId, "exploitations", "update")) fail("Modification de l'exploitation non autorisée.");
    const f = must(d.farms.find((x) => x.id === input.farmId), "Exploitation introuvable.");
    const v = must(f.visits.find((x) => x.id === input.visitId), "Visite introuvable.");
    if (!v.express) fail("Cette visite ne vient pas d'une visite express.");
    const parts: [string, string][] = [["Anamnèse", input.anamnesis], ["Constats", input.findings], ["Diagnostic", input.diagnosis], ["Conseils", input.advice]];
    const text = parts.filter(([, x]) => x.trim());
    const titles = new Set(parts.map(([t]) => t));
    // Une nouvelle saisie remplace les rubriques écrites avant ; les soins et les délais ne bougent pas.
    const kept = v.report.split("\n\n").filter((b) => !titles.has(b.split("\n")[0]!));
    v.report = [...text.map(([t, x]) => `${t}\n${x.trim().replace(/\n{2,}/g, "\n")}`), ...kept].join("\n\n");
    v.express.todo = !input.finished;
    audit(d, ctx, { module: "Exploitations", action: "Compte rendu de visite", target: f.code });
    return { message: input.finished ? "Compte rendu terminé." : "Compte rendu gardé, à finir plus tard." };
  });
