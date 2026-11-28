/**
 * Paiements en ligne : on simule le client qui paie, l'intégrateur en panne, les webhooks falsifiés ou rejoués,
 * et on vérifie que l'argent est constaté une seule fois, au bon endroit, sans jamais bloquer le reste.
 */
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { signToken } from "../src/core/auth.ts";
import { pgliteDb, type Db } from "../src/core/db.ts";
import { createKernel, type Kernel } from "../src/core/kernel.ts";
import type { Role } from "../src/core/module.ts";
import { MODULES } from "../src/modules/index.ts";
import { configurePayments, simulatedProvider as sim } from "../src/modules/paiements.ts";

const SECRET = "test-secret";
const A = "clinique-A";
const B = "clinique-B";
const ED = "editeur";
const WEBHOOK_A = "whsec-clinique-A";
const WEBHOOK_ED = "whsec-editeur";

let db: Db;
let k: Kernel;
let clock = Date.now();
let keyN = 0;

const tok = (clinicId: string, role: Role) => `Bearer ${signToken({ clinicId, role, userId: `u-${role}` }, SECRET)}`;
async function call(method: "GET" | "POST", url: string, o: { clinic?: string; role?: Role; body?: unknown; idem?: boolean } = {}) {
  const res = await k.app.inject({ method, url, headers: { authorization: tok(o.clinic ?? A, o.role ?? "dg"), ...(o.idem ? { "idempotency-key": `k${++keyN}` } : {}) }, payload: o.body as object });
  return { status: res.statusCode, body: res.json() as Record<string, unknown> & { error?: string } };
}
/** Fait tourner la file d'envois jusqu'à ce qu'elle soit vide (en avançant l'horloge pour les réessais). */
async function drain(rounds = 8) {
  for (let i = 0; i < rounds; i++) {
    clock += 10 * 60_000;
    const r = await k.runOutboxOnce(new Date(clock));
    if (!r.done && !r.retried && !r.failed && !r.waiting) return;
  }
}
async function webhook(reference: string, secret: string, claimed: "paye" | "en_attente" = "paye") {
  const w = sim.webhook(reference, secret, claimed);
  const res = await k.app.inject({ method: "POST", url: "/api/paiements/webhook/simule", headers: w.headers, payload: w.raw });
  return { status: res.statusCode, body: res.json() as Record<string, unknown> };
}
const setModule = (id: string, enabled: boolean) => k.app.inject({ method: "POST", url: `/admin/modules/${id}`, headers: { authorization: tok(A, "dg") }, payload: { enabled } });

async function sale(clinic: string, price: number, qty = 1) {
  const p = await call("POST", "/api/stock/produits", { clinic, body: { code: `P${++keyN}`, name: "Vermifuge", category: "medicament", salePrice: price } });
  await call("POST", "/api/stock/entrees", { clinic, idem: true, body: { lines: [{ productId: p.body.id, lotRef: "L", expiryDate: "2030-01-31", qty: 10 }] } });
  const v = await call("POST", "/api/facturation/ventes-comptoir", { clinic, idem: true, body: { lines: [{ productId: p.body.id, qty }] } });
  assert.equal(v.status, 200, JSON.stringify(v.body));
  return v.body as { id: string; code: string; total: number };
}
async function link(invoiceId: string, extra: Record<string, unknown> = {}) {
  const l = await call("POST", "/api/paiements/liens", { role: "accueil", idem: true, body: { invoiceId, phone: "+2250700000000", ...extra } });
  assert.equal(l.status, 200, JSON.stringify(l.body));
  return l.body as { id: string; reference: string };
}
const intent = async (id: string, clinic = A) => (await call("GET", `/api/paiements/demandes/${id}`, { clinic })).body as Record<string, unknown>;
const invoice = async (id: string) => (await call("GET", `/api/facturation/factures/${id}`)).body as { status: string; payments: { amount: number; fee: number; method: string }[] };

