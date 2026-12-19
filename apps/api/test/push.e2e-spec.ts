// Tests e2e des notifications push contre la base Neon de TEST
// (DATABASE_URL_TEST → cliva_test) : abonnement, push de test (DG),
// envoi métier (tâche confiée), réglages par personne, désabonnement.
//
// Le transport Web Push est remplacé par un enregistreur qui CHIFFRE
// réellement chaque message (web-push.generateRequestDetails : VAPID +
// aes128gcm avec les clés de l'abonnement) sans appeler les serveurs de
// Google/Mozilla/Apple.
import "reflect-metadata";
import "dotenv/config";
import { execSync } from "node:child_process";
import { createECDH, randomBytes, randomUUID } from "node:crypto";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { hash } from "@node-rs/argon2";
import { PrismaNeon } from "@prisma/adapter-neon";
import request from "supertest";
import webpush from "web-push";
import { createSeed, isoLocal, stripDemoPasswords, SCHEMA_VERSION, type DemoDB } from "@cliva/core";
import { Prisma, PrismaClient } from "../src/generated/prisma/client";
import { AppModule } from "../src/app.module";
import { configureApp } from "../src/app.setup";
import { PUSH_TRANSPORT, type PushTransport } from "../src/push/push.transport";

const TEST_DB_URL = process.env.DATABASE_URL_TEST;
const PASSWORD = "MotDePasse-Test!1";
const CLINIC = "00000000-0000-4000-8000-0000000000c5";
const DG_EMAIL = "dg.push.e2e@cliva.demo";
const ASST_EMAIL = "asst.push.e2e@cliva.demo";

/** Abonnement navigateur réaliste : clé ECDH P-256 publique + secret d'authentification. */
const fakeSubscription = (tag: string) => ({
  endpoint: `https://push.example.com/${tag}/${randomUUID()}`,
  keys: {
    p256dh: createECDH("prime256v1").generateKeys().toString("base64url"),
    auth: randomBytes(16).toString("base64url"),
  },
});

interface Delivered {
  endpoint: string;
  payload: { title: string; body: string; url: string };
  headers: Record<string, string | number>;
  bodyBytes: number;
}

