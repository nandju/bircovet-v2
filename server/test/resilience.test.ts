/**
 * Tests de résilience : on provoque des pannes et on vérifie que le reste de Cliva continue.
 * Base PostgreSQL réelle en mémoire (PGlite), serveur Fastify interrogé sans réseau (inject).
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { signToken } from "../src/core/auth.ts";
import { pgliteDb, type Db } from "../src/core/db.ts";
import { createKernel, type Kernel } from "../src/core/kernel.ts";
import type { ModuleDef } from "../src/core/module.ts";
import { MODULES } from "../src/modules/index.ts";
import { setFneClient, simulatedFne } from "../src/modules/fne.ts";

const SECRET = "test-secret";
const tok = (clinicId: string, role: "dg" | "accueil" | "vet" = "dg", userId = "u1") => `Bearer ${signToken({ clinicId, role, userId }, SECRET)}`;

/** Module volontairement bogué : son initialisation plante. */
const brokenAtStart: ModuleDef = {
  id: "agenda",
  label: "Agenda",
  init: async () => {
    throw new Error("bug au démarrage de l'agenda");
  },
  routes: (r) => r.get("/rdv", async () => []),
};
/** Module dont la migration SQL est fausse. */
const badMigration: ModuleDef = { id: "missions", label: "Missions", migrations: [{ name: "001", sql: "CREATE TABLE missions (id text PRIMARY KEY, oops)" }], routes: (r) => r.get("/", async () => []) };
/** Module dont une route a un bug. */
const buggy: ModuleDef = {
  id: "statistiques",
  label: "Statistiques",
  autoTrip: { errors: 3, windowMs: 60_000 },
  routes: (r) => {
    r.get("/plante", async () => {
      const x = undefined as unknown as { y: number };
      return x.y; // TypeError
    });
    r.get("/ok", async () => ({ ok: true }));
  },
};

let db: Db;
let k: Kernel;
const A = "clinique-A";
const B = "clinique-B";

async function call(method: "GET" | "POST", url: string, opts: { clinic?: string; role?: "dg" | "accueil" | "vet"; body?: unknown; key?: string } = {}) {
  const res = await k.app.inject({ method, url, headers: { authorization: tok(opts.clinic ?? A, opts.role ?? "dg"), ...(opts.key ? { "idempotency-key": opts.key } : {}) }, payload: opts.body as object });
  return { status: res.statusCode, body: res.json() as Record<string, unknown> & { error?: string }, headers: res.headers };
}

async function product(clinic: string, code: string, category = "medicament", price = 1000) {
  const p = await call("POST", "/api/stock/produits", { clinic, body: { code, name: `Produit ${code}`, category, salePrice: price, purchasePrice: price / 2 } });
  assert.equal(p.status, 200, JSON.stringify(p.body));
  return p.body.id as string;
}

before(async () => {
  db = await pgliteDb();
  k = await createKernel({ db, modules: [...MODULES, brokenAtStart, badMigration, buggy], secret: SECRET, flagTtlMs: 0 });
});
after(async () => {
  await k.stop();
  await db.close();
});

describe("Démarrage", () => {
  it("un module qui plante au démarrage n'empêche pas le serveur de démarrer", async () => {
    assert.equal(k.modules.get("agenda")!.state, "echec_demarrage");
    assert.equal(k.modules.get("missions")!.state, "echec_demarrage");
    assert.equal(k.modules.get("stock")!.state, "actif");
    const r = await call("GET", "/api/agenda/rdv");
    assert.equal(r.status, 503);
    assert.match(r.body.error!, /les autres modules fonctionnent/);
    assert.equal((await call("GET", "/api/stock/produits")).status, 200);
  });

  it("une migration fausse est annulée entièrement (pas de table à moitié créée)", async () => {
    const t = await db.query("SELECT to_regclass('missions') AS t");
    assert.equal(t[0]!.t, null);
  });

  it("un module vital en échec empêche le démarrage (on ne tourne pas sans lui)", async () => {
    const db2 = await pgliteDb();
    await assert.rejects(createKernel({ db: db2, modules: [{ ...brokenAtStart, critical: true }], secret: SECRET }), /Module vital/);
    await db2.close();
  });
});