before(async () => {
  configurePayments({ secret: SECRET, publicUrl: "https://api.cliva.test" });
  db = await pgliteDb();
  k = await createKernel({ db, modules: MODULES, secret: SECRET, flagTtlMs: 0 });
  assert.equal((await call("POST", "/api/paiements/comptes", { body: { provider: "simule", apiKey: "cle-A-1234", webhookSecret: WEBHOOK_A } })).status, 200);
});
after(async () => {
  await k.stop();
  await db.close();
});
beforeEach(() => {
  sim.down = false;
  k.breaker("paiement:simule").state = "ferme";
  k.breaker("paiement:simule").failures = 0;
});

describe("Circuit clinique : le client paie sa facture par Mobile Money", () => {
  it("lien créé, client payé, webhook signé : la facture est réglée, les frais notés à part", async () => {
    const inv = await sale(A, 15000);
    const l = await link(inv.id);
    assert.equal((await intent(l.id)).status, "creation");
    await drain();
    const i = await intent(l.id);
    assert.equal(i.status, "en_attente");
    assert.match(String(i.checkout_url), /paiement\.simule/);
    sim.pay(l.reference);
    assert.equal((await webhook(l.reference, WEBHOOK_A)).status, 200);
    await drain();
    const f = await invoice(inv.id);
    assert.equal(f.status, "payee");
    assert.equal(f.payments.length, 1);
    assert.equal(f.payments[0]!.amount, 15000, "le montant encaissé est enregistré en entier");
    assert.equal(f.payments[0]!.fee, 300, "les frais de l'intégrateur sont notés à part (dépense)");
    assert.equal((await intent(l.id)).status, "paye");
  });

  it("les identifiants marchands sont chiffrés en base et jamais renvoyés en clair", async () => {
    const row = await db.query<{ api_key_enc: string }>("SELECT api_key_enc FROM payment_accounts WHERE clinic_id = $1", [A]);
    assert.ok(!row[0]!.api_key_enc.includes("cle-A-1234"));
    const list = await call("GET", "/api/paiements/comptes");
    assert.ok(!JSON.stringify(list.body).includes("cle-A-1234"));
    assert.match(JSON.stringify(list.body), /••••1234/);
  });

  it("un webhook mal signé est refusé et journalisé ; rien n'est appliqué", async () => {
    const inv = await sale(A, 5000);
    const l = await link(inv.id);
    await drain();
    sim.pay(l.reference);
    const r = await webhook(l.reference, "faux-secret");
    assert.equal(r.status, 401);
    await drain();
    assert.notEqual((await invoice(inv.id)).status, "payee");
    const ev = await db.query<{ signature_ok: boolean }>("SELECT signature_ok FROM payment_events WHERE reference = $1", [l.reference]);
    assert.deepEqual(ev.map((e) => e.signature_ok), [false]);
  });

  it("un webhook qui prétend « payé » alors que l'intégrateur dit « en attente » n'est pas cru", async () => {
    const inv = await sale(A, 7000);
    const l = await link(inv.id);
    await drain();
    // Signature valide (ex. secret volé) mais le client n'a pas payé : la vérification auprès de l'intégrateur fait foi.
    assert.equal((await webhook(l.reference, WEBHOOK_A, "paye")).status, 200);
    await drain();
    assert.equal((await intent(l.id)).status, "en_attente");
    assert.equal((await invoice(inv.id)).payments.length, 0);
  });

  it("le même webhook reçu trois fois : un seul paiement", async () => {
    const inv = await sale(A, 9000);
    const l = await link(inv.id);
    await drain();
    sim.pay(l.reference);
    for (let i = 0; i < 3; i++) await webhook(l.reference, WEBHOOK_A);
    await drain();
    assert.equal((await invoice(inv.id)).payments.length, 1);
  });

  it("intégrateur en panne : la vente au comptoir passe, le lien attend ; à la reprise il est créé", async () => {
    sim.down = true;
    const inv = await sale(A, 4000);
    const l = await link(inv.id);
    await drain(3);
    assert.equal((await intent(l.id)).status, "creation");
    assert.equal(k.breaker("paiement:simule").state, "ouvert");
    // Les autres modules ne sont pas touchés.
    assert.equal((await sale(A, 1000)).total, 1000);
    sim.down = false;
    k.breaker("paiement:simule").openedAt = 0;
    await drain();
    assert.equal((await intent(l.id)).status, "en_attente");
  });

  it("Facturation coupée au moment du paiement : la confirmation attend, puis s'applique (rien n'est perdu)", async () => {
    const inv = await sale(A, 6000);
    const l = await link(inv.id);
    await drain();
    sim.pay(l.reference);
    await setModule("facturation", false);
    await webhook(l.reference, WEBHOOK_A);
    await drain(3);
    const row = await db.query<{ attempts: number; status: string }>("SELECT attempts, status FROM outbox WHERE topic = 'paiements.verifier' AND payload->>'reference' = $1", [l.reference]);
    assert.deepEqual(row[0], { attempts: 0, status: "attente" }, "aucun essai consommé");
    await setModule("facturation", true);
    clock += 3600_000;
    await drain();
    assert.equal((await invoice(inv.id)).status, "payee");
  });

  it("webhook jamais reçu : le rapprochement constate quand même le paiement", async () => {
    const inv = await sale(A, 3000);
    const l = await link(inv.id);
    await drain();
    sim.pay(l.reference);
    const r = await call("POST", "/api/paiements/rapprochement");
    assert.ok(Number(r.body.verifications) >= 1);
    await drain();
    assert.equal((await invoice(inv.id)).status, "payee");
  });

  it("paiement partiel puis solde : deux liens, facture réglée à la fin", async () => {
    const inv = await sale(A, 10000);
    const l1 = await link(inv.id, { amount: 4000 });
    await drain();
    sim.pay(l1.reference);
    await webhook(l1.reference, WEBHOOK_A);
    await drain();
    assert.notEqual((await invoice(inv.id)).status, "payee");
    const over = await call("POST", "/api/paiements/liens", { role: "accueil", idem: true, body: { invoiceId: inv.id, amount: 7000 } });
    assert.equal(over.status, 400, "on ne peut pas demander plus que le reste à payer");
    const l2 = await link(inv.id);
    await drain();
    sim.pay(l2.reference);
    await webhook(l2.reference, WEBHOOK_A);
    await drain();
    const f = await invoice(inv.id);
    assert.equal(f.status, "payee");
    assert.equal(f.payments.reduce((s, p) => s + p.amount, 0), 10000);
  });

  it("sans compte de paiement configuré : message clair, la clinique encaisse autrement", async () => {
    const inv = await sale(B, 2000);
    const r = await call("POST", "/api/paiements/liens", { clinic: B, role: "accueil", idem: true, body: { invoiceId: inv.id } });
    assert.equal(r.status, 400);
    assert.match(r.body.error!, /Aucun compte de paiement/);
  });

  it("une clinique ne voit pas les demandes de paiement d'une autre", async () => {
    const inv = await sale(A, 2500);
    const l = await link(inv.id);
    assert.equal((await call("GET", `/api/paiements/demandes/${l.id}`, { clinic: B })).status, 404);
  });

  it("une facture déjà réglée ne peut plus recevoir de lien", async () => {
    const inv = await sale(A, 1500);
    const l = await link(inv.id);
    await drain();
    sim.pay(l.reference);
    await webhook(l.reference, WEBHOOK_A);
    await drain();
    const r = await call("POST", "/api/paiements/liens", { role: "accueil", idem: true, body: { invoiceId: inv.id } });
    assert.equal(r.status, 400);
    assert.match(r.body.error!, /déjà réglée/);
  });
});

