// Tests e2e des fiches du soir (« Rapports individuels ») et des suppressions
// soumises au DG (v106-3) contre la base Neon de TEST (DATABASE_URL_TEST).
//
// Fiches du soir : déclenchées côté serveur par GET /api/health/live (cron)
// et, en secours, par le premier chargement de l'état du DG — JAMAIS par le
// navigateur. Ici le déclencheur /api/health/live et le service lui-même
// (instant contrôlé) sont exercés ; le repli sur GET /api/state est désactivé
// sous NODE_ENV=test (déterminisme), comme le scan d'alertes.
//
// Suppressions : tout passe par POST /api/ops — la demande ne change rien,
// seul le DG décide, l'exécution est unique, un élément modifié entre-temps
// est refusé, le mode « Interdit » bloque la suppression directe.
import "reflect-metadata";
import "dotenv/config";
import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { hash } from "@node-rs/argon2";
import { PrismaNeon } from "@prisma/adapter-neon";
import request from "supertest";
import { createSeed, extendedTarget, isoLocal, stripDemoPasswords, SCHEMA_VERSION, type DemoDB, type User } from "@cliva/core";
import { PrismaClient } from "../src/generated/prisma/client";
import { AppModule } from "../src/app.module";
import { configureApp } from "../src/app.setup";
import { AgendaAlertsService } from "../src/agenda/agenda-alerts.service";
import { BriefsCloseService, expectedBriefDay } from "../src/briefs/briefs-close.service";
import { PUSH_TRANSPORT } from "../src/push/push.transport";

const TEST_DB_URL = process.env.DATABASE_URL_TEST;
const PASSWORD = "MotDePasse-Test!1";
const CLINIC = "00000000-0000-4000-8000-0000000000d7";
const CLINIC_NO_DG = "00000000-0000-4000-8000-0000000000d8";
const CLINIC_LIVE = "00000000-0000-4000-8000-0000000000d9";

const opBody = (name: string, input: unknown, opKey = randomUUID()) => ({ opKey, name, input, clientNow: new Date().toISOString() });

/** État réduit : collections tronquées à 1 élément (octets Neon), sauf celles nécessaires au scénario. */
const reduced = (db: DemoDB, keep: string[] = []): DemoDB => {
  const small = { ...db } as Record<string, unknown>;
  for (const [k, v] of Object.entries(small)) {
    if (Array.isArray(v) && !["users", "establishments", ...keep].includes(k)) small[k] = v.slice(0, 1);
  }
  return small as unknown as DemoDB;
};

