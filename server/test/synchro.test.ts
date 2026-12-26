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
import { deliverStaffReports,configureSynchro } from "../src/modules/synchro.ts";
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

  it("mot de passe oublié : demande au DG, code à usage unique, nouveau mot de passe choisi par la personne", async () => {
    const f1 = await call("POST", "/api/synchro/mot-de-passe-oublie", { email: "accueil@cliva.demo" });
    const f2 = await call("POST", "/api/synchro/mot-de-passe-oublie", { email: "inconnu@nulle-part.ci" });
    assert.equal(f1.status, 200);
    assert.equal(f1.body.message, f2.body.message, "même réponse : on ne révèle pas les adresses inscrites");
    const dem = await call("GET", "/api/synchro/comptes/demandes", undefined, dgToken);
    assert.ok(dem.body.demandes.some((d: { userId: string }) => d.userId === "u-acc"), "le DG voit la demande");
    assert.equal((await call("GET", "/api/synchro/comptes/demandes", undefined, accToken)).status, 403);
    assert.equal((await call("POST", "/api/synchro/comptes/code", { userId: "u-acc" }, accToken)).status, 403, "seul le DG crée un code");
    const old = await call("POST", "/api/synchro/comptes/code", { userId: "u-acc" }, dgToken);
    const c = await call("POST", "/api/synchro/comptes/code", { userId: "u-acc" }, dgToken);
    assert.equal(c.status, 200);
    assert.match(c.body.code, /^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
    const bad = await call("POST", "/api/synchro/reinitialiser", { email: "accueil@cliva.demo", code: old.body.code, nouveau: "nouveau-accueil" });
    assert.equal(bad.status, 400, "un nouveau code annule le précédent");
    assert.equal((await call("POST", "/api/synchro/reinitialiser", { email: "accueil@cliva.demo", code: c.body.code, nouveau: "court" })).status, 400, "mot de passe trop court");
    const ok = await call("POST", "/api/synchro/reinitialiser", { email: "accueil@cliva.demo", code: c.body.code.toLowerCase().replace("-", " "), nouveau: "nouveau-accueil" });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    assert.equal((await call("POST", "/api/synchro/reinitialiser", { email: "accueil@cliva.demo", code: c.body.code, nouveau: "encore-autre" })).status, 400, "code à usage unique");
    assert.equal((await call("POST", "/api/synchro/connexion", { email: "accueil@cliva.demo", password: "accueil-2026" })).status, 401, "l'ancien mot de passe ne marche plus");
    assert.equal((await call("POST", "/api/synchro/connexion", { email: "accueil@cliva.demo", password: "nouveau-accueil" })).status, 200);
    assert.equal((await call("GET", "/api/synchro/comptes/demandes", undefined, dgToken)).body.demandes.length, 0, "demande traitée");
    // remet l'ancien mot de passe pour la suite des tests
    await call("POST", "/api/synchro/comptes", { userId: "u-acc", password: "accueil-2026" }, dgToken);
  });

  it("codes de secours du DG : 8 codes, chacun une seule fois", async () => {
    const g = await call("POST", "/api/synchro/secours", {}, dgToken);
    assert.equal(g.status, 200);
    assert.equal(g.body.codes.length, 8);
    assert.equal((await call("GET", "/api/synchro/secours", undefined, dgToken)).body.restants, 8);
    const r = await call("POST", "/api/synchro/reinitialiser", { email: "dg@cliva.demo", code: g.body.codes[0], nouveau: "dg-nouveau-2026" });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.codesSecoursRestants, 7);
    assert.equal((await call("POST", "/api/synchro/reinitialiser", { email: "dg@cliva.demo", code: g.body.codes[0], nouveau: "dg-autre-2026" })).status, 400);
    assert.equal((await call("POST", "/api/synchro/connexion", { email: "dg@cliva.demo", password: "dg-nouveau-2026" })).status, 200);
    const again = await call("POST", "/api/synchro/secours", {}, dgToken);
    assert.equal((await call("POST", "/api/synchro/reinitialiser", { email: "dg@cliva.demo", code: g.body.codes[1], nouveau: "dg-autre-2026" })).status, 400, "nouveaux codes : les anciens ne marchent plus");
    assert.equal(again.body.codes.length, 8);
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

  it("Rapports du soir · clôture, relance, accès DG et confidentialité",async()=>{
    const send=(now:string)=>db.tx(sql=>deliverStaffReports(sql,"bircovet",now),{clinicId:"bircovet"});
    assert.equal(await send("2026-11-28T19:59:00Z"),true);
    assert.equal(await send("2026-11-28T20:00:00Z"),true);
    assert.equal(await send("2026-11-28T20:01:00Z"),false);
    const dg=(await call("GET","/api/synchro/etat?depuis=0",undefined,dgToken)).body.data;
    assert.deepEqual(dg.staffBriefs.map((b:any)=>b.day),["2026-11-28","2026-11-27"]);
    assert.ok(dg.staffBriefs[0].rows.length>1);
    assert.equal(dg.notifications.filter((n:any)=>n.id==="staff:2026-11-28").length,1);
    const other=(await call("GET","/api/synchro/etat?depuis=0",undefined,accToken)).body.data;
    assert.deepEqual(other.staffBriefs,[]);
  });
  it("v114 · un rendez-vous pris sur un poste prévient les autres, une seule fois", async () => {
    const st = (await call("GET", "/api/synchro/etat?depuis=0", undefined, accToken)).body.data;
    const pat = st.patients.find((x: any) => !x.archived && x.vitalStatus === "vivant");
    const made = await op(accToken, "appointmentsService.createAppointment", { force: true, input: { clientId: pat.ownerId, patientId: pat.id, practitionerId: "u-dg", establishmentId: "est-abj", start: "2026-11-28T10:40", durationMin: 15, reason: "Contrôle alerte", resource: "", reminder: { enabled: false, channel: "appel", hoursBefore: 24 } } });
    assert.equal(made.body.ok, true, JSON.stringify(made.body).slice(0, 300));
    assert.equal((await op(accToken, "alertsService.runAgendaAlerts", {})).body.ok, true);
    assert.equal((await op(dgToken, "alertsService.runAgendaAlerts", {})).body.ok, true);
    const dg = (await call("GET", "/api/synchro/etat?depuis=0", undefined, dgToken)).body.data;
    const mine = dg.notifications.filter((n: any) => n.rule === "agenda@2026-11-28T10:40" && n.body.includes("Contrôle alerte"));
    assert.equal(mine.length, 1);
    assert.ok(mine[0].toUserIds.includes("u-dg") && mine[0].toUserIds.includes("u-acc"));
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
  it("Portail · invitation, confidentialité, synchronisation, validation et rejeu",async()=>{
    Object.assign(process.env,{CLIVA_INTAKE_CLINIC:"bircovet",CLIVA_INTAKE_ORIGIN:"https://clinique.test",CLIVA_INTAKE_WHATSAPP:"2250700000000",CLIVA_INTAKE_KEY:"31".repeat(32)});
    const invite=await call("POST","/api/synchro/invitation",{},dgToken);
    assert.equal(invite.status,200,JSON.stringify(invite.body));
    const inv=invite.body.link.split("#inv=")[1];
    const payload={action:"submit",nonce:crypto.randomUUID(),inv,request:{owner:{name:"Nom confidentiel",phone:"0700000072"},reason:"Examen test",animals:[{species:"Chat",name:"Felix"}],consent:true}};
    const send=(body:object)=>k.app.inject({method:"POST",url:"/api/synchro/portail",payload:body,headers:{origin:"https://clinique.test"}});
    const res=await send(payload);
    assert.equal(res.statusCode,200,res.payload);
    const id=res.json().id;
    assert.match(id,/^PRE-[a-f0-9]{24}$/);
    assert.ok(!res.payload.includes("confidentiel"));
    assert.equal((await send(payload)).json().id,id);
    assert.equal((await send({...payload,nonce:crypto.randomUUID()})).statusCode,400);
    const data=(await call("GET","/api/synchro/etat?depuis=0",undefined,dgToken)).body.data;
    assert.equal(data.preRegistrations.filter((x:any)=>x.id===id).length,1);
    assert.ok(data.notifications.some((n:any)=>n.id==="intake:"+id&&n.push));
    const rows=await db.query("SELECT value FROM clinic_data WHERE clinic_id='bircovet' AND key='preRegistrations'");
    assert.equal(rows.length,1);assert.ok(!JSON.stringify(rows).includes("Nom confidentiel"));
    assert.equal((await call("GET","/api/synchro/etat")).status,401);
    const denied=await op(dgToken,"preRegistrationService.acceptPreRegAsClient",{id});
    assert.equal(denied.body.ok,false);
  });
});
