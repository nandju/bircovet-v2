/**
 * Démo sur invitation : un prospect demande un essai (sans connexion), l'éditeur valide pour une durée,
 * le serveur signe un code daté que la démo vérifie avec la clé publique.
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
import * as trialNs from "../../src/lib/demoAccess.ts";

const { checkTrialAccess } = ((trialNs as unknown as { default?: typeof trialNs }).default ?? trialNs) as typeof trialNs;

const SECRET = "test-secret";
let db: Db;
let k: Kernel;
let n = 0;
let pub: JsonWebKey;
const tok = (clinicId: string, role: Role) => `Bearer ${signToken({ clinicId, role, userId: `u-${role}` }, SECRET)}`;
async function call(method: "GET" | "POST", url: string, auth: { clinic: string; role: Role } | null, body?: unknown) {
  const headers: Record<string, string> = { "idempotency-key": `ess${++n}` };
  if (auth) headers.authorization = tok(auth.clinic, auth.role);
  const res = await k.app.inject({ method, url, headers, payload: body as object });
  return { status: res.statusCode, body: res.json() as Record<string, unknown> & { error?: string } };
}
const ED = { clinic: "editeur", role: "editeur" as Role };

before(async () => {
  const pair = await webcrypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  pub = await webcrypto.subtle.exportKey("jwk", pair.publicKey);
  configureLicences({ privateJwk: JSON.stringify(await webcrypto.subtle.exportKey("jwk", pair.privateKey)) });
  db = await pgliteDb();
  k = await createKernel({ db, modules: MODULES, secret: SECRET, flagTtlMs: 0 });
});
after(async () => {
  await k.stop();
  await db.close();
});

describe("Demandes d'essai de la démo", () => {
  it("un prospect dépose une demande sans connexion ; les champs sont contrôlés", async () => {
    const bad = await call("POST", "/api/plateforme/essai", null, { name: "X", org: "", phone: "12" });
    assert.equal(bad.status, 400);
    const ok = await call("POST", "/api/plateforme/essai", null, { id: "ess-test-1", name: "Dr Exemple", org: "Cabinet Exemple", orgType: "cabinet", city: "Bouaké", phone: "07 00 00 00 01", message: "<b>voir la pharmacie</b>" });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    const list = await call("GET", "/api/plateforme/essais", ED);
    const rows = list.body as unknown as { id: string; status: string; request: { message?: string } }[];
    assert.equal(rows.length, 1);
    assert.equal(rows[0]!.status, "en_attente");
    assert.ok(!rows[0]!.request.message?.includes("<"), "balises retirées");
  });
  it("une clinique ne lit pas les demandes et ne délivre pas d'accès", async () => {
    assert.equal((await call("GET", "/api/plateforme/essais", { clinic: "clinique-A", role: "dg" })).status, 403);
    assert.equal((await call("POST", "/api/plateforme/essais/ess-test-1/valider", { clinic: "clinique-A", role: "dg" }, { days: 14 })).status, 403);
  });
  it("l'éditeur valide pour 14 jours : code signé, vérifiable avec la clé publique, daté", async () => {
    const r = await call("POST", "/api/plateforme/essais/ess-test-1/valider", ED, { days: 14 });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const key = String(r.body.key);
    const today = new Date().toISOString().slice(0, 10);
    const ok = await checkTrialAccess(key, today, pub);
    assert.ok(ok.ok, "code valable aujourd'hui");
    assert.equal(ok.ok && ok.access.org, "Cabinet Exemple");
    const later = await checkTrialAccess(key, String(r.body.until).replace(/^(\d{4})/, (y) => String(Number(y) + 1)), pub);
    assert.ok(!later.ok && later.reason === "expire", "le code expire après la date de fin");
    const at = key.lastIndexOf(".") + 10;
    const forged = key.slice(0, at) + (key[at] === "A" ? "B" : "A") + key.slice(at + 1);
    assert.ok(!(await checkTrialAccess(forged, today, pub)).ok, "un code modifié est refusé");
  });
  it("demande collée depuis WhatsApp : validée même si elle n'est pas passée par le serveur", async () => {
    const r = await call("POST", "/api/plateforme/essais/ess-whatsapp/valider", ED, { days: 7, request: { name: "Dr WhatsApp", org: "Clinique Wa", orgType: "clinique", phone: "05 11 22 33 44" } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const rows = (await call("GET", "/api/plateforme/essais", ED)).body as unknown as { id: string; status: string }[];
    assert.equal(rows.find((x) => x.id === "ess-whatsapp")?.status, "valide");
  });
});