describe("Erreurs dans une route", () => {
  it("un bug renvoie 500 avec une référence d'incident ; les autres modules répondent", async () => {
    const r = await call("GET", "/api/statistiques/plante");
    assert.equal(r.status, 500);
    assert.equal(r.body.code, "INCIDENT");
    const inc = await db.query("SELECT module, kind FROM incidents WHERE id = $1", [r.body.incidentId]);
    assert.deepEqual(inc[0], { module: "statistiques", kind: "requete" });
    assert.equal((await call("GET", "/api/statistiques/ok")).status, 200);
    assert.equal((await call("GET", "/api/stock/produits")).status, 200);
  });

  it("un module qui enchaîne les erreurs est coupé automatiquement, les autres non", async () => {
    await call("GET", "/api/statistiques/plante");
    await call("GET", "/api/statistiques/plante");
    const r = await call("GET", "/api/statistiques/ok");
    assert.equal(r.status, 503);
    assert.match(r.body.error!, /coupé/);
    assert.equal((await call("GET", "/api/stock/produits")).status, 200);
    const h = await k.app.inject({ method: "GET", url: "/health/modules" });
    const mods = (h.json() as { status: string; modules: { id: string; state: string }[] }).modules;
    assert.equal(mods.find((m) => m.id === "statistiques")!.state, "coupe");
    assert.equal(mods.find((m) => m.id === "stock")!.state, "ok");
  });

  it("une erreur au milieu d'une opération annule tout ce qu'elle avait écrit", async () => {
    const p = await product(A, "ANN-1");
    await call("POST", "/api/stock/entrees", { key: "e-ann", body: { lines: [{ productId: p, lotRef: "L1", expiryDate: "2030-01-31", qty: 5 }] } });
    // 2e ligne invalide : la 1re (valide) ne doit pas rester enregistrée
    const r = await call("POST", "/api/stock/entrees", { key: "e-ann-2", body: { lines: [{ productId: p, lotRef: "L1", expiryDate: "2030-01-31", qty: 3 }, { productId: p, lotRef: "L2", expiryDate: "", qty: 2 }] } });
    assert.equal(r.status, 400);
    const stock = (await call("GET", "/api/stock/produits")).body as unknown as { id: string; stock: number }[];
    assert.equal(stock.find((x) => x.id === p)!.stock, 5);
  });
});

describe("Interrupteurs", () => {
  it("le DG coupe un module à chaud ; il répond 503, le reste continue ; puis il le rétablit", async () => {
    const off = await k.app.inject({ method: "POST", url: "/admin/modules/rapports", headers: { authorization: tok(A) }, payload: { enabled: false, reason: "correction en cours" } });
    assert.equal(off.statusCode, 200);
    const r = await call("GET", "/api/rapports/ventes-du-jour");
    assert.equal(r.status, 503);
    assert.match(r.body.error!, /correction en cours/);
    assert.equal((await call("GET", "/api/stock/produits")).status, 200);
    await k.app.inject({ method: "POST", url: "/admin/modules/rapports", headers: { authorization: tok(A) }, payload: { enabled: true } });
    assert.equal((await call("GET", "/api/rapports/ventes-du-jour")).status, 200);
  });

  it("seul le DG peut couper un module", async () => {
    const r = await k.app.inject({ method: "POST", url: "/admin/modules/rapports", headers: { authorization: tok(A, "accueil") }, payload: { enabled: false } });
    assert.equal(r.statusCode, 403);
  });

  it("une dépendance forte coupée : la vente est refusée proprement, rien n'est écrit", async () => {
    const p = await product(A, "DEP-1");
    await call("POST", "/api/stock/entrees", { key: "e-dep", body: { lines: [{ productId: p, lotRef: "D1", expiryDate: "2030-01-31", qty: 4 }] } });
    await k.app.inject({ method: "POST", url: "/admin/modules/stock", headers: { authorization: tok(A) }, payload: { enabled: false, reason: "test" } });
    const r = await call("POST", "/api/facturation/ventes-comptoir", { key: "v-dep", body: { lines: [{ productId: p, qty: 1 }] } });
    assert.equal(r.status, 503);
    assert.equal(r.body.module, "facturation");
    await k.app.inject({ method: "POST", url: "/admin/modules/stock", headers: { authorization: tok(A) }, payload: { enabled: true } });
    const inv = await db.query("SELECT count(*)::int AS n FROM invoices");
    assert.equal(inv[0]!.n, 0);
  });
});

