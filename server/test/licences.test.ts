/**
 * Licences : l'éditeur signe une clé sur son serveur (clé privée dans l'environnement), Cliva la vérifie avec la clé publique ;
 * les cliniques envoient des compteurs d'usage (nombres seulement) rangés dans l'espace éditeur.
 */
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { signToken } from "../src/core/auth.ts";
import { pgliteDb, type Db } from "../src/core/db.ts";
import { createKernel, type Kernel } from "../src/core/kernel.ts";
import type { Role } from "../src/core/module.ts";
import { MODULES } from "../src/modules/index.ts";
import { configureLicences } from "../src/modules/plateforme.ts";
import * as licNs from "../../src/lib/licence.ts";

const { verifyLicenceKey } = ((licNs as unknown as { default?: typeof licNs }).default ?? licNs) as typeof licNs;

const SECRET = "test-secret";
let db: Db;
let k: Kernel;
let n = 0;
let pub: JsonWebKey;
const tok = (clinicId: string, role: Role) => `Bearer ${signToken({ clinicId, role, userId: `u-${role}` }, SECRET)}`;
async function call(method: "GET" | "POST", url: string, clinic: string, role: Role, body?: unknown) {
  const res = await k.app.inject({ method, url, headers: { authorization: tok(clinic, role), "idempotency-key": `lic${++n}` }, payload: body as object });
  return { status: res.statusCode, body: res.json() as Record<string, unknown> & { error?: string } };
}

before(async () => {
  const pair = await webcrypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  pub = await webcrypto.subtle.exportKey("jwk", pair.publicKey);
  configureLicences({ privateJwk: JSON.stringify(await webcrypto.subtle.exportKey("jwk", pair.privateKey)) });
  db = await pgliteDb();
  k = await createKernel({ db, modules: MODULES, secret: SECRET, flagTtlMs: 0 });
  assert.equal((await call("POST", "/api/plateforme/cliniques", "editeur", "editeur", { id: "clinique-A", name: "Clinique A", maintenanceAmount: 30000 })).status, 200);
});
after(async () => {
  await k.stop();
  await db.close();
});

const payload = { v: 1, id: "LIC-A-1", clinicId: "clinique-A", clinicName: "Clinique A", plan: "Pro", features: ["crm"], maxUsers: 5, maxSites: 1, issuedAt: "", expiresAt: "2099-12-31", graceDays: 15 };

describe("Clés de licence signées par le serveur de l'éditeur", () => {
  it("l'équipe de l'éditeur obtient une clé que Cliva vérifie ; une clinique ne peut pas en fabriquer", async () => {
    const r = await call("POST", "/api/plateforme/licences", "editeur", "editeur_paiements", payload);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const ok = await verifyLicenceKey(String(r.body.key), pub, webcrypto.subtle as unknown as SubtleCrypto);
    assert.equal(ok?.id, "LIC-A-1");
    assert.equal((await call("POST", "/api/plateforme/licences", "clinique-A", "dg", { ...payload, id: "LIC-A-2" })).status, 403);
  });
  it("révocation : réservée au propriétaire, notée dans l'espace de la clinique", async () => {
    assert.equal((await call("POST", "/api/plateforme/licences/LIC-A-1/revoquer", "editeur", "editeur_paiements", { motif: "test" })).status, 403);
    assert.equal((await call("POST", "/api/plateforme/licences/LIC-A-1/revoquer", "editeur", "editeur", { motif: "Erreur d'envoi" })).status, 200);
    for (let i = 0; i < 4; i++) await k.runOutboxOnce(new Date(Date.now() + i * 600_000));
    const mine = await call("GET", "/api/plateforme/ma-licence", "clinique-A", "dg");
    assert.deepEqual(mine.body.revoked_keys, ["LIC-A-1"]);
  });
  it("compteurs d'usage : seuls les nombres arrivent chez l'éditeur", async () => {
    const r = await call("POST", "/api/plateforme/usage", "clinique-A", "dg", { month: "2026-11", consultations: 42, vaccinations: 18, animalsSeen: 30, species: { Chien: 20 }, clientName: "Mme Secret", notes: "dossier", missions: 3, pharmacySales: 55, pages: { "/patients": { n: 9, u: 2, s: 4, e: 1, who: ["Mme Secret"] }, "<script>": { n: 1 } }, diagnosed: 12, suspected: 4, pathologies: { Parvovirose: { d: 3, s: 1, patient: "Rex" } } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    for (let i = 0; i < 4; i++) await k.runOutboxOnce(new Date(Date.now() + i * 600_000));
    const u = await call("GET", "/api/plateforme/usage?mois=2026-11", "editeur", "editeur_tech");
    const rows = u.body as unknown as { target: string; counters: Record<string, unknown> }[];
    assert.equal(rows[0]?.target, "clinique-A");
    assert.equal(rows[0]?.counters.consultations, 42);
    assert.equal(rows[0]?.counters.pharmacySales, 55);
    assert.deepEqual(rows[0]?.counters.pages, { "/patients": { n: 9, u: 2, s: 4, e: 1 } });
    assert.deepEqual((rows[0]?.counters.pathologies as Record<string, unknown>).Parvovirose, { d: 3, s: 1 });
    assert.ok(!JSON.stringify(rows).includes("Rex"), "aucun champ inattendu dans les maladies");
    assert.ok(!JSON.stringify(rows).includes("Secret") && !JSON.stringify(rows).includes("dossier"));
    assert.equal((await call("GET", "/api/plateforme/usage", "clinique-A", "dg")).status, 403);
  });

  it("publicités : créées par l'éditeur, reçues par les cliniques ciblées seulement, jamais créées par une clinique", async () => {
    const ad = { id: "pub-test-1", title: "Vaccin (exemple)", sponsor: "Labo (exemple)", text: "Offre fictive", link: "javascript:alert(1)", placements: ["dashboard"], targets: ["clinique-A"], extra: "ignoré" };
    assert.equal((await call("POST", "/api/plateforme/publicites", "clinique-A", "dg", ad)).status, 403);
    const r = await call("POST", "/api/plateforme/publicites", "editeur", "editeur", ad);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    for (let i = 0; i < 4; i++) await k.runOutboxOnce(new Date(Date.now() + i * 600_000));
    const a = await call("GET", "/api/plateforme/publicites-recues", "clinique-A", "dg");
    const rows = a.body as unknown as { id: string; ad: Record<string, unknown> }[];
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.ad.link, undefined, "lien non https retiré");
    assert.ok(!("extra" in (rows[0]?.ad ?? {})));
  });
});