describe("Fiches du soir & suppressions soumises au DG (e2e)", () => {
  jest.setTimeout(400_000);
  let app: INestApplication;
  let prisma: PrismaClient;
  let briefs: BriefsCloseService;
  const tokens: Record<string, string> = {};
  let dgId = "";
  let vetId = "";
  let asstId = "";
  let accId = "";
  let clientId = "";
  let billId = "";

  const agent = () => request(app.getHttpServer());
  const authed = (t: string) => ({
    get: (u: string) => agent().get(u).set("Authorization", `Bearer ${t}`),
    post: (u: string) => agent().post(u).set("Authorization", `Bearer ${t}`),
  });
  const login = async (email: string) => {
    const res = await agent().post("/api/auth/login").send({ email, password: PASSWORD });
    expect(res.status).toBe(200);
    return res.body.accessToken as string;
  };
  const waitFor = async (pred: () => boolean | Promise<boolean>, budgetMs = 10_000) => {
    for (let i = 0, n = Math.ceil(budgetMs / 200); i < n; i++) {
      if (await pred()) return true;
      await new Promise((r) => setTimeout(r, 200));
    }
    return false;
  };
  const state = async (token = tokens.dg) => (await authed(token).get("/api/state")).body.data as DemoDB;
  const op = (name: string, input: unknown, token = tokens.dg) => authed(token).post("/api/ops").send(opBody(name, input));

  beforeAll(async () => {
    if (!TEST_DB_URL) throw new Error("DATABASE_URL_TEST est vide : remplissez apps/api/.env avec l'adresse directe de cliva_test.");
    execSync("pnpm exec prisma migrate deploy", { env: { ...process.env, DIRECT_URL: TEST_DB_URL }, stdio: "inherit" });
    prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString: TEST_DB_URL }) });
    const passwordHash = await hash(PASSWORD);

    const seed = stripDemoPasswords(createSeed(new Date())) as DemoDB;
    const data = reduced(structuredClone(seed), ["clients", "suppliers", "bills", "approvals", "notifications", "audit"]);
    const dg = data.users.find((u) => u.roleId === "dg")!;
    const vet = data.users.find((u) => u.roleId === "vet" && u.active)!;
    const asst = data.users.find((u) => u.roleId === "assistant" && u.active)!;
    const acc = data.users.find((u) => u.roleId === "accueil" && u.active)!;
    dgId = dg.id;
    vetId = vet.id;
    asstId = asst.id;
    accId = acc.id;
    clientId = data.clients.find((c) => c.status === "actif")!.id;
    // Dette ouverte sans paiement, créée exprès pour le scénario « élément modifié ».
    const today = new Date().toISOString().slice(0, 10);
    data.bills = [{
      id: "bill-e2e-briefs", code: "DET-E2E-1", supplierId: data.suppliers[0]!.id, kind: "prestation",
      ref: "F-BIRCOVET-E2E", label: "Prestation e2e", date: today, dueDate: "2030-01-01",
      amount: 50000, lines: [], payAsSold: false, payments: [], status: "ouverte",
      createdAt: new Date().toISOString().slice(0, 19), createdById: data.users.find((u) => u.roleId === "dg")!.id,
    }];
    billId = "bill-e2e-briefs";

    // v106-4 : entités du catalogue étendu (dépense, encaissement, mouvement de
    // stock, ordonnance, rendez-vous, photo de patient) — mêmes formes que
    // scripts/test-business-rules.ts.
    const accE2e = "acc-e2e-aval";
    const patE2e = data.patients[0]!;
    const lotE2e = data.lots[0]!;
    data.settings.lockedUntil = undefined;
    data.closings = [];
    data.accounts = [{ ...data.accounts[0]!, id: accE2e, openingDate: today, openingBalance: 100000 }];
    data.expenses = [
      { id: "exp-e2e", code: "DEP-E2E-1", category: "test", amount: 400, date: today, accountId: accE2e, requestedById: vetId, status: "approuvee", label: "Test e2e", withinDelegation: true },
      { id: "exp-e2e-2", code: "DEP-E2E-2", category: "test", amount: 500, date: today, accountId: accE2e, requestedById: vetId, status: "approuvee", label: "Test DG", withinDelegation: true },
    ];
    data.payments = [{ id: "pay-e2e", code: "ENC-E2E-1", opKey: "op-e2e-pay", date: today, accountId: accE2e, amount: 1250, allocations: [], clientId, userId: vetId, method: "especes", kind: "acompte", note: "", reference: "" }];
    lotE2e.qtyAvailable = 10;
    data.movements = [{ id: "move-e2e", lotId: lotE2e.id, productId: lotE2e.productId, establishmentId: lotE2e.establishmentId, date: today, type: "correction", qty: -3, note: "", opKey: "mv-e2e-1", userId: vetId }];
    patE2e.photos = [{ id: "ph-e2e", date: today, dataUrl: "data:image/png;base64,AA==", caption: "Photo e2e" }];
    const appt0 = data.appointments[0]!;
    Object.assign(appt0, { id: "rdv-e2e", status: "confirme", queueStatus: "attendu", cancelReason: undefined, clientId, patientId: patE2e.id });
    const rx0 = data.prescriptions[0]!;
    Object.assign(rx0, { id: "rx-e2e", code: "ORD-E2E-1", status: "validee", patientId: patE2e.id, clientId: patE2e.ownerId, vetId, authorId: vetId, deliveries: [] });
    data.prescriptions.push({ ...rx0, id: "rx-e2e-2", code: "ORD-E2E-2" });
    const appt2 = { ...appt0, id: "rdv-e2e-2" };
    data.appointments.push(appt2);

    await prisma.clinic.upsert({
      where: { id: CLINIC },
      update: { name: "Clinique fiches (test)" },
      create: { id: CLINIC, name: "Clinique fiches (test)", country: "CI", licenseStatus: "active" },
    });
    await prisma.clinicState.upsert({
      where: { clinicId: CLINIC },
      update: { data: data as object, schemaVersion: SCHEMA_VERSION, version: { increment: 1 } },
      create: { clinicId: CLINIC, version: 1, schemaVersion: SCHEMA_VERSION, data: data as object },
    });
    // Cabinet sans DG actif : aucune fiche ne doit être produite.
    const noDg = reduced(structuredClone(seed));
    noDg.users.forEach((u) => { if (u.roleId === "dg") u.active = false; });
    await prisma.clinic.upsert({
      where: { id: CLINIC_NO_DG },
      update: { name: "Clinique sans DG (test)" },
      create: { id: CLINIC_NO_DG, name: "Clinique sans DG (test)", country: "CI", licenseStatus: "active" },
    });
    await prisma.clinicState.upsert({
      where: { clinicId: CLINIC_NO_DG },
      update: { data: noDg as object, schemaVersion: SCHEMA_VERSION, version: { increment: 1 } },
      create: { clinicId: CLINIC_NO_DG, version: 1, schemaVersion: SCHEMA_VERSION, data: noDg as object },
    });
    // Cabinet dédié au test du déclencheur /api/health/live (état réduit).
    await prisma.clinic.upsert({
      where: { id: CLINIC_LIVE },
      update: { name: "Clinique live (test)" },
      create: { id: CLINIC_LIVE, name: "Clinique live (test)", country: "CI", licenseStatus: "active" },
    });
    await prisma.clinicState.upsert({
      where: { clinicId: CLINIC_LIVE },
      update: { data: reduced(structuredClone(seed)) as object, schemaVersion: SCHEMA_VERSION, version: { increment: 1 } },
      create: { clinicId: CLINIC_LIVE, version: 1, schemaVersion: SCHEMA_VERSION, data: reduced(structuredClone(seed)) as object },
    });
    for (const [userId, email, roleId] of [
      [dgId, "dg.briefs.e2e@cliva.demo", "dg"],
      [vetId, "vet.briefs.e2e@cliva.demo", "vet"],
      [asstId, "asst.briefs.e2e@cliva.demo", "assistant"],
      [accId, "acc.briefs.e2e@cliva.demo", "accueil"],
    ] as [string, string, string][]) {
      await prisma.account.upsert({
        where: { clinicId_userId: { clinicId: CLINIC, userId } },
        update: { passwordHash, active: true },
        create: { clinicId: CLINIC, userId, email, passwordHash, roleId, active: true },
      });
    }

    process.env.DATABASE_URL = TEST_DB_URL;
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PUSH_TRANSPORT)
      .useValue({ send: async () => undefined })
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    briefs = app.get(BriefsCloseService);
    tokens.dg = await login("dg.briefs.e2e@cliva.demo");
    tokens.vet = await login("vet.briefs.e2e@cliva.demo");
    tokens.asst = await login("asst.briefs.e2e@cliva.demo");
    tokens.acc = await login("acc.briefs.e2e@cliva.demo");
  });

  afterAll(async () => {
    await prisma?.clinic.deleteMany({ where: { id: { in: [CLINIC, CLINIC_NO_DG, CLINIC_LIVE] } } });
    await prisma?.$disconnect();
    await app?.close();
  });

  it("fiches du soir : production, déclencheur /api/health/live, idempotence, notification au DG seul", async () => {
    const day = expectedBriefDay(new Date());
    // a) Mécanisme (instant réel) : la fiche du jour est créée.
    expect(await briefs.close(CLINIC)).toBe(day);
    const s = await state();
    const brief = (s.staffBriefs ?? []).find((b) => b.day === day)!;
    expect(brief.rows.length).toBeGreaterThan(0);
    const notif = s.notifications.find((n) => n.id === `staff:${day}`)!;
    expect(notif.title).toContain("Rapports individuels");
    const activeDgs = s.users.filter((u) => u.roleId === "dg" && u.active).map((u) => u.id);
    expect(new Set(notif.toUserIds)).toEqual(new Set(activeDgs));
    expect(await prisma.operation.count({ where: { clinicId: CLINIC, name: "systeme.fiches-du-soir", opKey: `fiches-du-soir:${day}` } })).toBe(1);

    // b) Deuxième déclenchement le même soir : rien de plus.
    expect(await briefs.close(CLINIC)).toBeNull();
    expect(await prisma.operation.count({ where: { clinicId: CLINIC, name: "systeme.fiches-du-soir" } })).toBe(1);

    // c) La route de vie déclenche la production sur un autre cabinet
    //    (cron-job.org toutes les 10 min en prod) ; garde mémoire pour le reste.
    //    (clinique en mode document : la fiche se lit dans clinic_states.data)
    const liveBriefs = async () => {
      const row = await prisma.clinicState.findUnique({ where: { clinicId: CLINIC_LIVE }, select: { data: true } });
      return ((row?.data as DemoDB | undefined)?.staffBriefs ?? []).length;
    };
    expect((await agent().get("/api/health/live")).status).toBe(200);
    expect(await waitFor(async () => (await liveBriefs()) > 0, 60_000)).toBe(true);
    expect((await agent().get("/api/health/live")).status).toBe(200);
    await new Promise((r) => setTimeout(r, 500));
    expect(await liveBriefs()).toBe(1);
    expect((await state()).staffBriefs!.filter((b) => b.day === day)).toHaveLength(1);
    expect((await state()).notifications.filter((n) => n.id === `staff:${day}`)).toHaveLength(1);

    // d) Rattrapage : un instant avant 20 h clôt la veille de cet instant.
    const past = new Date();
    past.setUTCDate(past.getUTCDate() - 2);
    past.setUTCHours(10, 0, 0, 0);
    const catchUpDay = expectedBriefDay(past);
    expect(await briefs.close(CLINIC, past)).toBe(catchUpDay);
    expect((await state()).staffBriefs!.some((b) => b.day === catchUpDay)).toBe(true);

    // e) Sans DG actif : rien.
    expect(await briefs.close(CLINIC_NO_DG)).toBeNull();
    expect(await prisma.operation.count({ where: { clinicId: CLINIC_NO_DG, name: "systeme.fiches-du-soir" } })).toBe(0);
  });

  it("fiches du soir : retirées de l'état des rôles autres que le DG", async () => {
    const dg = await state(tokens.dg);
    const asst = await state(tokens.asst);
    expect(dg.staffBriefs!.length).toBeGreaterThan(0);
    expect(asst.staffBriefs ?? []).toHaveLength(0);
    expect(asst.notifications.some((n) => n.id.startsWith("staff:"))).toBe(false);
  });

  it("suppressions : demande → rien ; refus ; approbation → exécution unique ; élément modifié → refus ; mode Interdit → refus direct", async () => {
    // Réglage des autorisations : réservé au DG (vet → 403).
    expect((await op("avals.suppression.regler", { userId: vetId, kind: "client", mode: "demande" }, tokens.vet)).status).toBe(403);
    expect((await op("avals.suppression.regler", { userId: vetId, kind: "client", mode: "demande" })).body.ok).toBe(true);

    // Demande par le vétérinaire : rien ne change dans l'état.
    const ask = await op("avals.suppression.demander", { kind: "client", id: clientId, reason: "Fiche en double" }, tokens.vet);
    expect(ask.body.ok).toBe(true);
    const s1 = await state();
    expect(s1.clients.find((c) => c.id === clientId)!.status).toBe("actif");
    const approval = s1.approvals!.find((a) => a.id === ask.body.data)!;
    expect(approval.status).toBe("en_attente");
    expect(approval.requestedById).toBe(vetId);
    expect(approval.removal).toMatchObject({ kind: "client" });

    // Suppression directe en mode « demande » : refusée côté service.
    const direct = await op("clients.archiver", { id: clientId, archived: true, reason: "contournement" }, tokens.vet);
    expect(direct.body.ok).toBe(false);
    // Un autre rôle ne peut pas décider (garde serveur : module admin → 403).
    expect((await op("avals.decider", { id: approval.id, decision: "approuvee", note: "" }, tokens.vet)).status).toBe(403);

    // Refus du DG : le client ne bouge pas.
    expect((await op("avals.decider", { id: approval.id, decision: "refusee", note: "Client distinct" })).body.ok).toBe(true);
    expect((await state()).clients.find((c) => c.id === clientId)!.status).toBe("actif");

    // Élément modifié entre la demande et la décision → refus (sur la dette :
    // la version figée contient l'échéance, que le DG corrige entre-temps).
    expect((await op("avals.suppression.regler", { userId: vetId, kind: "dette", mode: "demande" })).body.ok).toBe(true);
    const askBill = await op("avals.suppression.demander", { kind: "dette", id: billId, reason: "Doublon de facture fournisseur" }, tokens.vet);
    expect(askBill.body.ok).toBe(true);
    const corr = await op("dettes.corriger", { id: billId, reason: "Échéance corrigée", label: "Prestation e2e", ref: "F-BIRCOVET-E2E", amount: 50000, dueDate: "2030-02-02" });
    expect(corr.body.ok).toBe(true);
    const stale = await op("avals.decider", { id: askBill.body.data, decision: "approuvee", note: "" });
    expect(stale.body.ok).toBe(false);
    expect((await state()).bills!.find((b) => b.id === billId)!.status).toBe("ouverte");
    // La demande reste en attente : le DG la refuse explicitement avant la nouvelle.
    expect((await op("avals.decider", { id: askBill.body.data, decision: "refusee", note: "Élément modifié" })).body.ok).toBe(true);

    // Approbation : exécution unique — la dette est annulée, une seconde décision est refusée.
    const askBill2 = await op("avals.suppression.demander", { kind: "dette", id: billId, reason: "Doublon confirmé" }, tokens.vet);
    expect(askBill2.body.ok).toBe(true);
    const approve = await op("avals.decider", { id: askBill2.body.data, decision: "approuvee", note: "" });
    expect(approve.body.ok).toBe(true);
    const s2 = await state();
    expect(s2.bills!.find((b) => b.id === billId)!.status).toBe("annulee");
    expect(s2.approvals!.find((a) => a.id === askBill2.body.data)!.status).toBe("approuvee");
    const again = await op("avals.decider", { id: askBill2.body.data, decision: "approuvee", note: "" });
    expect(again.body.ok).toBe(false);

    // Mode « Interdit » : la demande ET la suppression directe sont refusées.
    expect((await op("avals.suppression.regler", { userId: vetId, kind: "produit", mode: "bloque" })).body.ok).toBe(true);
    expect((await op("avals.suppression.demander", { kind: "produit", id: "prd-x", reason: "Test" }, tokens.vet)).body.ok).toBe(false);
  });

  it("v106-4 : catalogue étendu côté serveur — 6 types, modes, directorRemoval réservé au DG", async () => {
    const patId = (await state()).patients.find((p) => p.photos?.some((x) => x.id === "ph-e2e"))!.id;

    // Modes par utilisateur : le compte accueil demande (il voit finances et
    // encaissements dans la matrice de production, contrairement au vétérinaire),
    // le vétérinaire fait les tentatives d'appel direct (ordonnance à valider…).
    expect((await op("avals.suppression.regler", { userId: accId, kind: "all", mode: "demande" })).body.ok).toBe(true);
    expect((await op("avals.suppression.regler", { userId: vetId, kind: "all", mode: "demande" })).body.ok).toBe(true);

    // 1) Mode « Accord du DG » sur chaque type : la demande ne change rien,
    //    la validation exécute une seule fois.
    for (const [kind, id] of [
      ["depense", "exp-e2e"], ["encaissement", "pay-e2e"], ["mouvement", "move-e2e"],
      ["ordonnance", "rx-e2e"], ["rdv", "rdv-e2e"], ["photoPatient", JSON.stringify([patId, "ph-e2e"])],
    ] as [string, string][]) {
      const ask = await op("avals.suppression.demander", { kind, id, reason: "Erreur de saisie e2e" }, tokens.acc);
      expect(ask.body.ok).toBe(true);
      const sAsk = await state();
      expect(sAsk.approvals!.find((a) => a.id === ask.body.data)!.status).toBe("en_attente");
      // Rien n'a changé avant la décision.
      if (kind === "depense") expect(sAsk.expenses.find((x) => x.id === "exp-e2e")!.status).toBe("approuvee");
      if (kind === "encaissement") expect(sAsk.payments.some((p) => p.id === "pay-e2e")).toBe(true);
      if (kind === "ordonnance") expect(sAsk.prescriptions.find((x) => x.id === "rx-e2e")!.status).toBe("validee");
      if (kind === "rdv") expect(sAsk.appointments.find((x) => x.id === "rdv-e2e")!.status).toBe("confirme");
      if (kind === "photoPatient") expect(sAsk.patients.find((p) => p.id === patId)!.photos.some((x) => x.id === "ph-e2e")).toBe(true);
      const approve = await op("avals.decider", { id: ask.body.data, decision: "approuvee", note: "" });
      expect(approve.body.ok).toBe(true);
      const sDone = await state();
      if (kind === "depense") expect(sDone.expenses.find((x) => x.id === "exp-e2e")!.status).toBe("rejetee");
      if (kind === "encaissement") {
        expect(sDone.payments.some((p) => p.id === "pay-e2e")).toBe(false);
        expect(sDone.voidReceipts!.some((r) => r.id === "pay-e2e" && r.payment.amount === 1250)).toBe(true);
      }
      if (kind === "mouvement") {
        expect(sDone.movements.some((m) => m.opKey === "undo-move:move-e2e" && m.qty === 3)).toBe(true);
        expect(sDone.lots.find((l) => l.id === sDone.movements.find((m) => m.id === "move-e2e")!.lotId)!.qtyAvailable).toBe(13);
      }
      if (kind === "ordonnance") expect(sDone.prescriptions.find((x) => x.id === "rx-e2e")!.status).toBe("annulee");
      if (kind === "rdv") expect(sDone.appointments.find((x) => x.id === "rdv-e2e")!.status).toBe("annule");
      if (kind === "photoPatient") expect(sDone.patients.find((p) => p.id === patId)!.photos.some((x) => x.id === "ph-e2e")).toBe(false);
      // Exécution unique : une seconde décision est refusée.
      expect((await op("avals.decider", { id: ask.body.data, decision: "approuvee", note: "" })).body.ok).toBe(false);
    }

    // 2) Appel direct en mode « demande » : refus « Demande de validation requise. »
    //    (les types avec un service direct : ordonnance, rendez-vous, photo).
    expect((await op("prescriptions.annuler", { id: "rx-e2e-2", reason: "contournement" }, tokens.vet)).body.ok).toBe(false);
    expect((await op("agenda.annulerRdv", { id: "rdv-e2e-2", reason: "contournement" }, tokens.vet)).body.ok).toBe(false);

    // 3) Mode « Interdit » : la demande ET l'appel direct sont refusés.
    expect((await op("avals.suppression.regler", { userId: accId, kind: "ordonnance", mode: "bloque" })).body.ok).toBe(true);
    expect((await op("avals.suppression.regler", { userId: vetId, kind: "ordonnance", mode: "bloque" })).body.ok).toBe(true);
    expect((await op("avals.suppression.demander", { kind: "ordonnance", id: "rx-e2e-2", reason: "Encore" }, tokens.acc)).body.ok).toBe(false);
    expect((await op("prescriptions.annuler", { id: "rx-e2e-2", reason: "contournement" }, tokens.vet)).body.ok).toBe(false);

    // 4) Mode « Selon le profil » : le service direct applique ses règles normales.
    expect((await op("avals.suppression.regler", { userId: vetId, kind: "ordonnance", mode: "role" })).body.ok).toBe(true);
    expect((await op("avals.suppression.regler", { userId: accId, kind: "ordonnance", mode: "role" })).body.ok).toBe(true);
    expect((await op("avals.suppression.demander", { kind: "ordonnance", id: "rx-e2e-2", reason: "Encore" }, tokens.acc)).body.ok).toBe(false);
    expect((await op("prescriptions.annuler", { id: "rx-e2e-2", reason: "Doublon réel" }, tokens.vet)).body.ok).toBe(true);

    // 5) directorRemoval : DG uniquement, motif obligatoire, version exacte.
    expect((await op("avals.suppression.appliquer", { kind: "depense", id: "exp-e2e-2", reason: "Doublon", version: "x" }, tokens.vet)).status).toBe(403);
    expect((await op("avals.suppression.appliquer", { kind: "depense", id: "exp-e2e-2", reason: "x", version: "x" })).body.ok).toBe(false);
    expect((await op("avals.suppression.appliquer", { kind: "depense", id: "exp-e2e-2", reason: "Doublon", version: "mauvaise" })).body.ok).toBe(false);
    const sNow = await state();
    const dgUser = sNow.users.find((u) => u.roleId === "dg") as User;
    const version = extendedTarget(sNow, dgUser, "depense", "exp-e2e-2").version;
    expect((await op("avals.suppression.appliquer", { kind: "depense", id: "exp-e2e-2", reason: "Doublon confirmé", version })).body.ok).toBe(true);
    expect((await state()).expenses.find((x) => x.id === "exp-e2e-2")!.status).toBe("rejetee");
  });

  it("v119 : alertes d'agenda — produites par le serveur, idempotentes, rien sans nouveauté", async () => {
    const agenda = app.get(AgendaAlertsService);
    const ops = () => prisma.operation.count({ where: { clinicId: CLINIC_LIVE, name: "systeme.alertes-agenda" } });
    const liveState = async () => (await prisma.clinicState.findUnique({ where: { clinicId: CLINIC_LIVE }, select: { data: true } }))!.data as unknown as DemoDB;
    const agendaNotifs = async () => ((await liveState()).notifications ?? []).filter((n) => n.rule?.startsWith("agenda"));

    // Événement d'équipe dans ~50 min → alerte « à l'approche » (étape 60 min) attendue.
    const live = await liveState();
    const start = isoLocal(new Date(Date.now() + 50 * 60_000));
    live.agendaEvents = [{
      id: "evt-e2e-agenda", ownerId: live.users.find((u) => u.roleId === "dg")!.id, kind: "reunion",
      title: "Réunion e2e", start, end: start, participantIds: [], visibility: "equipe",
      othersSee: "occupe", blocksAppointments: false, createdAt: start,
    }] as never;
    // version+1 : le cache d'état (étiqueté par version) recharge et voit l'événement.
    await prisma.clinicState.update({ where: { clinicId: CLINIC_LIVE }, data: { data: live as object, version: { increment: 1 } } });

    // Le journal est dédupliqué par tranche de 5 min : un tick de /api/health/live
    // (test « fiches du soir ») a pu déjà journaliser pour ce cabinet dans la même
    // tranche. Repartir d'un compte propre pour une assertion déterministe.
    await prisma.operation.deleteMany({ where: { clinicId: CLINIC_LIVE, name: "systeme.alertes-agenda" } });

    // a) Scan contrôlé : l'alerte part, une ligne Operation est journalisée.
    const ops0 = await ops();
    expect(await agenda.scan(CLINIC_LIVE, new Date())).toBeGreaterThan(0);
    expect((await agendaNotifs()).some((n) => n.id.includes("evt-e2e-agenda"))).toBe(true);
    expect(await ops()).toBe(ops0 + 1);
    expect((await liveState()).agendaAlertLog?.["agenda:evt:evt-e2e-agenda:" + start + ":60"]).toBeTruthy();

    // b) Rejeu immédiat : delta vide → aucune écriture, aucune ligne de plus.
    expect(await agenda.scan(CLINIC_LIVE, new Date())).toBe(0);
    expect(await ops()).toBe(ops0 + 1);

    // c) La route de vie ne crée rien de plus pour ce cabinet (delta vide).
    expect((await agent().get("/api/health/live")).status).toBe(200);
    await new Promise((r) => setTimeout(r, 3_000));
    expect(await ops()).toBe(ops0 + 1);
  });
});