describe("Push (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let tokenDg: string;
  let tokenAsst: string;
  const delivered: Delivered[] = [];

  // Enregistreur : chiffrement réel, réponse simulée du service push
  // (410 pour les endpoints « /gone/ » = abonnement expiré).
  const recorder: PushTransport = {
    async send(target, payload, vapid, opts) {
      const details = webpush.generateRequestDetails(
        { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
        payload,
        { vapidDetails: vapid, TTL: opts.ttl, urgency: opts.urgency },
      );
      delivered.push({
        endpoint: target.endpoint,
        payload: JSON.parse(payload),
        headers: details.headers as Record<string, string | number>,
        bodyBytes: details.body?.length ?? 0,
      });
      return target.endpoint.includes("/gone/") ? 410 : 201;
    },
  };

  const agent = () => request(app.getHttpServer());
  const authed = (token: string) => ({
    get: (url: string) => agent().get(url).set("Authorization", `Bearer ${token}`),
    post: (url: string) => agent().post(url).set("Authorization", `Bearer ${token}`),
    put: (url: string) => agent().put(url).set("Authorization", `Bearer ${token}`),
  });
  const login = async (email: string): Promise<string> => {
    const res = await agent().post("/api/auth/login").send({ email, password: PASSWORD });
    expect(res.status).toBe(200);
    return res.body.accessToken as string;
  };
  /** L'envoi métier part après la réponse : on attend qu'il arrive (5 s max). */
  const waitFor = async (pred: () => boolean) => {
    for (let i = 0; i < 50 && !pred(); i++) await new Promise((r) => setTimeout(r, 100));
    return pred();
  };
  const assignTask = (title: string) =>
    authed(tokenDg).post("/api/ops").send({
      opKey: randomUUID(),
      name: "equipe.tache.confier",
      input: { title, description: "", assigneeId: "u-asst1", priority: "normale", dueDate: isoLocal(new Date()).slice(0, 10), category: "equipe" },
      clientNow: new Date().toISOString(),
    });

  const dgDevice1 = fakeSubscription("dg-phone");
  const dgDevice2 = fakeSubscription("dg-pc");
  const dgExpired = fakeSubscription("gone");
  const asstDevice = fakeSubscription("asst-phone");

  beforeAll(async () => {
    if (!TEST_DB_URL) throw new Error("DATABASE_URL_TEST est vide : remplissez apps/api/.env avec l'adresse directe de cliva_test.");
    execSync("pnpm exec prisma migrate deploy", { env: { ...process.env, DIRECT_URL: TEST_DB_URL }, stdio: "inherit" });

    // Clés VAPID propres au test (jamais celles de production).
    const keys = webpush.generateVAPIDKeys();
    process.env.VAPID_PUBLIC_KEY = keys.publicKey;
    process.env.VAPID_PRIVATE_KEY = keys.privateKey;
    process.env.VAPID_SUBJECT = "mailto:test@cliva.app";

    prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString: TEST_DB_URL }) });
    const passwordHash = await hash(PASSWORD);

    // État RÉDUIT (quota Neon) : utilisateurs + matrice des droits complets.
    const seed = stripDemoPasswords(createSeed(new Date())) as DemoDB;
    const small = { ...seed } as Record<string, unknown>;
    for (const [k, v] of Object.entries(small)) if (Array.isArray(v) && k !== "users" && k !== "establishments") small[k] = v.slice(0, 1);
    const data = small as unknown as DemoDB;

    await prisma.clinic.upsert({ where: { id: CLINIC }, update: {}, create: { id: CLINIC, name: "Clinique push (test)", country: "CI", licenseStatus: "trial" } });
    await prisma.clinicState.upsert({
      where: { clinicId: CLINIC },
      update: { data: data as object, schemaVersion: SCHEMA_VERSION, version: { increment: 1 } },
      create: { clinicId: CLINIC, version: 1, schemaVersion: SCHEMA_VERSION, data: data as object },
    });
    for (const [userId, email, roleId] of [["u-dg", DG_EMAIL, "dg"], ["u-asst1", ASST_EMAIL, "assistant"]] as const) {
      await prisma.account.upsert({
        where: { clinicId_userId: { clinicId: CLINIC, userId } },
        update: { passwordHash, active: true, notificationPrefs: Prisma.DbNull },
        create: { clinicId: CLINIC, userId, email, passwordHash, roleId, active: true },
      });
    }
    // Rejouable : aucun abonnement résiduel d'une exécution précédente.
    await prisma.pushSubscription.deleteMany({ where: { account: { clinicId: CLINIC } } });

    process.env.DATABASE_URL = TEST_DB_URL;
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PUSH_TRANSPORT)
      .useValue(recorder)
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    tokenDg = await login(DG_EMAIL);
    tokenAsst = await login(ASST_EMAIL);
  });

  afterAll(async () => {
    // Clinique de test supprimée (comptes et abonnements en cascade).
    await prisma?.clinic.deleteMany({ where: { id: CLINIC } });
    await prisma?.$disconnect();
    await app?.close();
  });

  it("sans jeton : 401 sur l'abonnement, le test et les réglages", async () => {
    expect((await agent().post("/api/push/subscribe").send(dgDevice1)).status).toBe(401);
    expect((await agent().post("/api/push/test")).status).toBe(401);
    expect((await agent().get("/api/notifications/prefs")).status).toBe(401);
  });

  it("GET /api/push/public-key : clé VAPID publique (jamais la clé privée)", async () => {
    const res = await authed(tokenDg).get("/api/push/public-key");
    expect(res.status).toBe(200);
    expect(res.body.publicKey).toBe(process.env.VAPID_PUBLIC_KEY);
    expect(JSON.stringify(res.body)).not.toContain(process.env.VAPID_PRIVATE_KEY);
  });

  it("abonnement : plusieurs appareils par personne, endpoint https obligatoire", async () => {
    for (const [sub, device] of [[dgDevice1, "Chrome · Android"], [dgDevice2, "Edge · Windows"], [dgExpired, "Ancien téléphone"]] as const) {
      const res = await authed(tokenDg).post("/api/push/subscribe").send({ ...sub, device });
      expect(res.status).toBe(200);
    }
    // Réabonnement du même appareil : pas de doublon.
    expect((await authed(tokenDg).post("/api/push/subscribe").send({ ...dgDevice1, device: "Chrome · Android" })).status).toBe(200);
    expect((await authed(tokenAsst).post("/api/push/subscribe").send({ ...asstDevice, device: "Safari · iPhone / iPad" })).status).toBe(200);

    const list = await authed(tokenDg).get("/api/push/subscriptions");
    expect(list.status).toBe(200);
    expect(list.body.map((d: { device: string }) => d.device).sort()).toEqual(["Ancien téléphone", "Chrome · Android", "Edge · Windows"]);
    expect(JSON.stringify(list.body)).not.toContain(dgDevice1.endpoint); // endpoint complet jamais renvoyé

    const bad = await authed(tokenDg).post("/api/push/subscribe").send({ ...fakeSubscription("x"), endpoint: "http://insecure.example.com/x" });
    expect(bad.status).toBe(400);
  });

  it("POST /api/push/test : réservé au DG (403 pour un assistant)", async () => {
    const res = await authed(tokenAsst).post("/api/push/test");
    expect(res.status).toBe(403);
  });

  it("POST /api/push/test : push chiffré envoyé sur chaque appareil du DG, abonnement expiré retiré", async () => {
    delivered.length = 0;
    const res = await authed(tokenDg).post("/api/push/test");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ sent: 2, failed: 0, removed: 1, devices: 3 });
    expect(delivered.map((d) => d.endpoint).sort()).toEqual([dgDevice1.endpoint, dgDevice2.endpoint, dgExpired.endpoint].sort());
    for (const d of delivered) {
      expect(d.payload.title).toContain("test");
      expect(d.headers["Content-Encoding"]).toBe("aes128gcm");
      expect(String(d.headers.Authorization)).toMatch(/^vapid t=.+, k=.+/);
      expect(d.bodyBytes).toBeGreaterThan(0);
    }
    // Aucun appareil de l'assistant ne reçoit le test du DG.
    expect(delivered.some((d) => d.endpoint === asstDevice.endpoint)).toBe(false);
    const remaining = await authed(tokenDg).get("/api/push/subscriptions");
    expect(remaining.body).toHaveLength(2);
  });

  it("envoi métier : une tâche confiée part en push vers la personne assignée seulement", async () => {
    delivered.length = 0;
    const res = await assignTask("Vérifier le stock de vaccins (push e2e)");
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(await waitFor(() => delivered.length > 0)).toBe(true);
    expect(delivered.map((d) => d.endpoint)).toEqual([asstDevice.endpoint]);
    // v106-2 : le lien ouvre directement la tâche (« ?tache=… »).
    expect(delivered[0].payload).toMatchObject({ title: "Nouvelle tâche" });
    expect(delivered[0].payload.url).toMatch(/^\/equipe\/taches(\?tache=[\w-]+)?$/);
  });

  it("réglages par personne : types désactivés = plus de push de ce type", async () => {
    const prefs = await authed(tokenAsst).get("/api/notifications/prefs");
    expect(prefs.status).toBe(200);
    expect(prefs.body.types.taches).toBe(true);
    const put = await authed(tokenAsst).put("/api/notifications/prefs").send({ ...prefs.body, volume: 0.3, types: { ...prefs.body.types, taches: false } });
    expect(put.status).toBe(200);
    expect(put.body).toMatchObject({ volume: 0.3, types: { taches: false } });
    expect((await authed(tokenAsst).put("/api/notifications/prefs").send({ ...put.body, volume: 3 })).status).toBe(400);

    delivered.length = 0;
    expect((await assignTask("Tâche sans push (e2e)")).body.ok).toBe(true);
    await new Promise((r) => setTimeout(r, 1500));
    expect(delivered).toHaveLength(0);
  });

  it("demandes (v105) : création → push vers le destinataire seulement, jamais vers l'auteur ; réponse → push vers l'auteur ; préférences respectées", async () => {
    const op = (tok: string, name: string, input: Record<string, unknown>) =>
      authed(tok).post("/api/ops").send({ opKey: randomUUID(), name, input, clientNow: new Date().toISOString() });
    // L'assistant a désactivé « Tâches » plus haut ; « Appels et demandes » reste actif par défaut.
    const prefs = await authed(tokenAsst).get("/api/notifications/prefs");
    expect(prefs.body.types.demandes).toBe(true);

    delivered.length = 0;
    const created = await op(tokenDg, "demandes.creer", { kind: "message", caller: { name: "M. Koné" }, subject: "Rappeler pour le vaccin (push e2e)", urgent: false, toUserIds: ["u-dg", "u-asst1"] });
    expect(created.status).toBe(200);
    expect(created.body.ok).toBe(true);
    const reqId = created.body.data as string;
    expect(await waitFor(() => delivered.length > 0)).toBe(true);
    await new Promise((r) => setTimeout(r, 800));
    expect(delivered.map((d) => d.endpoint)).toEqual([asstDevice.endpoint]);
    expect(delivered.some((d) => d.endpoint === dgDevice1.endpoint || d.endpoint === dgDevice2.endpoint)).toBe(false);
    expect(delivered[0].payload).toMatchObject({ url: `/demandes?id=${reqId}` });
    expect(delivered[0].payload.body).toContain("Rappeler pour le vaccin");

    // Réponse du destinataire : l'auteur (DG) est prévenu, pas le répondant.
    delivered.length = 0;
    const rep = await op(tokenAsst, "demandes.repondre", { id: reqId, text: "C'est fait" });
    expect(rep.body.ok).toBe(true);
    expect(await waitFor(() => delivered.length > 0)).toBe(true);
    await new Promise((r) => setTimeout(r, 800));
    expect(delivered.every((d) => d.endpoint !== asstDevice.endpoint)).toBe(true);
    expect(delivered.some((d) => d.endpoint === dgDevice1.endpoint || d.endpoint === dgDevice2.endpoint)).toBe(true);

    // Réglage personnel : « Appels et demandes » désactivé → plus de push pour cette personne.
    const off = await authed(tokenAsst).put("/api/notifications/prefs").send({ ...prefs.body, types: { ...prefs.body.types, demandes: false } });
    expect(off.status).toBe(200);
    expect(off.body.types.demandes).toBe(false);
    delivered.length = 0;
    expect((await op(tokenDg, "demandes.creer", { kind: "message", caller: { name: "Mme Yao" }, subject: "Sans push (e2e)", urgent: false, toUserIds: ["u-asst1"] })).body.ok).toBe(true);
    await new Promise((r) => setTimeout(r, 1500));
    expect(delivered).toHaveLength(0);
  });

  it("désabonnement : seul l'appareil de la personne est retiré", async () => {
    // L'assistant ne peut pas retirer l'appareil du DG.
    const foreign = await authed(tokenAsst).post("/api/push/unsubscribe").send({ endpoint: dgDevice1.endpoint });
    expect(foreign.status).toBe(200);
    expect(foreign.body.removed).toBe(0);

    const res = await authed(tokenDg).post("/api/push/unsubscribe").send({ endpoint: dgDevice1.endpoint });
    expect(res.status).toBe(200);
    expect(res.body.removed).toBe(1);
    const list = await authed(tokenDg).get("/api/push/subscriptions");
    expect(list.body.map((d: { device: string }) => d.device)).toEqual(["Edge · Windows"]);

    delivered.length = 0;
    const test = await authed(tokenDg).post("/api/push/test");
    expect(test.body).toMatchObject({ sent: 1, devices: 1 });
    expect(delivered.map((d) => d.endpoint)).toEqual([dgDevice2.endpoint]);
  });
});
