/**
 * Serveur d'opérations : deux postes, une seule vérité.
 * On installe une clinique à partir des données d'un navigateur, puis on vérifie la connexion, le partage
 * entre postes, les droits (jamais ceux que le poste prétend), le rejeu après coupure réseau et le cloisonnement.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { pgliteDb, type Db } from "../src/core/db.ts";
import { createKernel, type Kernel } from "../src/core/kernel.ts";
import { MODULES } from "../src/modules/index.ts";
import { configureSynchro } from "../src/modules/synchro.ts";
import * as appNs from "../../src/lib/serverEntry.ts";
import type { DemoDB } from "../../src/lib/serverEntry.ts";

const app = ((appNs as unknown as { default?: typeof appNs }).default ?? appNs) as typeof appNs;
const { withIdTape, createSeed, serviceByName } = app;
const createClient = serviceByName("clientsService.createClient")!;

const SECRET = "test-secret";
const SETUP = "cle-installation-test";
let db: Db;
let k: Kernel;
let seed: DemoDB;
let n = 0;

async function call(method: "GET" | "POST", url: string, body?: unknown, token?: string) {
  const res = await k.app.inject({ method, url, headers: token ? { authorization: `Bearer ${token}` } : {}, payload: body as object });
  return { status: res.statusCode, body: res.json() as Record<string, any> };
}
const op = (token: string, service: string, input: unknown, extra: Record<string, unknown> = {}) =>
  call("POST", "/api/synchro/operation", { service, input, opKey: `op-${++n}`, at: "2026-11-28T10:00:00", establishmentId: "est-abj", depuis: 0, ...extra }, token);
const client = (name: string) => ({ name, phone: "07 00 00 00 99", email: "", segment: "particulier", city: "Abidjan", address: "", preferredChannel: "whatsapp" });

describe("serveur d'opérations", () => {
  let dgToken = "";
  let accToken = "";

  before(async () => {
    configureSynchro({ secret: SECRET, setupKey: SETUP });
    db = await pgliteDb();
    k = await createKernel({ db, modules: MODULES, secret: SECRET });
    seed = createSeed(new Date("2026-11-20T09:00:00"));
  });
  after(async () => {
    await k.stop();
    await db.close();
  });

  it("refuse une installation sans la bonne clé", async () => {
    const r = await call("POST", "/api/synchro/installer", { setupKey: "faux", clinicId: "bircovet", db: seed, userId: "u-dg", password: "motdepasse-dg" });
    assert.equal(r.status, 403);
  });

  it("installe la clinique à partir des données du navigateur du DG", async () => {
    const r = await call("POST", "/api/synchro/installer", { setupKey: SETUP, clinicId: "bircovet", clinicName: "BIRCOVET", db: seed, userId: "u-dg", password: "motdepasse-dg" });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    dgToken = r.body.token;
    const again = await call("POST", "/api/synchro/installer", { setupKey: SETUP, clinicId: "bircovet", db: seed, userId: "u-dg", password: "motdepasse-dg" });
    assert.equal(again.status, 400, "une clinique installée ne peut pas être écrasée");
  });

  it("connexion : mauvais mot de passe refusé, puis le DG donne un mot de passe à l'accueil", async () => {
    assert.equal((await call("POST", "/api/synchro/connexion", { email: "dg@cliva.demo", password: "mauvais" })).status, 401);
    assert.equal((await call("POST", "/api/synchro/connexion", { email: "accueil@cliva.demo", password: "accueil-2026" })).status, 401, "pas encore de compte");
    const set = await call("POST", "/api/synchro/comptes", { userId: "u-acc", password: "accueil-2026" }, dgToken);
    assert.equal(set.status, 200, JSON.stringify(set.body));
    const r = await call("POST", "/api/synchro/connexion", { email: "Accueil@cliva.demo", password: "accueil-2026" });
    assert.equal(r.status, 200);
    accToken = r.body.token;
    assert.equal((await call("POST", "/api/synchro/comptes", { userId: "u-vet1", password: "12345678" }, accToken)).status, 403, "seul le DG donne des mots de passe");
  });

  it("un poste charge tout, sans les salaires s'il n'est pas DG, ni les mots de passe de démonstration", async () => {
    const acc = await call("GET", "/api/synchro/etat?depuis=0", undefined, accToken);
    assert.equal(acc.status, 200);
    assert.equal(acc.body.full, true);
    assert.equal(acc.body.data.clients.length, seed.clients.length);
    assert.deepEqual(acc.body.data.salaries, []);
    assert.ok(acc.body.data.users.every((u: { demoPassword: string }) => u.demoPassword === ""));
    const dg = await call("GET", "/api/synchro/etat?depuis=0", undefined, dgToken);
    assert.equal(dg.body.data.salaries.length, seed.salaries.length);
  });

  it("une opération faite à l'accueil apparaît chez le DG, avec le même identifiant que sur le poste", async () => {
    const before = (await call("GET", "/api/synchro/etat?depuis=0", undefined, dgToken)).body.rev as number;
    // Le poste exécute d'abord l'opération chez lui et note les identifiants créés.
    const local = withIdTape("record", [], () => createClient(seed, { user: seed.users.find((u) => u.id === "u-acc")!, establishmentId: "est-abj", offline: false, now: "2026-11-28T10:00:00" }, client("Awa Koné")));
    const localId = (local.out as { data: string }).data;
    const r = await op(accToken, "clientsService.createClient", client("Awa Koné"), { ids: local.ids, depuis: before });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.ok, true);
    assert.equal(r.body.data, localId, "même identifiant que sur le poste");
    assert.ok(r.body.changes.clients, "le poste reçoit la collection modifiée");
    const dg = await call("GET", `/api/synchro/etat?depuis=${before}`, undefined, dgToken);
    assert.equal(dg.body.full, false);
    assert.ok(dg.body.data.clients.some((c: { id: string; name: string }) => c.id === localId && c.name === "Awa Koné"));
    assert.ok(!("products" in dg.body.data), "seules les collections modifiées voyagent");
  });

  it("réseau coupé : la même opération renvoyée deux fois ne crée qu'un client", async () => {
    const body = { service: "clientsService.createClient", input: client("Koffi Rejoué"), opKey: "coupure-1", at: "2026-11-28T10:05:00", depuis: 0 };
    const a = await call("POST", "/api/synchro/operation", body, accToken);
    const b = await call("POST", "/api/synchro/operation", body, accToken);
    assert.equal(a.body.ok, true);
    assert.equal(b.body.replay, true);
    const all = (await call("GET", "/api/synchro/etat?depuis=0", undefined, dgToken)).body.data.clients as { name: string }[];
    assert.equal(all.filter((c) => c.name === "Koffi Rejoué").length, 1);
  });

  it("les droits sont ceux du compte connecté : l'accueil ne fixe pas d'objectifs, le DG si", async () => {
    const input = { userIds: ["u-acc"], period: "T4 2026", startDate: "2026-10-01", dueDate: "2026-12-31", lines: [{ title: "Relancer les clients", metric: "relances", target: 20, unit: "relances" }] };
    const acc = await op(accToken, "staffService.saveObjectives", input);
    assert.equal(acc.body.ok, false, "refusé par la règle de l'application, exécutée sur le serveur");
    const dg = await op(dgToken, "staffService.saveObjectives", input);
    assert.equal(dg.body.ok, true, JSON.stringify(dg.body));
  });

  it("une règle non respectée est refusée sans rien changer", async () => {
    const before = (await call("GET", "/api/synchro/etat?depuis=0", undefined, dgToken)).body.rev;
    const r = await op(accToken, "clientsService.createClient", { ...client("Sans téléphone"), phone: "12" });
    assert.equal(r.body.ok, false);
    assert.match(r.body.error, /Téléphone invalide/);
    assert.equal(r.body.rev, before);
  });

  it("une opération inconnue est refusée clairement", async () => {
    const r = await op(dgToken, "pirateService.toutEffacer", {});
    assert.equal(r.status, 400);
    assert.equal(r.body.code, "OPERATION_INCONNUE");
  });

  it("un compte désactivé par le DG ne peut plus rien faire", async () => {
    const off = await op(dgToken, "adminService.setUserActive", { id: "u-acc", active: false, reason: "Départ" });
    assert.equal(off.body.ok, true, JSON.stringify(off.body));
    assert.equal((await call("GET", "/api/synchro/etat?depuis=0", undefined, accToken)).status, 401);
    assert.equal((await call("POST", "/api/synchro/connexion", { email: "accueil@cliva.demo", password: "accueil-2026" })).status, 401);
  });

  it("une autre clinique ne voit rien de BIRCOVET", async () => {
    const other = structuredClone(seed);
    other.users = other.users.map((u) => ({ ...u, email: `autre.${u.email}` }));
    other.clients = other.clients.slice(0, 2);
    const r = await call("POST", "/api/synchro/installer", { setupKey: SETUP, clinicId: "autre-cabinet", db: other, userId: "u-dg", password: "motdepasse-autre" });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const s = await call("GET", "/api/synchro/etat?depuis=0", undefined, r.body.token);
    assert.equal(s.body.data.clients.length, 2);
    assert.ok(!s.body.data.clients.some((c: { name: string }) => c.name === "Awa Koné"));
  });

  it("journal des opérations pour le DG seulement", async () => {
    const j = await call("GET", "/api/synchro/journal", undefined, dgToken);
    assert.equal(j.status, 200);
    assert.ok(j.body.operations.length >= 4);
    assert.ok(j.body.operations.some((o: { ok: boolean }) => !o.ok), "les refus sont aussi notés");
  });
});