describe("Services extérieurs (FNE) : la vente ne dépend jamais d'eux", () => {
  it("FNE en panne : la vente passe, la transmission attend ; le disjoncteur s'ouvre ; à la reprise, tout part", async () => {
    let calls = 0;
    setFneClient({
      async submit() {
        calls++;
        throw new Error("FNE injoignable");
      },
    });
    const p = await product(A, "FNE-1", "medicament", 2500);
    await call("POST", "/api/stock/entrees", { key: "e-fne", body: { lines: [{ productId: p, lotRef: "F1", expiryDate: "2030-01-31", qty: 10 }] } });
    const ids: string[] = [];
    for (let i = 0; i < 4; i++) {
      const v = await call("POST", "/api/facturation/ventes-comptoir", { key: `v-fne-${i}`, body: { lines: [{ productId: p, qty: 1 }] } });
      assert.equal(v.status, 200, JSON.stringify(v.body));
      assert.equal(v.body.fne, "a_transmettre");
      ids.push(v.body.id as string);
    }
    const t0 = new Date();
    const r1 = await k.runOutboxOnce(t0);
    assert.equal(r1.done, 0);
    assert.equal(k.breaker("fne").state, "ouvert");
    assert.equal(calls, 3, "après 3 échecs, on n'appelle plus la FNE (disjoncteur)");
    // La FNE revient ; après le délai du disjoncteur, tout est transmis.
    setFneClient(simulatedFne);
    const later = new Date(t0.getTime() + 2 * 3600_000);
    k.breaker("fne").openedAt = 0;
    const r2 = await k.runOutboxOnce(later);
    assert.ok(r2.done >= 4, JSON.stringify(r2));
    const f = await call("GET", `/api/facturation/factures/${ids[0]}`);
    assert.equal(f.body.fne_status, "certifiee");
    assert.match(String(f.body.fne_number), /^FNE-SIM-FAC-/);
  });

  it("module FNE coupé : les envois attendent sans perdre d'essai", async () => {
    const p = await product(A, "FNE-2");
    await call("POST", "/api/stock/entrees", { key: "e-fne2", body: { lines: [{ productId: p, lotRef: "F2", expiryDate: "2030-01-31", qty: 2 }] } });
    await k.app.inject({ method: "POST", url: "/admin/modules/fne", headers: { authorization: tok(A) }, payload: { enabled: false } });
    const v = await call("POST", "/api/facturation/ventes-comptoir", { key: "v-fne2", body: { lines: [{ productId: p, qty: 1 }] } });
    assert.equal(v.status, 200);
    const r = await k.runOutboxOnce(new Date(Date.now() + 10 * 3600_000));
    assert.ok(r.waiting >= 1);
    const row = await db.query<{ attempts: number; status: string }>("SELECT attempts, status FROM outbox WHERE payload->>'invoiceId' = $1", [v.body.id]);
    assert.deepEqual(row[0], { attempts: 0, status: "attente" });
    await k.app.inject({ method: "POST", url: "/admin/modules/fne", headers: { authorization: tok(A) }, payload: { enabled: true } });
  });

  it("après trop d'échecs, l'envoi passe « en échec » avec un incident (sans bloquer le reste)", async () => {
    const db2 = await pgliteDb();
    const k2 = await createKernel({ db: db2, modules: MODULES, secret: SECRET, flagTtlMs: 0, maxAttempts: 2 });
    setFneClient({
      async submit() {
        throw new Error("refus FNE");
      },
    });
    const h = { authorization: tok("C") };
    const p = (await k2.app.inject({ method: "POST", url: "/api/stock/produits", headers: h, payload: { code: "X", name: "X", category: "consommable", salePrice: 10 } })).json().id;
    await k2.app.inject({ method: "POST", url: "/api/stock/entrees", headers: { ...h, "idempotency-key": "e" }, payload: { lines: [{ productId: p, qty: 3 }] } });
    await k2.app.inject({ method: "POST", url: "/api/facturation/ventes-comptoir", headers: { ...h, "idempotency-key": "v" }, payload: { lines: [{ productId: p, qty: 1 }] } });
    let t = Date.now();
    for (let i = 0; i < 3; i++) {
      k2.breaker("fne").openedAt = 0;
      k2.breaker("fne").state = "ferme";
      await k2.runOutboxOnce(new Date((t += 24 * 3600_000)));
    }
    const row = await db2.query<{ status: string }>("SELECT status FROM outbox WHERE topic = 'fne.transmettre'");
    assert.equal(row[0]!.status, "echec");
    const inc = await db2.query("SELECT 1 FROM incidents WHERE module = 'fne' AND kind = 'envoi_differe'");
    assert.equal(inc.length, 1);
    setFneClient(simulatedFne);
    await k2.stop();
    await db2.close();
  });
});

