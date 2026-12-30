// Tests e2e : mot de passe oublié (code du DG, codes de secours, blocage), droit « Chiffres » et sous-rôles
// appliqués par le serveur (GET /api/state). Base Neon de TEST (DATABASE_URL_TEST → cliva_test).
import "reflect-metadata";
import "dotenv/config";
import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { hash } from "@node-rs/argon2";
import { PrismaNeon } from "@prisma/adapter-neon";
import request from "supertest";
import { createSeed, stripDemoPasswords, SCHEMA_VERSION, type DemoDB } from "@cliva/core";
import { PrismaClient } from "../src/generated/prisma/client";
import { AppModule } from "../src/app.module";
import { configureApp } from "../src/app.setup";
import { PUSH_TRANSPORT, type PushTransport } from "../src/push/push.transport";

const TEST_DB_URL = process.env.DATABASE_URL_TEST;
const PASSWORD = "MotDePasse-Test!1";
const NEW_PASSWORD = "NouveauMotDePasse-42";
const CLINIC = "00000000-0000-4000-8000-0000000000c7";
const DG_EMAIL = "dg.recup.e2e@cliva.demo";
const ASST_EMAIL = "asst.recup.e2e@cliva.demo";
const ACC_EMAIL = "acc.recup.e2e@cliva.demo";