describe("Circuit éditeur : les cabinets paient leur licence et leur maintenance", () => {
  const today = () => new Date(clock).toISOString().slice(0, 10);

  before(async () => {
    assert.equal((await call("POST", "/api/paiements/comptes", { clinic: ED, role: "editeur", body: { provider: "simule", apiKey: "cle-editeur-9999", webhookSecret: WEBHOOK_ED } })).status, 200);
    const c = await call("POST", "/api/plateforme/cliniques", { clinic: ED, role: "editeur", body: { id: A, name: "Clinique A", licencePrice: 300000, maintenanceAmount: 25000, period: "mensuel", paidUntil: today(), contactPhone: "+2250700000001" } });
    assert.equal(c.status, 200, JSON.stringify(c.body));
    await drain();
  });

  it("le DG du cabinet demande un lien, paie : sa couverture est prolongée d'un mois, des deux côtés", async () => {
    const before = (await call("GET", "/api/plateforme/ma-licence")).body;
    assert.equal(before.state, "a_renouveler");
    assert.equal((await call("POST", "/api/plateforme/payer", { idem: true, body: { periods: 1 } })).status, 200);
    await drain();
    const pending = (await call("GET", "/api/plateforme/ma-licence")).body;
    assert.match(String(pending.pending_url), /paiement\.simule/);
    assert.equal(pending.pending_amount, 25000);
    const ref = String(pending.pending_url).split("/").pop()!;
    sim.pay(ref);
    assert.equal((await webhook(ref, WEBHOOK_ED)).status, 200);
    await drain();
    const afterPay = (await call("GET", "/api/plateforme/ma-licence")).body;
    assert.equal(afterPay.state, "a_jour");
    assert.equal(afterPay.pending_url, null);
    const list = (await call("GET", "/api/plateforme/cliniques", { clinic: ED, role: "editeur" })).body as unknown as { id: string; paid_until: string; state: string }[];
    assert.equal(list.find((c) => c.id === A)!.state, "a_jour");
    const syn = (await call("GET", "/api/plateforme/synthese", { clinic: ED, role: "editeur" })).body;
    assert.equal(syn.maintenance, 25000);
    assert.equal(syn.fraisIntegrateur, 500);
    // L'argent du cabinet est allé sur le compte de l'éditeur, pas dans la facturation de la clinique.
    const n = await db.tx((sql) => sql.query<{ n: number }>("SELECT count(*)::int AS n FROM invoice_payments WHERE reference = $1", [ref]), { clinicId: A });
    assert.equal(n[0]!.n, 0);
  });

  it("paiement de licence reçu par virement, saisi à la main : le reste à encaisser baisse", async () => {
    const r = await call("POST", "/api/plateforme/paiements", { clinic: ED, role: "editeur", idem: true, body: { clinicId: A, kind: "licence", amount: 100000, method: "virement", reference: "VIR-001" } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const syn = (await call("GET", "/api/plateforme/synthese", { clinic: ED, role: "editeur" })).body;
    assert.equal(syn.licences, 100000);
    assert.equal(syn.resteLicences, 200000);
  });

  it("rappels : un lien est préparé pour chaque échéance proche, une seule fois par semaine", async () => {
    await call("POST", "/api/plateforme/cliniques", { clinic: ED, role: "editeur", body: { id: "clinique-C", name: "Clinique C", maintenanceAmount: 20000, period: "mensuel", paidUntil: today(), contactPhone: "+2250700000003" } });
    const r1 = await call("POST", "/api/plateforme/rappels", { clinic: ED, role: "editeur", body: { jours: 15 } });
    assert.equal(r1.body.liens, 1);
    const r2 = await call("POST", "/api/plateforme/rappels", { clinic: ED, role: "editeur", body: { jours: 15 } });
    assert.equal(r2.body.liens, 0);
    await drain();
    const notif = await db.query("SELECT 1 FROM outbox WHERE topic = 'notifications.dg' AND clinic_id = 'clinique-C'");
    assert.equal(notif.length, 1, "le DG du cabinet est prévenu avec le lien");
  });

  it("cloisonnement : un cabinet n'accède pas à l'espace éditeur, l'éditeur ne lit pas les factures des cabinets", async () => {
    assert.equal((await call("GET", "/api/plateforme/cliniques")).status, 403);
    assert.equal((await call("GET", "/api/plateforme/synthese", { role: "comptable" })).status, 403);
    const inv = await sale(A, 1200);
    assert.equal((await call("GET", `/api/facturation/factures/${inv.id}`, { clinic: ED, role: "editeur" })).status, 404);
  });

  it("module Licences coupé : les cabinets continuent de vendre et d'encaisser normalement", async () => {
    await setModule("plateforme", false);
    assert.equal((await call("GET", "/api/plateforme/ma-licence")).status, 503);
    const inv = await sale(A, 2000);
    const l = await link(inv.id);
    await drain();
    sim.pay(l.reference);
    await webhook(l.reference, WEBHOOK_A);
    await drain();
    assert.equal((await invoice(inv.id)).status, "payee");
    await setModule("plateforme", true);
  });
});