describe("Idempotence (réseau mobile instable)", () => {
  it("la même vente envoyée deux fois n'est enregistrée qu'une fois", async () => {
    const p = await product(A, "IDEM-1");
    await call("POST", "/api/stock/entrees", { key: "e-idem", body: { lines: [{ productId: p, lotRef: "I1", expiryDate: "2030-01-31", qty: 5 }] } });
    const a = await call("POST", "/api/facturation/ventes-comptoir", { key: "v-idem", body: { lines: [{ productId: p, qty: 2 }] } });
    const b = await call("POST", "/api/facturation/ventes-comptoir", { key: "v-idem", body: { lines: [{ productId: p, qty: 2 }] } });
    assert.equal(a.body.id, b.body.id);
    assert.equal(b.headers["idempotent-replay"], "true");
    const stock = (await call("GET", "/api/stock/produits")).body as unknown as { id: string; stock: number }[];
    assert.equal(stock.find((x) => x.id === p)!.stock, 3);
  });

  it("sans clé d'idempotence, une opération d'écriture sensible est refusée", async () => {
    const r = await call("POST", "/api/facturation/ventes-comptoir", { body: { lines: [] } });
    assert.equal(r.status, 400);
  });
});

describe("Isolement des cliniques (RLS PostgreSQL)", () => {
  it("une clinique ne voit ni ne vend les articles d'une autre", async () => {
    const pB = await product(B, "B-ONLY");
    await call("POST", "/api/stock/entrees", { clinic: B, key: "e-b", body: { lines: [{ productId: pB, lotRef: "B1", expiryDate: "2030-01-31", qty: 5 }] } });
    const listA = (await call("GET", "/api/stock/produits", { clinic: A })).body as unknown as { id: string }[];
    assert.ok(!listA.some((x) => x.id === pB));
    const sale = await call("POST", "/api/facturation/ventes-comptoir", { clinic: A, key: "v-cross", body: { lines: [{ productId: pB, qty: 1 }] } });
    assert.equal(sale.status, 404);
  });

  it("même une requête SQL écrite sans filtre ne lit que la clinique courante", async () => {
    const rows = await db.tx((sql) => sql.query<{ clinic_id: string }>("SELECT DISTINCT clinic_id FROM stock_products"), { clinicId: B });
    assert.deepEqual(rows.map((r) => r.clinic_id), [B]);
  });

  it("la base refuse un stock négatif, même si le code avait un bug", async () => {
    await assert.rejects(db.tx((sql) => sql.query("UPDATE stock_lots SET qty_available = -1"), { clinicId: A }));
  });
});

describe("Santé", () => {
  it("l'état par module est lisible (supervision)", async () => {
    const h = (await k.app.inject({ method: "GET", url: "/health/modules" })).json() as { status: string; modules: { id: string; state: string }[] };
    assert.equal(h.status, "degrade");
    const s = Object.fromEntries(h.modules.map((m) => [m.id, m.state]));
    assert.equal(s.agenda, "echec_demarrage");
    assert.equal(s.facturation, "ok");
    assert.equal((await k.app.inject({ method: "GET", url: "/health/ready" })).statusCode, 200);
  });

  it("une requête mal formée ne fait pas tomber le serveur", async () => {
    const r = await k.app.inject({ method: "POST", url: "/api/stock/entrees", headers: { authorization: tok(A), "content-type": "application/json", "idempotency-key": "bad" }, payload: "{pas du json" });
    assert.equal(r.statusCode, 400);
    assert.equal((await call("GET", "/api/stock/produits")).status, 200);
  });

  it("sans jeton valide, rien n'est accessible", async () => {
    const r = await k.app.inject({ method: "GET", url: "/api/stock/produits", headers: { authorization: "Bearer faux.jeton" } });
    assert.equal(r.statusCode, 401);
  });
});

describe("Maintenance du serveur", () => {
  it("fichier ou variable de maintenance : l'API répond 503 avec le message, /health reste servi", async () => {
    process.env.CLIVA_MAINTENANCE = "1";
    process.env.CLIVA_MAINTENANCE_MESSAGE = "Mise à jour de Cliva, retour vers 15 h";
    await new Promise((r) => setTimeout(r, 3100));
    const r = await k.app.inject({ method: "GET", url: "/api/statistiques/ok", headers: { authorization: tok(A) } });
    assert.equal(r.statusCode, 503);
    assert.equal(r.json().code, "MAINTENANCE");
    assert.match(r.json().error, /retour vers 15 h/);
    const h = await k.app.inject({ method: "GET", url: "/health" });
    assert.equal(h.statusCode, 200);
    delete process.env.CLIVA_MAINTENANCE;
    await new Promise((r) => setTimeout(r, 3100));
    const back = await k.app.inject({ method: "GET", url: "/api/statistiques/ok", headers: { authorization: tok(A) } });
    assert.notEqual(back.json().code, "MAINTENANCE");
  });
});
