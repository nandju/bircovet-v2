/** v121 : ouverture des pages par clinique (réglage signé, déposé dans son espace) et avis des cliniques pilotes. */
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

const { verifyPayload } = ((licNs as unknown as { default?: typeof licNs }).default ?? licNs) as typeof licNs;
const SECRET = "test-secret";
let db: Db, k: Kernel, pub: JsonWebKey, n = 0;
async function call(method: "GET" | "POST", url: string, clinic: string, role: Role, body?: unknown) {
  const res = await k.app.inject({ method, url: `/api/plateforme${url}`, headers: { authorization: `Bearer ${signToken({ clinicId: clinic, role, userId: `u-${role}` }, SECRET)}`, "idempotency-key": `ouv${++n}` }, payload: body as object });
  return { status: res.statusCode, body: res.json() as Record<string, unknown> };
}
const flush = async () => { for (let i = 0; i < 4; i++) await k.runOutboxOnce(new Date(Date.now() + i * 600_000)); };
before(async () => {
  const pair = await webcrypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  pub = await webcrypto.subtle.exportKey("jwk", pair.publicKey);
  configureLicences({ privateJwk: JSON.stringify(await webcrypto.subtle.exportKey("jwk", pair.privateKey)) });
  db = await pgliteDb();
  k = await createKernel({ db, modules: MODULES, secret: SECRET, flagTtlMs: 0 });
  for (const id of ["cab-A", "cab-B"]) assert.equal((await call("POST", "/cliniques", "editeur", "editeur", { id, name: id })).status, 200);
});
after(async () => { await k.stop(); await db.close(); });
const policy = (clinicId: string) => ({ v: 1, kind: "ouverture", clinicId, issuedAt: "", closed: ["/campagnes", "/administration/licences"], strict: [], opened: [], pilots: [{ id: "/reproduction", note: "Testez" }], pages: [{ id: "page-1", label: "Aide", group: "pilotage", text: "Bonjour", link: "javascript:alert(1)" }] });

describe("Ouverture par clinique", () => {
  it("le réglage signé arrive dans la clinique visée seulement, pages protégées et liens dangereux retirés", async () => {
    assert.equal((await call("POST", "/ouvertures", "cab-A", "dg", policy("cab-A"))).status, 403);
    assert.equal((await call("POST", "/ouvertures", "editeur", "editeur_paiements", policy("cab-A"))).status, 403);
    assert.equal((await call("POST", "/ouvertures", "editeur", "editeur_tech", policy("cab-A"))).status, 200);
    await flush();
    const mine = await call("GET", "/mon-ouverture", "cab-A", "dg");
    const p = await verifyPayload<{ clinicId: string; closed: string[]; pages: { link?: string }[] }>(String(mine.body.key), pub, webcrypto.subtle as unknown as SubtleCrypto);
    assert.equal(p?.clinicId, "cab-A");
    assert.deepEqual(p?.closed, ["/campagnes"]);
    assert.equal(p?.pages[0]?.link, undefined);
    assert.equal((await call("GET", "/mon-ouverture", "cab-B", "dg")).body.key, null);
  });
  it("un avis arrive une fois chez l'éditeur, au nom de la clinique connectée", async () => {
    const f = { id: "avis-12345", entryId: "/reproduction", label: "Reproduction", rating: "ameliorer", text: "Il manque la jument", at: new Date().toISOString(), appVersion: "v121", clinicId: "cab-B", clinicName: "A", role: "Vétérinaire" };
    assert.equal((await call("POST", "/retours", "cab-A", "vet", f)).status, 200);
    assert.equal((await call("POST", "/retours", "cab-A", "vet", f)).status, 200);
    assert.notEqual((await call("POST", "/retours", "cab-A", "vet", { ...f, rating: "x" })).status, 200);
    await flush();
    const rows = (await call("GET", "/retours", "editeur", "editeur")).body as unknown as { id: string; target: string; status: string }[];
    assert.equal(rows.length, 1);
    assert.equal(rows[0]!.target, "cab-A");
    assert.equal((await call("GET", "/retours", "cab-B", "dg")).status, 403);
    assert.equal((await call("POST", `/retours/${encodeURIComponent(rows[0]!.id)}/etat`, "editeur", "editeur_tech", { status: "traite" })).status, 200);
  });
});
