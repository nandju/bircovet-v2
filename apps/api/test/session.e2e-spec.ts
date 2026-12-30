// Sécurité des sessions (v133) contre la base Neon de TEST : cookie de session, durée maximale de 12 h,
// déconnexion après inactivité (réglage du DG), révocation en base, jetons d'avant la v133 refusés.
import "reflect-metadata";
import "dotenv/config";
import { execSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { INestApplication } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import { hash } from "@node-rs/argon2";
import { PrismaNeon } from "@prisma/adapter-neon";
import request from "supertest";
import { PrismaClient } from "../src/generated/prisma/client";
import { AppModule } from "../src/app.module";
import { configureApp } from "../src/app.setup";
import { SessionService } from "../src/auth/session.service";

const TEST_DB_URL = process.env.DATABASE_URL_TEST;
const CLINIC_ID = "00000000-0000-4000-8000-000000000098";
const PASSWORD = "MotDePasse-Test!1";
const EMAILS = ["sess.a@cliva.demo", "sess.b@cliva.demo", "sess.c@cliva.demo", "sess.d@cliva.demo"];
const MIN = 60_000;

describe("Sessions (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let sessions: SessionService;
  let jwt: JwtService;

  beforeAll(async () => {
    if (!TEST_DB_URL) throw new Error("DATABASE_URL_TEST est vide : remplissez apps/api/.env avec l'adresse directe de cliva_test.");
    execSync("pnpm exec prisma migrate deploy", { env: { ...process.env, DIRECT_URL: TEST_DB_URL }, stdio: "inherit" });
    prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString: TEST_DB_URL }) });
    await prisma.clinic.deleteMany({ where: { id: CLINIC_ID } });
    await prisma.clinic.create({ data: { id: CLINIC_ID, name: "Cliva (tests sessions)", country: "CI", licenseStatus: "trial" } });
    const passwordHash = await hash(PASSWORD);
    for (const [i, email] of EMAILS.entries()) {
      await prisma.account.create({ data: { clinicId: CLINIC_ID, userId: `u-sess-${i}`, email, passwordHash, roleId: "vet", active: true } });
    }
    process.env.DATABASE_URL = TEST_DB_URL;
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    sessions = app.get(SessionService);
    jwt = app.get(JwtService);
  });

  afterAll(async () => {
    await prisma?.clinic.deleteMany({ where: { id: CLINIC_ID } });
    await prisma?.$disconnect();
    await app?.close();
  });

  const agent = () => request(app.getHttpServer());
  const login = async (email: string) => {
    const r = await agent().post("/api/auth/login").send({ email, password: PASSWORD });
    expect(r.status).toBe(200);
    const token = r.body.accessToken as string;
    const sid = (jwt.decode(token) as { sid: string }).sid;
    const cookie = (r.headers["set-cookie"] as unknown as string[])[0]!;
    return { token, sid, cookie };
  };
  const me = (token: string, extra: Record<string, string> = {}) => agent().get("/api/auth/me").set("Authorization", `Bearer ${token}`).set(extra);
  /** Modifie la session directement en base puis vide la mémoire du serveur. */
  const age = async (sid: string, data: { startedAt?: Date; lastSeenAt?: Date }) => {
    await prisma.authSession.update({ where: { id: sid }, data });
    sessions.forget();
  };

  it("cookie de renouvellement = cookie de SESSION : ni Max-Age ni Expires, HttpOnly, rattaché à une session en base", async () => {
    const s = await login(EMAILS[0]!);
    expect(s.cookie).toContain("HttpOnly");
    expect(s.cookie).not.toMatch(/max-age/i);
    expect(s.cookie).not.toMatch(/expires/i);
    const row = await prisma.authSession.findUnique({ where: { id: s.sid }, include: { refreshTokens: true } });
    expect(row?.revokedAt).toBeNull();
    expect(row?.refreshTokens.length).toBe(1);
    expect(row?.refreshTokens[0]?.sessionId).toBe(s.sid);
    // Le jeton de renouvellement ne dépasse jamais 12 h.
    expect(row!.refreshTokens[0]!.expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(12 * 60 * MIN + 5_000);
    // Le renouvellement garde la MÊME session.
    const refreshed = await agent().post("/api/auth/refresh").set("Cookie", s.cookie);
    expect(refreshed.status).toBe(200);
    expect((jwt.decode(refreshed.body.accessToken) as { sid: string }).sid).toBe(s.sid);
    expect(refreshed.headers["set-cookie"]?.[0]).not.toMatch(/max-age|expires/i);
  });

  it("durée maximale absolue de 12 h, même active : jeton d'accès ET renouvellement refusés, session révoquée en base", async () => {
    const s = await login(EMAILS[0]!);
    await age(s.sid, { startedAt: new Date(Date.now() - (12 * 60 - 10) * MIN) }); // 11 h 50
    expect((await me(s.token)).status).toBe(200);
    await age(s.sid, { startedAt: new Date(Date.now() - 13 * 60 * MIN), lastSeenAt: new Date() }); // 13 h, pourtant active à l'instant
    const refused = await me(s.token);
    expect(refused.status).toBe(401);
    expect(String(refused.body.message)).toMatch(/12 h/);
    expect((await agent().post("/api/auth/refresh").set("Cookie", s.cookie)).status).toBe(401);
    expect((await prisma.authSession.findUnique({ where: { id: s.sid } }))?.revokedAt).not.toBeNull();
  });

  it("inactivité : 15 min par défaut — au-delà, jeton d'accès et renouvellement sont refusés", async () => {
    const s = await login(EMAILS[1]!);
    await age(s.sid, { lastSeenAt: new Date(Date.now() - 14 * MIN) });
    expect((await me(s.token)).status).toBe(200);
    await age(s.sid, { lastSeenAt: new Date(Date.now() - 16 * MIN) });
    const refused = await me(s.token);
    expect(refused.status).toBe(401);
    expect(String(refused.body.message)).toMatch(/inactivité/);
    const s2 = await login(EMAILS[1]!);
    await age(s2.sid, { lastSeenAt: new Date(Date.now() - 16 * MIN) });
    expect((await agent().post("/api/auth/refresh").set("Cookie", s2.cookie)).status).toBe(401);
  });

  it("inactivité réglée par le DG (5 min) : appliquée côté serveur ; une valeur hors bornes retombe à 15 min", async () => {
    await prisma.clinicState.upsert({
      where: { clinicId: CLINIC_ID },
      create: { clinicId: CLINIC_ID, version: 1, schemaVersion: 45, data: { settings: { sessionIdleMin: 5 } } },
      update: { data: { settings: { sessionIdleMin: 5 } }, version: { increment: 1 } },
    });
    const s = await login(EMAILS[2]!);
    await age(s.sid, { lastSeenAt: new Date(Date.now() - 4 * MIN) });
    expect((await me(s.token)).status).toBe(200);
    await age(s.sid, { lastSeenAt: new Date(Date.now() - 6 * MIN) });
    expect((await me(s.token)).status).toBe(401);
    await prisma.clinicState.update({ where: { clinicId: CLINIC_ID }, data: { data: { settings: { sessionIdleMin: 2 } }, version: { increment: 1 } } });
    const s2 = await login(EMAILS[2]!);
    await age(s2.sid, { lastSeenAt: new Date(Date.now() - 10 * MIN) });
    expect((await me(s2.token)).status).toBe(200); // 2 min est hors bornes → 15 min
    await prisma.clinicState.delete({ where: { clinicId: CLINIC_ID } });
    sessions.forget();
  });

  it("un sondage de poste inactif (X-Cliva-Idle) est contrôlé mais ne prolonge pas la session ; une action de la personne, si", async () => {
    const s = await login(EMAILS[3]!);
    await age(s.sid, { lastSeenAt: new Date(Date.now() - 10 * MIN) });
    expect((await me(s.token, { "X-Cliva-Idle": "1" })).status).toBe(200);
    expect(Date.now() - sessions.peek(s.sid)!).toBeGreaterThan(9 * MIN);
    expect((await me(s.token)).status).toBe(200);
    expect(Date.now() - sessions.peek(s.sid)!).toBeLessThan(MIN);
    // Sondage d'un poste resté inactif au-delà du délai : refusé quand même.
    await age(s.sid, { lastSeenAt: new Date(Date.now() - 20 * MIN) });
    expect((await me(s.token, { "X-Cliva-Idle": "1" })).status).toBe(401);
  });

  it("déconnexion : session et jetons révoqués EN BASE ; fonctionne avec le seul cookie (jeton d'accès perdu à la fermeture)", async () => {
    const s = await login(EMAILS[0]!);
    const out = await agent().post("/api/auth/logout").set("Cookie", s.cookie); // aucun Authorization
    expect(out.status).toBe(200);
    const row = await prisma.authSession.findUnique({ where: { id: s.sid }, include: { refreshTokens: true } });
    expect(row?.revokedAt).not.toBeNull();
    expect(row?.refreshTokens.every((t) => t.revokedAt)).toBe(true);
    expect((await me(s.token)).status).toBe(401); // l'ancien jeton d'accès ne vaut plus rien, même non expiré
    expect((await agent().post("/api/auth/refresh").set("Cookie", s.cookie)).status).toBe(401);
    // Sans cookie : le jeton d'accès (signature vérifiée) désigne la session.
    const s2 = await login(EMAILS[0]!);
    expect((await agent().post("/api/auth/logout").set("Authorization", `Bearer ${s2.token}`)).status).toBe(200);
    expect((await prisma.authSession.findUnique({ where: { id: s2.sid } }))?.revokedAt).not.toBeNull();
    // Un jeton falsifié ne ferme rien.
    const s3 = await login(EMAILS[0]!);
    await agent().post("/api/auth/logout").set("Authorization", `Bearer ${s3.token.slice(0, -3)}abc`);
    expect((await prisma.authSession.findUnique({ where: { id: s3.sid } }))?.revokedAt).toBeNull();
  });

  it("jeton de renouvellement d'avant la v133 (sans session) : refusé, reconnexion demandée", async () => {
    const account = await prisma.account.findFirstOrThrow({ where: { email: EMAILS[1]! } });
    const old = randomBytes(48).toString("base64url");
    await prisma.refreshToken.create({ data: { accountId: account.id, tokenHash: createHash("sha256").update(old).digest("hex"), expiresAt: new Date(Date.now() + 30 * 24 * 60 * MIN) } });
    const r = await agent().post("/api/auth/refresh").set("Cookie", `cliva_refresh=${old}`);
    expect(r.status).toBe(401);
  });

  it("changement de mot de passe : les AUTRES sessions sont fermées, celle qui change continue", async () => {
    const a = await login(EMAILS[2]!);
    const b = await login(EMAILS[2]!);
    const ok = await agent().post("/api/auth/change-password").set("Authorization", `Bearer ${a.token}`).send({ oldPassword: PASSWORD, newPassword: "Nouveau-Passe-2026!" });
    expect(ok.status).toBe(200);
    sessions.forget();
    expect((await me(a.token)).status).toBe(200);
    expect((await agent().post("/api/auth/refresh").set("Cookie", a.cookie)).status).toBe(200);
    expect((await me(b.token)).status).toBe(401);
    expect((await agent().post("/api/auth/refresh").set("Cookie", b.cookie)).status).toBe(401);
  });
});
