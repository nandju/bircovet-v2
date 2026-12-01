// Tests e2e de GET /api/state(/version) et POST /api/ops contre la base
// Neon de TEST (DATABASE_URL_TEST → cliva_test). Migrations appliquées en
// beforeAll, deux cliniques isolées créées, vraie application Nest démarrée.
import "reflect-metadata";
import "dotenv/config";
import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { hash } from "@node-rs/argon2";
import { PrismaNeon } from "@prisma/adapter-neon";
import request from "supertest";
import { PrismaClient } from "../src/generated/prisma/client";
import { AppModule } from "../src/app.module";
import { configureApp } from "../src/app.setup";
import { createSeed, isoLocal, stripDemoPasswords, SCHEMA_VERSION, type DemoDB } from "@cliva/core";
import { markerOf, moduleOpCases } from "./module-ops.cases";
import { countStateRows, loadStateFromTables, writeAllToTables } from "../src/state/clinic-tables";

const TEST_DB_URL = process.env.DATABASE_URL_TEST;
const PASSWORD = "MotDePasse-Test!1";
const CLINIC1 = "00000000-0000-4000-8000-0000000000c1";
const CLINIC2 = "00000000-0000-4000-8000-0000000000c2";
const CLINIC3 = "00000000-0000-4000-8000-0000000000c3";
const MARKER = "MARQUEUR-BIRCOVET-UNIQUE-9f3";

// Corps JSON d'un POST /api/ops.
const opBody = (name: string, input: unknown, opKey = randomUUID()) => ({
  opKey,
  name,
  input,
  clientNow: new Date().toISOString(),
});

// État réduit (~quelques Ko au lieu de ~1 Mo) : les collections volumineuses
// sont tronquées à 1 élément. Utilisé pour la clinique 2, qui ne fait que des
// lectures d'isolement — Neon facture les octets lus, inutile de payer 1 Mo.
const reducedState = (db: DemoDB): DemoDB => {
  const small = { ...db } as Record<string, unknown>;
  for (const [k, v] of Object.entries(small)) {
    if (Array.isArray(v) && k !== "users" && k !== "establishments") small[k] = v.slice(0, 1);
  }
  return small as unknown as DemoDB;
};

// Input complet et valide pour l'opération « clients.creer ».
const clientInput = {
  type: "particulier",
  name: "Client E2E Ops",
  phoneCode: "+225",
  phone: "07 55 66 77 88",
  email: "e2e@cliva.demo",
  address: "Rue des tests",
  city: "Abidjan",
  contacts: [],
  commPrefs: { sms: true, whatsapp: false, email: false, call: false },
  segment: "standard",
  payerName: "Client E2E Ops",
  payerTaxId: "",
};

