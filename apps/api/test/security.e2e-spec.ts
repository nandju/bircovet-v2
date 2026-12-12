// Sécurité A (e2e) : journal des connexions et double authentification TOTP.
// Aucun appel extérieur ; TOKEN_ENC_KEY est posée pour le chiffrement des secrets.
import "reflect-metadata";
import "dotenv/config";
import { execSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { INestApplication } from "@nestjs/common";
import { ThrottlerGuard } from "@nestjs/throttler";
import { Test } from "@nestjs/testing";
import { hash } from "@node-rs/argon2";
import { PrismaNeon } from "@prisma/adapter-neon";
import request from "supertest";
import { createSeed, SCHEMA_VERSION, stripDemoPasswords, type DemoDB } from "@cliva/core";
import { PrismaClient } from "../src/generated/prisma/client";
import { AppModule } from "../src/app.module";
import { configureApp } from "../src/app.setup";
import { base32Decode, base32Encode, hotp, totpStep } from "../src/auth/totp";

const TEST_DB_URL = process.env.DATABASE_URL_TEST;
const CLINIC = "00000000-0000-4000-8000-000000000077";
const PASSWORD = "MotDePasse-Test!1";

const DG_EMAIL = "sec.dg@cliva.demo";
const MFA_EMAIL = "sec.mfa@cliva.demo"; // activera la double authentification
const RST_EMAIL = "sec.rst@cliva.demo"; // double authentification réinitialisée par le DG
const LCK_EMAIL = "sec.lck@cliva.demo"; // 5 échecs → blocage + alerte DG
const POL_EMAIL = "sec.pol@cliva.demo"; // règle « obligatoire pour ce rôle »

describe("Sécurité — journal des connexions et 2FA (e2e)", () => {
  // Régression : encode/décode base32 corrompaient les secrets > 4 octets (int32) —
  // les codes d'une vraie application étaient toujours refusés à l'activation.
  it("codec base32 et HOTP conformes (vecteurs RFC 4648/6238 — comme une vraie application)", () => {
    expect(base32Decode("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ").toString("latin1")).toBe("12345678901234567890");
    expect(base32Encode(Buffer.from("12345678901234567890"))).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    expect(hotp("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 1)).toBe("287082"); // RFC 6238, T=59 s : 94287082
    expect(base32Encode(base32Decode("ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"))).toBe("ABCDEFGHIJKLMNOPQRSTUVWXYZ234567");
  });

  let app: INestApplication;
  let prisma: PrismaClient;
  let tokenDg: string;
  const totpSecrets = new Map<string, string>(); // email → secret en clair (test)

  const agent = () => request(app.getHttpServer());
  const authed = (token: string) => ({
    get: (url: string) => agent().get(url).set("Authorization", `Bearer ${token}`),
    post: (url: string) => agent().post(url).set("Authorization", `Bearer ${token}`),
  });
  const login = (email: string, password = PASSWORD, code?: string) =>
    agent().post("/api/auth/login").set("User-Agent", "Cliva-E2E node").send({ email, password, ...(code ? { code } : {}) });
  /** Code TOTP valable pour le prochain login : remet le compteur anti-rejeu (le code de confirmation en consomme un). */
  const freshTotp = async (email: string) => {
    await prisma.account.update({ where: { email }, data: { totpLastStep: -1 } });
    return hotp(totpSecrets.get(email)!, totpStep());
  };
  const op = (token: string, name: string, input: unknown) =>
    authed(token).post("/api/ops").send({ opKey: randomUUID(), name, input, clientNow: new Date().toISOString() });

  /** Activation complète de la double authentification pour un compte connecté. */
  const enable2fa = async (email: string): Promise<string> => {
    const t = (await login(email)).body.accessToken as string;
    const setup = await authed(t).post("/api/auth/2fa/setup");
    expect(setup.status).toBe(200);
    const secret = setup.body.secret as string;
    const first = hotp(secret, totpStep());
    const en = await authed(t).post("/api/auth/2fa/enable").send({ code: first });
    expect(en.status).toBe(200);
    totpSecrets.set(email, secret);
    return t;
  };

  beforeAll(async () => {
    if (!TEST_DB_URL) throw new Error("DATABASE_URL_TEST est vide.");
    execSync("pnpm exec prisma migrate deploy", { env: { ...process.env, DIRECT_URL: TEST_DB_URL }, stdio: "inherit" });
    prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString: TEST_DB_URL }) });
    const passwordHash = await hash(PASSWORD);
    const seed = stripDemoPasswords(createSeed(new Date())) as DemoDB;
    const small = { ...seed } as Record<string, unknown>;
    for (const [k, v] of Object.entries(small)) if (Array.isArray(v)) small[k] = v.slice(0, 1);
    const data = small as unknown as DemoDB;
    await prisma.clinic.upsert({ where: { id: CLINIC }, update: {}, create: { id: CLINIC, name: "Clinique sécurité (test)", country: "CI", licenseStatus: "trial" } });
    await prisma.clinicState.upsert({
      where: { clinicId: CLINIC },
      update: { data: data as object, schemaVersion: SCHEMA_VERSION, version: { increment: 1 } },
      create: { clinicId: CLINIC, version: 1, schemaVersion: SCHEMA_VERSION, data: data as object },
    });
    await prisma.account.deleteMany({ where: { clinicId: CLINIC } });
    for (const [userId, email, roleId] of [
      ["u-dg", DG_EMAIL, "dg"],
      ["u-mfa", MFA_EMAIL, "vet"],
      ["u-rst", RST_EMAIL, "vet"],
      ["u-lck", LCK_EMAIL, "accueil"],
      ["u-pol", POL_EMAIL, "assistant"],
    ] as const) {
      await prisma.account.create({ data: { clinicId: CLINIC, userId, email, passwordHash, roleId, active: true } });
    }
    process.env.DATABASE_URL = TEST_DB_URL;
    process.env.TOKEN_ENC_KEY = randomBytes(32).toString("hex");
    // La limite de tentatives par IP est testée dans recovery.e2e-spec ; ici elle fausserait
    // les scénarios multi-connexions (plus de 20 / minute), on la neutralise.
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();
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

  it("connexion sans double authentification : jetons émis, événement tracé avec IP/appareil", async () => {
    const res = await login(MFA_EMAIL);
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeDefined();
    const ev = await prisma.loginEvent.findFirst({ where: { clinicId: CLINIC, email: MFA_EMAIL, kind: "login", result: "reussi" }, orderBy: { createdAt: "desc" } });
    expect(ev).toBeTruthy();
    expect(ev?.device).toBeTruthy();
  });

  it("activation : QR/secret chiffré en base, premier code exigé, puis code demandé à la connexion", async () => {
    await enable2fa(MFA_EMAIL);
    // Le secret est chiffré en base (AES-GCM), jamais en clair.
    const acc = await prisma.account.findUniqueOrThrow({ where: { email: MFA_EMAIL } });
    expect(acc.totpEnabledAt).toBeTruthy();
    expect(acc.totpSecret).not.toContain(totpSecrets.get(MFA_EMAIL)!);
    // Sans code : aucun jeton, juste l'indication.
    const noCode = await login(MFA_EMAIL);
    expect(noCode.status).toBe(200);
    expect(noCode.body.twoFactorRequired).toBe(true);
    expect(noCode.body.accessToken).toBeUndefined();
    // Mauvais code : refus identique à un mauvais mot de passe.
    const bad = await login(MFA_EMAIL, PASSWORD, "000000");
    expect(bad.status).toBe(401);
    // Bon code : connexion complète (le code de confirmation est consommé — protection anti-rejeu).
    const good = await login(MFA_EMAIL, PASSWORD, await freshTotp(MFA_EMAIL));
    expect(good.status).toBe(200);
    expect(good.body.accessToken).toBeDefined();
  });

  it("le rejeu du même code est refusé ; le refresh ne redemande pas le code", async () => {
    const code = await freshTotp(MFA_EMAIL);
    const first = await login(MFA_EMAIL, PASSWORD, code);
    expect(first.status).toBe(200);
    // Même code une seconde fois : refusé (protection anti-rejeu).
    const replay = await login(MFA_EMAIL, PASSWORD, code);
    expect(replay.status).toBe(401);
    // Le renouvellement de session passe sans code.
    const refresh = await agent().post("/api/auth/refresh").set("Cookie", first.headers["set-cookie"][0]);
    expect(refresh.status).toBe(200);
    expect(refresh.body.accessToken).toBeDefined();
  });

  it("un code de secours existant est accepté à la place du code, une seule fois", async () => {
    const t = (await login(MFA_EMAIL, PASSWORD, await freshTotp(MFA_EMAIL))).body.accessToken as string;
    const codes = (await authed(t).post("/api/auth/backup-codes")).body.codes as string[];
    expect(codes.length).toBeGreaterThan(0);
    const ok = await login(MFA_EMAIL, PASSWORD, codes[0]);
    expect(ok.status).toBe(200);
    expect(ok.body.accessToken).toBeDefined();
    const again = await login(MFA_EMAIL, PASSWORD, codes[0]);
    expect(again.status).toBe(401);
  });

  it("réinitialisation par le DG (page Utilisateurs) : code non demandé, événement tracé, sessions fermées", async () => {
    const memberToken = await enable2fa(RST_EMAIL);
    // Non-DG ne peut pas réinitialiser.
    const denied = await authed(memberToken).post("/api/accounts/u-rst/reset-2fa");
    expect(denied.status).toBe(403);
    const res = await authed(tokenDg).post("/api/accounts/u-rst/reset-2fa");
    expect(res.status).toBe(200);
    // Connexion immédiate sans code : la double authentification a été supprimée.
    const relogin = await login(RST_EMAIL);
    expect(relogin.status).toBe(200);
    expect(relogin.body.twoFactorRequired).toBeUndefined();
    const ev = await prisma.loginEvent.findFirst({ where: { clinicId: CLINIC, email: RST_EMAIL, kind: "2fa_reinitialisee" } });
    expect(ev).toBeTruthy();
  });

  it("5 échecs sur un même compte : blocage 15 min, événements tracés, alerte (notification) au DG", async () => {
    for (let i = 0; i < 5; i++) {
      const r = await login(LCK_EMAIL, "mauvais-mot-de-passe");
      expect(r.status).toBe(401);
    }
    // Bloqué : même un bon mot de passe est refusé.
    const locked = await login(LCK_EMAIL);
    expect(locked.status).toBe(401);
    const ev = await prisma.loginEvent.findFirst({ where: { clinicId: CLINIC, email: LCK_EMAIL, kind: "login", result: "bloque" } });
    expect(ev).toBeTruthy();
    // Alerte au DG : notification « Compte bloqué » dans l'état.
    const st = await authed(tokenDg).get("/api/state");
    const notes = (st.body.data.notifications ?? []) as { title: string }[];
    expect(notes.some((n) => n.title.includes("Compte bloqué"))).toBe(true);
  });

  it("journal : liste DG avec filtres ; réservé au DG", async () => {
    const all = await authed(tokenDg).get("/api/security/login-events");
    expect(all.status).toBe(200);
    expect(all.body.total).toBeGreaterThan(0);
    const kinds = new Set((all.body.events as { kind: string }[]).map((e) => e.kind));
    expect(kinds.has("login")).toBe(true);
    expect(kinds.has("2fa_activee")).toBe(true);
    expect(kinds.has("2fa_reinitialisee")).toBe(true);
    const fails = await authed(tokenDg).get("/api/security/login-events?kind=login&result=echec&email=sec.lck");
    expect(fails.status).toBe(200);
    expect((fails.body.events as { result: string; email: string }[]).every((e) => e.result === "echec" && e.email.includes("sec.lck"))).toBe(true);
    expect((fails.body.events as unknown[]).length).toBeGreaterThanOrEqual(5);
    // Un membre non-DG n'y a pas accès.
    const member = (await login(MFA_EMAIL, PASSWORD, await freshTotp(MFA_EMAIL))).body.accessToken as string;
    const denied = await authed(member).get("/api/security/login-events");
    expect(denied.status).toBe(403);
  });

  it("règle « obligatoire pour un rôle à partir d'une date » : demandée à la connexion, jamais bloquante", async () => {
    // Le DG enregistre la règle pour le rôle assistant, dès aujourd'hui.
    const today = new Date().toISOString().slice(0, 10);
    const r = await op(tokenDg, "admin.securite.doubleAuth", { roles: ["assistant"], from: today });
    expect(r.status).toBe(200);
    expect(r.body.ok).toBe(true);
    // L'assistant se connecte normalement (aucune 2FA activée) mais l'activation lui est demandée.
    const res = await login(POL_EMAIL);
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeDefined();
    expect(res.body.mustEnableTwoFactor).toBe(true);
  });

  it("cycle complet : activation → déconnexion → reconnexion EXIGE le code ; mauvais code refusé ; secours une seule fois", async () => {
    // MFA_EMAIL a la double authentification active depuis le test « activation ».
    const t = (await login(MFA_EMAIL, PASSWORD, await freshTotp(MFA_EMAIL))).body.accessToken as string;
    // Des codes de secours frais pour ce compte.
    const codes = (await authed(t).post("/api/auth/backup-codes")).body.codes as string[];
    // Déconnexion réelle.
    const out = await agent().post("/api/auth/logout").set("Authorization", `Bearer ${t}`);
    expect(out.status).toBe(200);
    // Reconnexion e-mail + mot de passe : l'étape du code est OBLIGATOIRE.
    const relog = await login(MFA_EMAIL);
    expect(relog.status).toBe(200);
    expect(relog.body.twoFactorRequired).toBe(true);
    expect(relog.body.accessToken).toBeUndefined();
    expect(relog.headers["set-cookie"]).toBeUndefined(); // aucune session n'est ouverte
    // Mauvais code : refusé (même réponse qu'un mauvais mot de passe).
    const bad = await login(MFA_EMAIL, PASSWORD, "999999");
    expect(bad.status).toBe(401);
    // Code de secours : accepté une seule fois.
    const ok = await login(MFA_EMAIL, PASSWORD, codes[0]);
    expect(ok.status).toBe(200);
    expect(ok.body.accessToken).toBeDefined();
    const again = await login(MFA_EMAIL, PASSWORD, codes[0]);
    expect(again.status).toBe(401);
  });

  it("déconnexion tracée", async () => {
    const res = await login(POL_EMAIL);
    const cookie = res.headers["set-cookie"][0];
    const out = await agent().post("/api/auth/logout").set("Cookie", cookie).set("Authorization", `Bearer ${res.body.accessToken}`);
    expect(out.status).toBe(200);
    const ev = await prisma.loginEvent.findFirst({ where: { clinicId: CLINIC, email: POL_EMAIL, kind: "logout" } });
    expect(ev).toBeTruthy();
  });
});