describe("Mot de passe oublié, droit Chiffres et sous-rôles (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let tokenDg: string;
  const pushed: string[] = [];
  const recorder: PushTransport = { async send(t) { pushed.push(t.endpoint); return 201; } };

  const agent = () => request(app.getHttpServer());
  const authed = (token: string) => ({
    get: (url: string) => agent().get(url).set("Authorization", `Bearer ${token}`),
    post: (url: string) => agent().post(url).set("Authorization", `Bearer ${token}`),
  });
  const login = async (email: string, password = PASSWORD) => agent().post("/api/auth/login").send({ email, password });
  const op = (token: string, name: string, input: unknown) =>
    authed(token).post("/api/ops").send({ opKey: randomUUID(), name, input, clientNow: new Date().toISOString() });

  beforeAll(async () => {
    if (!TEST_DB_URL) throw new Error("DATABASE_URL_TEST est vide.");
    execSync("pnpm exec prisma migrate deploy", { env: { ...process.env, DIRECT_URL: TEST_DB_URL }, stdio: "inherit" });
    prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString: TEST_DB_URL }) });
    const passwordHash = await hash(PASSWORD);
    const seed = stripDemoPasswords(createSeed(new Date())) as DemoDB;
    const small = { ...seed } as Record<string, unknown>;
    for (const [k, v] of Object.entries(small)) if (Array.isArray(v) && !["users", "establishments", "products", "invoices", "lots", "payments", "accounts"].includes(k)) small[k] = v.slice(0, 1);
    // Les produits ont un prix d'achat réel ; les factures ont des auteurs variés.
    const data = small as unknown as DemoDB;
    await prisma.clinic.upsert({ where: { id: CLINIC }, update: {}, create: { id: CLINIC, name: "Clinique récupération (test)", country: "CI", licenseStatus: "trial" } });
    await prisma.clinicState.upsert({
      where: { clinicId: CLINIC },
      update: { data: data as object, schemaVersion: SCHEMA_VERSION, version: { increment: 1 } },
      create: { clinicId: CLINIC, version: 1, schemaVersion: SCHEMA_VERSION, data: data as object },
    });
    await prisma.account.deleteMany({ where: { clinicId: CLINIC } });
    for (const [userId, email, roleId] of [["u-dg", DG_EMAIL, "dg"], ["u-asst1", ASST_EMAIL, "assistant"], ["u-acc", ACC_EMAIL, "accueil"]] as const) {
      await prisma.account.create({ data: { clinicId: CLINIC, userId, email, passwordHash, roleId, active: true } });
    }
    process.env.DATABASE_URL = TEST_DB_URL;
    process.env.VAPID_PUBLIC_KEY = "x"; // inactif : dispatch ne fait rien sans clés complètes
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(PUSH_TRANSPORT).useValue(recorder).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    tokenDg = (await login(DG_EMAIL)).body.accessToken as string;
  });

  afterAll(async () => {
    await prisma?.clinic.deleteMany({ where: { id: CLINIC } });
    await prisma?.$disconnect();
    await app?.close();
  });

  it("POST /auth/forgot : réponse identique (compte existant ou non), le DG est prévenu pour un compte existant", async () => {
    const known = await agent().post("/api/auth/forgot").send({ email: ASST_EMAIL });
    const unknown = await agent().post("/api/auth/forgot").send({ email: "personne@inconnu.example" });
    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(known.body).toEqual(unknown.body);
    const state = (await authed(tokenDg).get("/api/state")).body.data as DemoDB;
    const n = state.notifications.find((x) => x.title === "Mot de passe oublié");
    expect(n).toBeTruthy();
    expect(n!.toRoles).toContain("dg");
    // Au plus une alerte par compte et par tranche de 10 minutes.
    await agent().post("/api/auth/forgot").send({ email: ASST_EMAIL });
    const again = (await authed(tokenDg).get("/api/state")).body.data as DemoDB;
    expect(again.notifications.filter((x) => x.title === "Mot de passe oublié")).toHaveLength(1);
    expect((await agent().post("/api/auth/forgot").send({ email: "pas-un-email" })).status).toBe(400);
  });

  it("code du DG : réservé au DG, usage unique, 10 caractères minimum, sessions révoquées", async () => {
    const tokenAsst = (await login(ASST_EMAIL)).body.accessToken as string;
    expect((await authed(tokenAsst).post("/api/accounts/u-dg/reset-code")).status).toBe(403);
    expect((await agent().post("/api/accounts/u-asst1/reset-code")).status).toBe(401);

    const res = await authed(tokenDg).post("/api/accounts/u-asst1/reset-code");
    expect(res.status).toBe(200);
    const { code } = res.body as { code: string; expiresAt: string };
    expect(code).toMatch(/^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
    expect(new Date(res.body.expiresAt).getTime() - Date.now()).toBeLessThanOrEqual(30 * 60_000);
    // Jamais en clair en base.
    const rows = await prisma.passwordResetCode.findMany({ where: { account: { clinicId: CLINIC, userId: "u-asst1" } } });
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toContain(code.replace("-", ""));

    expect((await agent().post("/api/auth/reset-with-code").send({ email: ASST_EMAIL, code, nouveauMotDePasse: "court" })).status).toBe(400);
    const ok = await agent().post("/api/auth/reset-with-code").send({ email: ASST_EMAIL, code, nouveauMotDePasse: NEW_PASSWORD });
    expect(ok.status).toBe(200);
    expect(ok.body.codesSecoursRestants).toBeNull();
    // Usage unique, anciennes sessions révoquées, nouveau mot de passe actif.
    expect((await agent().post("/api/auth/reset-with-code").send({ email: ASST_EMAIL, code, nouveauMotDePasse: "Autre-mot-de-passe-1" })).status).toBe(401);
    expect((await login(ASST_EMAIL)).status).toBe(401);
    expect((await login(ASST_EMAIL, NEW_PASSWORD)).status).toBe(200);
    expect((await authed(tokenAsst).get("/api/auth/me")).status).toBe(401); // v133 : la session révoquée coupe aussi le jeton d'accès (15 min), tout de suite
    const revoked = await prisma.refreshToken.count({ where: { account: { clinicId: CLINIC, userId: "u-asst1" }, revokedAt: null } });
    expect(revoked).toBe(1); // seule la session ouverte après le changement reste active
  });

  it("codes de secours : générés à la demande, hachés, à usage unique ; un code du DG expiré est refusé", async () => {
    const tokenAcc = (await login(ACC_EMAIL)).body.accessToken as string;
    expect((await authed(tokenAcc).get("/api/auth/backup-codes")).body.remaining).toBe(0);
    const gen = await authed(tokenAcc).post("/api/auth/backup-codes");
    expect(gen.status).toBe(200);
    const codes = gen.body.codes as string[];
    expect(codes).toHaveLength(8);
    expect(new Set(codes).size).toBe(8);
    expect((await authed(tokenAcc).get("/api/auth/backup-codes")).body.remaining).toBe(8);
    const stored = JSON.stringify(await prisma.passwordResetCode.findMany({ where: { account: { clinicId: CLINIC, userId: "u-acc" } } }));
    for (const c of codes) expect(stored).not.toContain(c.replace("-", ""));

    const ok = await agent().post("/api/auth/reset-with-code").send({ email: ACC_EMAIL, code: codes[0].toLowerCase(), nouveauMotDePasse: NEW_PASSWORD });
    expect(ok.status).toBe(200);
    expect(ok.body.codesSecoursRestants).toBe(7);
    expect((await agent().post("/api/auth/reset-with-code").send({ email: ACC_EMAIL, code: codes[0], nouveauMotDePasse: NEW_PASSWORD })).status).toBe(401);

    // Code du DG expiré : refusé.
    const dgCode = (await authed(tokenDg).post("/api/accounts/u-acc/reset-code")).body.code as string;
    await prisma.passwordResetCode.updateMany({ where: { account: { clinicId: CLINIC, userId: "u-acc" }, kind: "dg" }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await agent().post("/api/auth/reset-with-code").send({ email: ACC_EMAIL, code: dgCode, nouveauMotDePasse: NEW_PASSWORD })).status).toBe(401);
  });

  it("5 codes faux → compte bloqué : même le bon code est refusé pendant le blocage", async () => {
    // Fenêtre du throttler par IP (10 / minute) : on repart d'un compteur vide.
    await new Promise((r) => setTimeout(r, 61_000));
    const good = (await authed(tokenDg).post("/api/accounts/u-asst1/reset-code")).body.code as string;
    for (let i = 0; i < 5; i++) {
      const bad = await agent().post("/api/auth/reset-with-code").send({ email: ASST_EMAIL, code: "AAAAA-AAAAA", nouveauMotDePasse: NEW_PASSWORD });
      expect(bad.status).toBe(401);
    }
    const locked = await agent().post("/api/auth/reset-with-code").send({ email: ASST_EMAIL, code: good, nouveauMotDePasse: NEW_PASSWORD });
    expect(locked.status).toBe(401);
    const acc = await prisma.account.findUnique({ where: { clinicId_userId: { clinicId: CLINIC, userId: "u-asst1" } } });
    expect(acc!.resetLockedUntil!.getTime()).toBeGreaterThan(Date.now());
    // Levée du blocage (simulée) : le bon code fonctionne de nouveau.
    await prisma.account.update({ where: { id: acc!.id }, data: { resetLockedUntil: null } });
    expect((await agent().post("/api/auth/reset-with-code").send({ email: ASST_EMAIL, code: good, nouveauMotDePasse: "Encore-un-mot-de-passe-9" })).status).toBe(200);
  });

  it("sous-rôle sans « f » : GET /api/state ne contient aucun montant confidentiel ; plafonné au rôle de base", async () => {
    const created = await op(tokenDg, "admin.sousRole.creer", { parent: "accueil", label: "Accueil sans chiffres" });
    expect(created.body.ok).toBe(true);
    const id = created.body.data.id as string;
    for (const m of ["stock", "achats", "facturation", "finances", "dashboard", "rapports", "clients"]) {
      const st = (await authed(tokenDg).get("/api/state")).body.data as DemoDB;
      const cur = st.settings.permissions![id as never]?.[m] ?? "";
      if (!cur) continue;
      expect((await op(tokenDg, "admin.permissions.modifier", { role: id, module: m, letters: cur.replace("f", "") })).body.ok).toBe(true);
    }
    // Au-delà du rôle de base : refusé (l'accueil n'a pas l'administration).
    const beyond = await op(tokenDg, "admin.permissions.modifier", { role: id, module: "admin", letters: "rcuvea" });
    expect(beyond.body.ok).toBe(false);
    expect((await op(tokenDg, "admin.utilisateur.role", { userId: "u-acc", roleId: id })).body.ok).toBe(true);

    const tokenSub = (await login(ACC_EMAIL, "Encore-un-mot-de-passe-9")).body.accessToken ?? (await login(ACC_EMAIL, NEW_PASSWORD)).body.accessToken;
    const full = (await authed(tokenDg).get("/api/state")).body.data as DemoDB;
    const sub = (await authed(tokenSub as string).get("/api/state")).body.data as DemoDB;
    expect(full.products.some((p) => p.purchasePrice > 0)).toBe(true);
    expect(sub.products.every((p) => p.purchasePrice === 0)).toBe(true);
    expect(sub.lots.every((l) => l.unitCost === 0)).toBe(true);
    expect(sub.invoices.every((i) => i.authorId === "u-acc" || i.saleInfo?.sellerId === "u-acc")).toBe(true);
    expect(sub.payments.every((p) => p.userId === "u-acc")).toBe(true);
    expect(sub.accounts.every((a) => a.openingBalance === 0)).toBe(true);
    expect((sub.fixedCharges ?? []).length).toBe(0);
    expect(sub.trash ?? []).toHaveLength(0);
    // Le sous-rôle n'administre rien : une opération d'administration est refusée par le serveur.
    expect((await op(tokenSub as string, "admin.permissions.modifier", { role: id, module: "stock", letters: "rcuvea" })).status).toBe(403);
  });
});