describe("State & Ops (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let tokenDg: string;
  let tokenAssistant: string;
  let tokenStagiaire: string;
  let tokenAssocie: string;
  let tokenClinic2: string;
  let tokenClinic3: string;
  // État initial de la clinique 1 : sert à construire les opérations par module.
  let seed1: DemoDB;
  // État v23 écrit en base pour la clinique 3 (avant migration serveur).
  let seedV23: DemoDB;

  const login = async (email: string): Promise<string> => {
    const res = await request(app.getHttpServer())
      .post("/api/auth/login")
      .send({ email, password: PASSWORD });
    expect(res.status).toBe(200);
    return res.body.accessToken as string;
  };

  beforeAll(async () => {
    if (!TEST_DB_URL) {
      throw new Error(
        "DATABASE_URL_TEST est vide : remplissez apps/api/.env avec l'adresse directe de cliva_test.",
      );
    }
    execSync("pnpm exec prisma migrate deploy", {
      env: { ...process.env, DIRECT_URL: TEST_DB_URL },
      stdio: "inherit",
    });

    prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString: TEST_DB_URL }) });
    const passwordHash = await hash(PASSWORD);

    // Clinique 1 : état de démonstration complet + comptes dg/assistant.
    // BASCULÉE EN TABLES D'ÉTAT (S7) : toute la suite exerce le nouveau
    // chemin (diff par collection) — les cliniques 2 et 3 restent sur
    // l'ancien chemin (document data), les deux mondes sont couverts.
    const db1 = stripDemoPasswords(createSeed(new Date())) as DemoDB;
    // Marqueur unique : seule la clinique 1 doit le renvoyer dans /api/state.
    db1.settings = { ...db1.settings, clinicName: MARKER };
    seed1 = db1;
    await prisma.clinic.upsert({
      where: { id: CLINIC1 },
      update: {},
      create: { id: CLINIC1, name: "BIRCOVET (test)", country: "CI", licenseStatus: "trial" },
    });
    await prisma.$transaction(async (tx) => {
      await tx.clinicState.upsert({
        where: { clinicId: CLINIC1 },
        update: { data: db1 as object, schemaVersion: SCHEMA_VERSION, version: { increment: 1 }, tablesMigrated: true },
        create: { clinicId: CLINIC1, version: 1, schemaVersion: SCHEMA_VERSION, data: db1 as object, tablesMigrated: true },
      });
      await writeAllToTables(tx, CLINIC1, db1 as unknown as Record<string, unknown>);
    }, { timeout: 60_000 });
    for (const [userId, email, roleId] of [
      ["u-dg", "dg.e2e@cliva.demo", "dg"],
      ["u-asst1", "asst.e2e@cliva.demo", "assistant"],
      ["u-stag", "stag.e2e@cliva.demo", "stagiaire"],
      ["u-assoc", "assoc.e2e@cliva.demo", "associe"],
    ] as const) {
      await prisma.account.upsert({
        where: { clinicId_userId: { clinicId: CLINIC1, userId } },
        update: { passwordHash, active: true },
        create: { clinicId: CLINIC1, userId, email, passwordHash, roleId, active: true },
      });
    }

    // Clinique 2 : état RÉDUIT (lectures d'isolement seulement — chaque Ko
    // lu depuis Neon compte dans le quota de la base de test).
    const db2 = reducedState(stripDemoPasswords(createSeed(new Date())) as DemoDB);
    await prisma.clinic.upsert({
      where: { id: CLINIC2 },
      update: {},
      create: { id: CLINIC2, name: "Clinique 2 (test)", country: "CI", licenseStatus: "trial" },
    });
    await prisma.clinicState.upsert({
      where: { clinicId: CLINIC2 },
      update: { data: db2 as object, schemaVersion: SCHEMA_VERSION, version: { increment: 1 } },
      create: { clinicId: CLINIC2, version: 1, schemaVersion: SCHEMA_VERSION, data: db2 as object },
    });
    await prisma.account.upsert({
      where: { clinicId_userId: { clinicId: CLINIC2, userId: "u-dg" } },
      update: { passwordHash, active: true },
      create: {
        clinicId: CLINIC2,
        userId: "u-dg",
        email: "dg2.e2e@cliva.demo",
        passwordHash,
        roleId: "dg",
        active: true,
      },
    });

    // Clinique 3 : état v23 en base (schéma plus ancien) — la première
    // lecture via l'API doit déclencher la migration serveur vers v30.
    const v23 = stripDemoPasswords(createSeed(new Date())) as DemoDB;
    const v23Data: DemoDB = { ...v23, schemaVersion: 23 };
    delete v23Data.settings.permissions?.stagiaire; // la matrice v23 ne connaît pas les nouveaux rôles
    seedV23 = v23Data;
    await prisma.clinic.upsert({
      where: { id: CLINIC3 },
      update: {},
      create: { id: CLINIC3, name: "Clinique 3 v23 (test)", country: "CI", licenseStatus: "trial" },
    });
    await prisma.clinicState.upsert({
      where: { clinicId: CLINIC3 },
      update: { data: v23Data as object, schemaVersion: 23, version: { increment: 1 } },
      create: { clinicId: CLINIC3, version: 1, schemaVersion: 23, data: v23Data as object },
    });
    await prisma.account.upsert({
      where: { clinicId_userId: { clinicId: CLINIC3, userId: "u-dg" } },
      update: { passwordHash, active: true },
      create: {
        clinicId: CLINIC3,
        userId: "u-dg",
        email: "dg3.e2e@cliva.demo",
        passwordHash,
        roleId: "dg",
        active: true,
      },
    });

    process.env.DATABASE_URL = TEST_DB_URL;
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    tokenDg = await login("dg.e2e@cliva.demo");
    tokenAssistant = await login("asst.e2e@cliva.demo");
    tokenStagiaire = await login("stag.e2e@cliva.demo");
    tokenAssocie = await login("assoc.e2e@cliva.demo");
    tokenClinic2 = await login("dg2.e2e@cliva.demo");
    tokenClinic3 = await login("dg3.e2e@cliva.demo");
  });

  afterAll(async () => {
    await prisma?.clinic.deleteMany({ where: { id: { in: [CLINIC1, CLINIC2, CLINIC3] } } });
    await prisma?.$disconnect();
    await app?.close();
  });

  const agent = () => request(app.getHttpServer());
  // .set() s'applique sur la requête (pas sur l'agent) — d'où ce mini-helper.
  const authed = (token: string) => ({
    get: (url: string) => agent().get(url).set("Authorization", `Bearer ${token}`),
    post: (url: string) => agent().post(url).set("Authorization", `Bearer ${token}`),
  });

  it("POST /api/ops : opération acceptée → ok + version incrémentée + état mis à jour", async () => {
    const v0 = (await authed(tokenDg).get("/api/state/version")).body.version as number;
    const res = await authed(tokenDg).post("/api/ops").send(opBody("clients.creer", clientInput));
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.version).toBe(v0 + 1);

    const state = await authed(tokenDg).get("/api/state");
    expect(state.body.version).toBe(v0 + 1);
    expect(state.body.data.clients.some((c: { name: string }) => c.name === "Client E2E Ops")).toBe(true);
  });

  // S7 : la clinique 1 vit dans les tables d'état — une opération n'écrit
  // QUE les lignes modifiées (ici : 1 client + 1 entrée d'audit), plus la
  // ligne Operation et version+1, dans la même transaction.
  it("POST /api/ops : création de client en tables — 1 ligne clients, +Operation+audit, rien d'autre", async () => {
    const before = await countStateRows(prisma, CLINIC1);
    const ops0 = await prisma.operation.count({ where: { clinicId: CLINIC1 } });

    const res = await authed(tokenDg).post("/api/ops").send(opBody("clients.creer", { ...clientInput, name: "Client Tables Diff" }));
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);

    const after = await countStateRows(prisma, CLINIC1);
    const deltas = Object.fromEntries(
      Object.keys(after.collections)
        .filter((k) => after.collections[k] !== before.collections[k])
        .map((k) => [k, after.collections[k] - before.collections[k]]),
    );
    expect(deltas).toEqual({ clients: 1, audit: 1 });
    // Tables clé/valeur : des valeurs peuvent changer, jamais le nombre.
    expect(after.kv).toEqual(before.kv);
    // La ligne Operation est écrite dans la même transaction.
    expect(await prisma.operation.count({ where: { clinicId: CLINIC1 } })).toBe(ops0 + 1);
    // La nouvelle ligne porte ses colonnes typées + l'entité complète en data.
    const row = await prisma.dataClient.findFirst({
      where: { clinicId: CLINIC1, name: "Client Tables Diff" },
    });
    expect(row).not.toBeNull();
    expect(row!.code).toMatch(/^CLI-\d+$/);
    expect(row!.data).toMatchObject({ name: "Client Tables Diff", type: "particulier" });
  });

  it("POST /api/ops : même opKey deux fois → rejouée, un seul client créé", async () => {
    const opKey = randomUUID();
    const body = opBody("clients.creer", { ...clientInput, name: "Client Idempotent" }, opKey);
    const r1 = await authed(tokenDg).post("/api/ops").send(body);
    const r2 = await authed(tokenDg).post("/api/ops").send(body);
    expect(r1.body.ok).toBe(true);
    expect(r2.body.ok).toBe(true);
    expect(r2.body.replayed).toBe(true);
    expect(r2.body.version).toBe(r1.body.version);

    const state = await authed(tokenDg).get("/api/state");
    const count = state.body.data.clients.filter(
      (c: { name: string }) => c.name === "Client Idempotent",
    ).length;
    expect(count).toBe(1);
  });

  it("POST /api/ops : opération inconnue → 400", async () => {
    const res = await authed(tokenDg).post("/api/ops").send(opBody("inexistante.bidon", {}));
    expect(res.status).toBe(400);
  });

  it("POST /api/ops : opération admin pour un assistant → 403", async () => {
    const res = await authed(tokenAssistant)
      .post("/api/ops")
      .send(opBody("admin.utilisateur.creer", {}));
    expect(res.status).toBe(403);
  });

  it("GET /api/state : un assistant ne reçoit ni salaires, ni platform, ni demoPassword, ni les données RH des autres", async () => {
    const res = await authed(tokenAssistant).get("/api/state");
    expect(res.status).toBe(200);
    const data = res.body.data as DemoDB;
    expect(data.salaries).toBeUndefined();
    expect(data.platform).toBeUndefined();
    expect(JSON.stringify(data)).not.toContain("demoPassword");
    // Budgets : les siens et les budgets validés seulement.
    expect((data.budgets ?? []).every((b) => b.preparedById === "u-asst1" || b.status === "valide")).toBe(true);
    // Personnel : ses évaluations / objectifs ; des autres, absences approuvées sans motif.
    expect((data.evaluations ?? []).every((e) => e.userId === "u-asst1")).toBe(true);
    expect((data.objectives ?? []).every((o) => o.userId === "u-asst1")).toBe(true);
    expect((data.leaves ?? []).every((l) => l.userId === "u-asst1" || (l.status === "approuvee" && l.reason === ""))).toBe(true);
    // Dépenses confidentielles : montant seul.
    expect(data.expenses.filter((e) => e.confidential).every((e) => e.label === "Dépense confidentielle" && !e.attachmentDataUrl)).toBe(true);
  });

  it("POST /api/ops : une opération typique par module passe et persiste", async () => {
    const d = new Date();
    const cases = moduleOpCases(seed1, isoLocal(d).slice(0, 10));
    const failures: string[] = [];
    for (const c of cases) {
      const res = await authed(c.as === "assistant" ? tokenAssistant : tokenDg).post("/api/ops").send(opBody(c.name, c.input));
      if (res.status !== 200 || res.body.ok !== true) failures.push(`${c.module} (${c.name}) : HTTP ${res.status} ${res.body.error ?? res.body.message ?? ""}`);
    }
    expect(failures).toEqual([]);

    // Une seule relecture de l'état (quota Neon) : chaque opération y a laissé sa trace.
    const state = (await authed(tokenDg).get("/api/state")).body.data as DemoDB;
    const json = JSON.stringify(state);
    const notPersisted = cases
      .filter((c) => (c.persisted ? !c.persisted(state) : !json.includes(markerOf(c) ?? "\u0000")))
      .map((c) => `${c.module} (${c.name})`);
    expect(notPersisted).toEqual([]);
  }, 180_000); // boucle d'opérations séquentielles sur base distante

  it("GET /api/state : la clinique 2 ne voit JAMAIS les données de BIRCOVET", async () => {
    const res = await authed(tokenClinic2).get("/api/state");
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toContain(MARKER);
    // Et son état est bien le sien (version propre à la clinique 2).
    const v2 = (await authed(tokenClinic2).get("/api/state/version")).body.version as number;
    expect(v2).toBeGreaterThanOrEqual(1);
  });

  it("GET /api/health/usage : compteurs de lecture Neon — DG seulement", async () => {
    const denied = await authed(tokenAssistant).get("/api/health/usage");
    expect(denied.status).toBe(403);

    const res = await authed(tokenDg).get("/api/health/usage");
    expect(res.status).toBe(200);
    // Des lectures complètes de data ont eu lieu au moins une fois (seed du cache).
    expect(res.body.fullDataReads).toBeGreaterThanOrEqual(1);
    expect(res.body.dataBytesRead).toBeGreaterThan(0);
  });

  /* ---------- /api/accounts : gestion des accès par le DG ---------- */

  // E-mail unique à chaque exécution : les tests restent rejouables.
  const NEW_EMAIL = `acct-${randomUUID().slice(0, 8)}@cliva.test`;
  const NEW_PASSWORD = "Temporaire-E2E!123";
  const newUserInput = (estId: string) => ({
    name: "Compte E2E",
    email: NEW_EMAIL,
    roleId: "vet",
    establishmentId: estId,
    title: "Vétérinaire de test",
    phone: "01 02 03 04 05",
  });

  const firstEstablishmentId = async (): Promise<string> => {
    const st = await authed(tokenDg).get("/api/state");
    return st.body.data.establishments[0].id as string;
  };

  it("POST /api/accounts : un assistant reçoit 403", async () => {
    const res = await authed(tokenAssistant)
      .post("/api/accounts")
      .send({ user: newUserInput("x"), email: NEW_EMAIL, temporaryPassword: NEW_PASSWORD });
    expect(res.status).toBe(403);
  });

  it("POST /api/accounts : le DG crée un utilisateur qui peut se connecter (mustChangePassword)", async () => {
    const res = await authed(tokenDg)
      .post("/api/accounts")
      .send({ user: newUserInput(await firstEstablishmentId()), email: NEW_EMAIL, temporaryPassword: NEW_PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(typeof res.body.userId).toBe("string");

    // L'utilisateur est bien dans l'état de la clinique 1…
    const state = await authed(tokenDg).get("/api/state");
    const created = state.body.data.users.find((u: { id: string }) => u.id === res.body.userId);
    expect(created).toBeDefined();
    expect(created.email).toBe(NEW_EMAIL);

    // … et son accès fonctionne : connexion réussie, mot de passe à changer.
    const loginRes = await request(app.getHttpServer())
      .post("/api/auth/login")
      .send({ email: NEW_EMAIL, password: NEW_PASSWORD });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.mustChangePassword).toBe(true);

    // Le compte créé appartient à la clinique du jeton (jamais une autre).
    const account = await prisma.account.findUnique({ where: { email: NEW_EMAIL } });
    expect(account?.clinicId).toBe(CLINIC1);
    // Et l'utilisateur n'apparaît pas dans l'état de la clinique 2.
    const state2 = await authed(tokenClinic2).get("/api/state");
    expect(state2.body.data.users.some((u: { id: string }) => u.id === res.body.userId)).toBe(false);
  });

  it("POST /api/accounts : e-mail déjà pris → refus explicite", async () => {
    const res = await authed(tokenDg)
      .post("/api/accounts")
      .send({ user: { ...newUserInput(await firstEstablishmentId()), name: "Doublon" }, email: NEW_EMAIL, temporaryPassword: NEW_PASSWORD });
    expect(res.status).toBe(409);
    expect(res.body.message).toContain("déjà utilisé");
  });

  it("Utilisateur désactivé : connexion refusée, réactivation → connexion possible", async () => {
    const account = await prisma.account.findUnique({ where: { email: NEW_EMAIL } });
    expect(account).not.toBeNull();

    // Désactivation métier via l'opération existante → Account.active suit.
    const off = await authed(tokenDg)
      .post("/api/ops")
      .send(opBody("admin.utilisateur.actif", { id: account!.userId, active: false, reason: "Test e2e désactivation" }));
    expect(off.body.ok).toBe(true);
    const disabled = await prisma.account.findUnique({ where: { email: NEW_EMAIL } });
    expect(disabled?.active).toBe(false);

    const loginOff = await request(app.getHttpServer())
      .post("/api/auth/login")
      .send({ email: NEW_EMAIL, password: NEW_PASSWORD });
    expect(loginOff.status).toBe(401);

    // Réactivation → l'accès fonctionne de nouveau.
    const on = await authed(tokenDg)
      .post("/api/ops")
      .send(opBody("admin.utilisateur.actif", { id: account!.userId, active: true, reason: "Test e2e réactivation" }));
    expect(on.body.ok).toBe(true);
    const loginOn = await request(app.getHttpServer())
      .post("/api/auth/login")
      .send({ email: NEW_EMAIL, password: NEW_PASSWORD });
    expect(loginOn.status).toBe(200);
  });

  it("POST /api/accounts/:userId/reset-password : nouveau mot de passe temporaire, sessions révoquées", async () => {
    const account = await prisma.account.findUnique({ where: { email: NEW_EMAIL } });
    const res = await authed(tokenDg)
      .post(`/api/accounts/${account!.userId}/reset-password`)
      .send({ temporaryPassword: "Nouveau-Temp-E2E!456" });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);

    // L'ancien mot de passe ne marche plus ; le nouveau impose un changement.
    const oldLogin = await request(app.getHttpServer())
      .post("/api/auth/login")
      .send({ email: NEW_EMAIL, password: NEW_PASSWORD });
    expect(oldLogin.status).toBe(401);
    const newLogin = await request(app.getHttpServer())
      .post("/api/auth/login")
      .send({ email: NEW_EMAIL, password: "Nouveau-Temp-E2E!456" });
    expect(newLogin.status).toBe(200);
    expect(newLogin.body.mustChangePassword).toBe(true);
  });

  /* ---------- Rôles de la version commerciale ---------- */

  it("POST /api/ops : un stagiaire reçoit 403 sur la validation d'une facture", async () => {
    const res = await authed(tokenStagiaire)
      .post("/api/ops")
      .send(opBody("factures.valider", { id: seed1.invoices[0].id }));
    expect(res.status).toBe(403);
  });

  it("GET /api/state : un associé ne reçoit pas les salaires (ni platform ni demoPassword)", async () => {
    const res = await authed(tokenAssocie).get("/api/state");
    expect(res.status).toBe(200);
    const data = res.body.data as DemoDB;
    expect(data.salaries).toBeUndefined();
    expect(data.platform).toBeUndefined();
    expect(JSON.stringify(data)).not.toContain("demoPassword");
  });

  it("POST /api/accounts : le DG crée un compte « Gérant » qui peut se connecter", async () => {
    const email = `gerant-${randomUUID().slice(0, 8)}@cliva.test`;
    const res = await authed(tokenDg)
      .post("/api/accounts")
      .send({
        user: { name: "Gérant E2E", email, roleId: "gerant", establishmentId: await firstEstablishmentId(), title: "Gérant de test", phone: "01 02 03 04 05" },
        email,
        temporaryPassword: NEW_PASSWORD,
      });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);

    const state = await authed(tokenDg).get("/api/state");
    const created = state.body.data.users.find((u: { id: string }) => u.id === res.body.userId);
    expect(created?.roleId).toBe("gerant");

    const loginRes = await request(app.getHttpServer())
      .post("/api/auth/login")
      .send({ email, password: NEW_PASSWORD });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.mustChangePassword).toBe(true);
  });

  /* ---------- Migration serveur v23 → v30 ---------- */

  it("État v23 migré automatiquement en v30 : mêmes comptes de données, snapshot + Operation", async () => {
    // La première lecture déclenche ensureCurrent → migration transactionnelle.
    const res = await authed(tokenClinic3).get("/api/state");
    expect(res.status).toBe(200);
    const data = res.body.data as DemoDB;
    expect(data.schemaVersion).toBe(SCHEMA_VERSION);

    // Aucune donnée existante n'a changé : mêmes comptes qu'en v23.
    for (const key of ["clients", "patients", "invoices", "payments", "products", "lots", "users"] as const) {
      expect((data[key] as unknown[]).length).toBe((seedV23[key] as unknown[]).length);
    }
    // La matrice a été complétée pour les nouveaux rôles.
    expect(data.settings.permissions?.stagiaire).toBeDefined();

    // Une copie d'avant migration est conservée pour le retour arrière…
    const snap = await prisma.clinicSnapshot.findFirst({
      where: { clinicId: CLINIC3, reason: `avant migration v23 → v${SCHEMA_VERSION}` },
    });
    expect(snap).not.toBeNull();
    // … et la migration est journalisée comme une opération système.
    const op = await prisma.operation.findFirst({ where: { clinicId: CLINIC3, name: "systeme.migration" } });
    expect(op).not.toBeNull();
    expect(op?.resultVersion).toBe(res.body.version);
  });

  /* ---------- Mini Marc (assistant IA) ---------- */

  it("POST /api/assistant : 401 sans jeton", async () => {
    const res = await agent().post("/api/assistant").send({ messages: [{ role: "user", text: "Bonjour" }] });
    expect(res.status).toBe(401);
  });

  it("POST /api/assistant/transcribe : 401 sans jeton", async () => {
    const res = await agent().post("/api/assistant/transcribe").send({});
    expect(res.status).toBe(401);
  });

  /* ---------- Sauvegardes : export, restauration, historique ---------- */

  it("sauvegardes : un assistant reçoit 403 sur l'export, la restauration et l'historique ; l'associé sans droit aussi", async () => {
    expect((await authed(tokenAssistant).get("/api/backup/export")).status).toBe(403);
    const restore = await authed(tokenAssistant).post("/api/backup/restore").send({ backup: { format: "cliva-backup" }, confirmClinicName: MARKER });
    expect(restore.status).toBe(403);
    expect((await authed(tokenAssistant).get("/api/backup/history")).status).toBe(403);
    // Associé : la matrice par défaut ne lui donne pas la lecture d'Administration.
    expect((await authed(tokenAssocie).get("/api/backup/export")).status).toBe(403);
  });

  it("sauvegardes : export puis restauration par le DG — données identiques, copie « avant restauration », journal", async () => {
    const exp = await authed(tokenDg).get("/api/backup/export?kind=telechargement&device=Chrome%20%C2%B7%20Windows&encrypted=1");
    expect(exp.status).toBe(200);
    expect(String(exp.headers["content-disposition"])).toMatch(/filename="cliva-\d{4}-\d{2}-\d{2}-\d{4}\.json"/);
    const backup = JSON.parse(exp.text);
    expect(backup).toMatchObject({ format: "cliva-backup", clinicId: CLINIC1, clinicName: MARKER, schemaVersion: SCHEMA_VERSION });
    expect(backup.redacted).toBeUndefined();

    // L'état change après l'export…
    const after = await authed(tokenDg).post("/api/ops").send(opBody("clients.creer", { ...clientInput, name: "Client après export" }));
    expect(after.body.ok).toBe(true);
    const v0 = (await authed(tokenDg).get("/api/state/version")).body.version as number;

    // Contrôles : confirmation fausse, autre clinique → 400.
    expect((await authed(tokenDg).post("/api/backup/restore").send({ backup, confirmClinicName: "Pas le bon nom" })).status).toBe(400);
    expect((await authed(tokenDg).post("/api/backup/restore").send({ backup: { ...backup, clinicId: CLINIC2 }, confirmClinicName: MARKER })).status).toBe(400);

    // … puis la sauvegarde est restaurée.
    const res = await authed(tokenDg).post("/api/backup/restore").send({ backup, confirmClinicName: MARKER.toLowerCase(), device: "Chrome · Windows" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: true, version: v0 + 1, fromSchema: SCHEMA_VERSION });

    // Données identiques à l'export (comparaison profonde, ordre des clés
    // ignoré). CLINIC1 vit dans les tables d'état : la colonne data est
    // inerte — on compare l'état RECONSTITUÉ.
    const row = await prisma.clinicState.findUnique({ where: { clinicId: CLINIC1 }, select: { version: true } });
    expect(row?.version).toBe(v0 + 1);
    expect(await loadStateFromTables(prisma as never, CLINIC1)).toEqual(backup.data);
    const state = await authed(tokenDg).get("/api/state");
    expect(state.body.version).toBe(v0 + 1);
    expect(state.body.data.clients.some((c: { name: string }) => c.name === "Client après export")).toBe(false);

    // Copie de l'état d'avant (qui contenait le client créé après l'export).
    const snap = await prisma.clinicSnapshot.findFirst({ where: { clinicId: CLINIC1, reason: "avant restauration" }, orderBy: { createdAt: "desc" } });
    expect(snap?.version).toBe(v0);
    expect(JSON.stringify(snap?.data)).toContain("Client après export");
    const op = await prisma.operation.findFirst({ where: { clinicId: CLINIC1, name: "systeme.restauration" }, orderBy: { serverAt: "desc" } });
    expect(op?.resultVersion).toBe(v0 + 1);

    // Historique (DG) : téléchargement chiffré + restauration, avec appareil et auteur.
    const hist = await authed(tokenDg).get("/api/backup/history");
    expect(hist.status).toBe(200);
    expect(hist.body[0]).toMatchObject({ kind: "restauration", device: "Chrome · Windows", version: v0 + 1 });
    expect(hist.body.some((h: { kind: string; encrypted: boolean; device: string }) => h.kind === "telechargement" && h.encrypted && h.device === "Chrome · Windows")).toBe(true);
    expect(typeof hist.body[0].userName).toBe("string");
  });

  /* ---------- Santé du système (DG) ---------- */

  it("GET /api/health/system : le DG reçoit le relevé (API, base, opérations, sauvegardes) ; les autres rôles 403", async () => {
    expect((await authed(tokenAssistant).get("/api/health/system")).status).toBe(403);
    expect((await authed(tokenAssocie).get("/api/health/system")).status).toBe(403);
    expect((await agent().get("/api/health/system")).status).toBe(401);

    const res = await authed(tokenDg).get("/api/health/system");
    expect(res.status).toBe(200);
    expect(res.body.api).toMatchObject({ status: "ok", schemaVersion: SCHEMA_VERSION });
    expect(res.body.database.status).toBe("ok");
    expect(typeof res.body.database.latencyMs).toBe("number");
    expect(res.body.operationsToday).toBeGreaterThan(0); // ops déjà jouées par les tests
    // Copie « avant restauration » créée par le test des sauvegardes.
    expect(res.body.backups.lastServerCopy.reason).toBe("avant restauration");
    // Jamais de données de l'état : seulement compteurs, dates, noms d'appareil.
    expect(res.body).not.toHaveProperty("data");
  });

  it("POST /api/assistant : « not_configured » (503) quand l'API n'a pas de clé Gemini", async () => {
    const saved = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const res = await authed(tokenAssistant).post("/api/assistant").send({ messages: [{ role: "user", text: "Bonjour" }] });
      expect(res.status).toBe(503);
      expect(res.body.error?.code).toBe("not_configured");
    } finally {
      if (saved !== undefined) process.env.GEMINI_API_KEY = saved;
    }
  });
});
