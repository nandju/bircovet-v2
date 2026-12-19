// Tests e2e du portail de pré-inscription (module « intake ») contre la base
// Neon de TEST (DATABASE_URL_TEST → cliva_test).
//
// Couvre : soumission valide → demande dans l'état + push aux rôles (jamais à
// l'auteur de rien : le public n'a pas de compte), contrôles de l'origine, du
// champ piège, des invitations à usage unique, plafond de 6 envois par
// numéro, rejeu idempotent, portail indisponible sans variables, routes du
// personnel protégées, et aucune donnée d'un client existant dans les réponses.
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
import { createSeed, phoneKey, stripDemoPasswords, SCHEMA_VERSION, type DemoDB } from "@cliva/core";
import { PrismaClient } from "../src/generated/prisma/client";
import { AppModule } from "../src/app.module";
import { configureApp } from "../src/app.setup";
import { IntakePruneService } from "../src/intake/intake-prune.service";
import { PUSH_TRANSPORT, type PushTransport } from "../src/push/push.transport";

const TEST_DB_URL = process.env.DATABASE_URL_TEST;
const PASSWORD = "MotDePasse-Test!1";
const CLINIC = "00000000-0000-4000-8000-0000000000d6";
const ORIGIN = "http://localhost:3000";
const WHATSAPP = "2250700000001";
const ACCOUNTS: [string, string, string][] = [
  ["u-dg", "dg.intake.e2e@cliva.demo", "dg"],
  ["u-asst1", "asst.intake.e2e@cliva.demo", "assistant"],
  ["u-acc", "acc.intake.e2e@cliva.demo", "accueil"],
  ["u-vet1", "vet.intake.e2e@cliva.demo", "vet"],
  ["u-cpt", "cpt.intake.e2e@cliva.demo", "comptable"],
];

const fakeSubscription = (tag: string) => ({
  endpoint: `https://push.example.com/${tag}/${randomUUID()}`,
  keys: { p256dh: createECDH("prime256v1").generateKeys().toString("base64url"), auth: randomBytes(16).toString("base64url") },
});

interface Delivered { endpoint: string; payload: { title: string; body: string; url: string } }

describe("Portail de pré-inscription (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  const tokens: Record<string, string> = {};
  const delivered: Delivered[] = [];
  const devices: Record<string, ReturnType<typeof fakeSubscription>> = {};
  let knownPhone = "";
  let knownClientName = "";
  let knownClientId = "";
  const savedEnv = { key: "", origin: "" };

  const recorder: PushTransport = {
    async send(target, payload, vapid, opts) {
      webpush.generateRequestDetails({ endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } }, payload, { vapidDetails: vapid, TTL: opts.ttl, urgency: opts.urgency });
      delivered.push({ endpoint: target.endpoint, payload: JSON.parse(payload) });
      return 201;
    },
  };

  const agent = () => request(app.getHttpServer());
  const authed = (t: string) => ({
    get: (u: string) => agent().get(u).set("Authorization", `Bearer ${t}`),
    post: (u: string) => agent().post(u).set("Authorization", `Bearer ${t}`),
  });
  const login = async (email: string): Promise<string> => {
    const res = await agent().post("/api/auth/login").send({ email, password: PASSWORD });
    expect(res.status).toBe(200);
    return res.body.accessToken as string;
  };
  const waitFor = async (pred: () => boolean) => {
    for (let i = 0; i < 50 && !pred(); i++) await new Promise((r) => setTimeout(r, 100));
    return pred();
  };
  /**
   * Appel public, comme le formulaire : même origine, JSON, sans jeton. Chaque appel vient d'une adresse
   * différente (X-Forwarded-For) pour ne pas dépendre de la limite par adresse, testée à part.
   */
  let ipCounter = 0;
  const portal = (body: unknown, headers: Record<string, string> = { Origin: ORIGIN }, ip = `10.8.${Math.floor(++ipCounter / 250)}.${(ipCounter % 250) + 1}`) => {
    let r = agent().post("/api/intake/portail").set("X-Forwarded-For", ip);
    for (const [k, v] of Object.entries(headers)) r = r.set(k, v);
    return r.send(body as object);
  };
  const form = (phone: string, extra: Record<string, unknown> = {}, nonce: string = randomUUID()) => ({
    action: "submit",
    nonce,
    website: "",
    request: {
      owner: { name: "M. Test Portail", phone },
      animals: [{ species: "Chien", name: "Rex" }],
      reason: "Vaccin annuel",
      urgent: false,
      consent: true,
      ...extra,
    },
  });
  const state = async (token = tokens.dg) => (await authed(token).get("/api/state")).body.data as DemoDB;
  const portalRows = (s: DemoDB) => (s.preRegistrations ?? []).filter((x) => x.id.startsWith("PRE-"));

  beforeAll(async () => {
    if (!TEST_DB_URL) throw new Error("DATABASE_URL_TEST est vide : remplissez apps/api/.env avec l'adresse directe de cliva_test.");
    execSync("pnpm exec prisma migrate deploy", { env: { ...process.env, DIRECT_URL: TEST_DB_URL }, stdio: "inherit" });

    const keys = webpush.generateVAPIDKeys();
    process.env.VAPID_PUBLIC_KEY = keys.publicKey;
    process.env.VAPID_PRIVATE_KEY = keys.privateKey;
    process.env.VAPID_SUBJECT = "mailto:test@cliva.app";
    // Variables du portail propres au test (jamais celles de production).
    savedEnv.key = randomBytes(32).toString("hex");
    savedEnv.origin = ORIGIN;
    process.env.INTAKE_KEY = savedEnv.key;
    process.env.INTAKE_ORIGIN = ORIGIN;
    process.env.INTAKE_WHATSAPP = WHATSAPP;
    process.env.INTAKE_CLINIC_ID = CLINIC;
    process.env.INTAKE_DAYS = "30";

    prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString: TEST_DB_URL }) });
    const passwordHash = await hash(PASSWORD);

    // État RÉDUIT : utilisateurs + matrice ; un seul client actif joignable (numéro unique) pour la reconnaissance.
    const seed = stripDemoPasswords(createSeed(new Date())) as DemoDB;
    const small = { ...seed } as Record<string, unknown>;
    for (const [k, v] of Object.entries(small)) if (Array.isArray(v) && k !== "users" && k !== "establishments") small[k] = v.slice(0, 1);
    const data = small as unknown as DemoDB;
    const phones = new Map<string, number>();
    for (const c of seed.clients) phones.set(phoneKey(c.phone), (phones.get(phoneKey(c.phone)) ?? 0) + 1);
    const known = seed.clients.find((c) => !c.isWalkIn && c.status === "actif" && phones.get(phoneKey(c.phone)) === 1)!;
    data.clients = [known];
    data.preRegistrations = [];
    knownPhone = known.phone;
    knownClientName = known.name;
    knownClientId = known.id;

    await prisma.clinic.upsert({ where: { id: CLINIC }, update: { name: "Clinique intake (test)" }, create: { id: CLINIC, name: "Clinique intake (test)", country: "CI", licenseStatus: "trial" } });
    await prisma.clinicState.upsert({
      where: { clinicId: CLINIC },
      update: { data: data as object, schemaVersion: SCHEMA_VERSION, version: { increment: 1 } },
      create: { clinicId: CLINIC, version: 1, schemaVersion: SCHEMA_VERSION, data: data as object },
    });
    for (const [userId, email, roleId] of ACCOUNTS) {
      await prisma.account.upsert({
        where: { clinicId_userId: { clinicId: CLINIC, userId } },
        update: { passwordHash, active: true },
        create: { clinicId: CLINIC, userId, email, passwordHash, roleId, active: true },
      });
    }
    await prisma.pushSubscription.deleteMany({ where: { account: { clinicId: CLINIC } } });
    await prisma.intakeInvite.deleteMany({ where: { clinicId: CLINIC } });

    process.env.DATABASE_URL = TEST_DB_URL;
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(PUSH_TRANSPORT).useValue(recorder).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    for (const [userId, email] of ACCOUNTS) tokens[userId.replace("u-", "").replace(/\d/g, "")] = await login(email);
    // Un appareil par personne : le push doit atteindre les bons rôles seulement.
    for (const [userId] of ACCOUNTS) {
      const key = userId.replace("u-", "").replace(/\d/g, "");
      devices[key] = fakeSubscription(key);
      expect((await authed(tokens[key]).post("/api/push/subscribe").send({ ...devices[key], device: key })).status).toBe(200);
    }
  });

  afterAll(async () => {
    await prisma?.clinic.deleteMany({ where: { id: CLINIC } });
    await prisma?.$disconnect();
    await app?.close();
  });

  it("info : nom du cabinet, WhatsApp et origine — rien d'autre ; origine obligatoire", async () => {
    const ok = await portal({ action: "info" });
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({ clinic: "Clinique intake (test)", whatsapp: WHATSAPP, origin: ORIGIN });
    expect((await portal({ action: "info" }, { Origin: "https://autre-site.example" })).status).toBe(403);
    expect((await portal({ action: "info" }, {})).status).toBe(403);
  });

  it("soumission valide : demande dans l'état, push à l'accueil et aux soignants seulement, réponse minimale", async () => {
    delivered.length = 0;
    const res = await portal(form("07 11 22 33 44"));
    expect(res.status).toBe(200);
    expect(res.body.id).toMatch(/^PRE-[a-f0-9]{24}$/);
    expect(Object.keys(res.body).sort()).toEqual(["id", "origin", "whatsapp"]);
    const rows = portalRows(await state());
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: res.body.id, status: "a_traiter" });
    expect(rows[0].request.owner.name).toBe("M. Test Portail");
    // Ligne Operation système, trace de l'écriture.
    expect(await prisma.operation.count({ where: { clinicId: CLINIC, name: "systeme.preinscription", opKey: `intake:${res.body.id}` } })).toBe(1);
    // Push : dg, assistant, accueil et vétérinaire ; jamais le comptable.
    expect(await waitFor(() => new Set(delivered.map((d) => d.endpoint)).size >= 4)).toBe(true);
    await new Promise((r) => setTimeout(r, 600));
    const got = new Set(delivered.map((d) => d.endpoint));
    for (const k of ["dg", "asst", "acc", "vet"]) expect(got.has(devices[k].endpoint)).toBe(true);
    expect(got.has(devices.cpt.endpoint)).toBe(false);
    expect(delivered[0].payload).toMatchObject({ title: "Nouvelle pré-inscription", url: `/clients/inscriptions?ref=${res.body.id}` });
  });

  it("rejeu : la même soumission ne crée qu'une demande, la même référence", async () => {
    const body = form("07 55 66 77 88");
    const a = await portal(body);
    const b = await portal(body);
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(b.body.id).toBe(a.body.id);
    expect(portalRows(await state()).filter((x) => x.id === a.body.id)).toHaveLength(1);
    expect(await prisma.operation.count({ where: { clinicId: CLINIC, opKey: `intake:${a.body.id}` } })).toBe(1);
  });

  it("refus : mauvaise origine, JSON seulement, champ piège, consentement, nonce, trop d'animaux", async () => {
    const before = portalRows(await state()).length;
    expect((await portal(form("07 00 00 00 01"), { Origin: "https://pirate.example" })).status).toBe(403);
    expect((await portal(form("07 00 00 00 02"), {})).status).toBe(403);
    expect((await agent().post("/api/intake/portail").set("Origin", ORIGIN).set("Content-Type", "text/plain").send(JSON.stringify(form("07 00 00 00 03")))).status).toBe(403);
    const trap = form("07 00 00 00 04");
    trap.website = "http://spam.example";
    expect((await portal(trap)).status).toBe(400);
    expect((await portal(form("07 00 00 00 05", { consent: false }))).status).toBe(400);
    expect((await portal(form("07 00 00 00 06", {}, "pas-un-uuid"))).status).toBe(400);
    expect((await portal(form("07 00 00 00 07", { animals: Array.from({ length: 11 }, () => ({ species: "Chien" })) }))).status).toBe(400);
    expect((await portal(form("12", {}))).status).toBe(400); // téléphone invalide
    expect(portalRows(await state())).toHaveLength(before);
  });

  it("invitation individuelle : jeton haché, usage unique, 24 h ; routes du personnel protégées", async () => {
    expect((await agent().get("/api/intake/config")).status).toBe(401);
    expect((await agent().post("/api/intake/invitation")).status).toBe(401);
    expect((await authed(tokens.cpt).get("/api/intake/config")).status).toBe(403);
    expect((await authed(tokens.cpt).post("/api/intake/invitation")).status).toBe(403);
    const cfg = await authed(tokens.acc).get("/api/intake/config");
    expect(cfg.status).toBe(200);
    expect(cfg.body).toEqual({ link: `${ORIGIN}/inscription`, whatsapp: WHATSAPP, sms: false });

    const inv = await authed(tokens.acc).post("/api/intake/invitation");
    expect(inv.status).toBe(200);
    const token = String(inv.body.link).split("#inv=")[1];
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    // Seul le SHA-256 est gardé en base.
    const stored = await prisma.intakeInvite.findMany({ where: { clinicId: CLINIC } });
    expect(stored).toHaveLength(1);
    expect(stored[0].digest).not.toBe(token);
    expect(stored[0].digest).toMatch(/^[a-f0-9]{64}$/);
    expect(stored[0].expiresAt.getTime()).toBeGreaterThan(Date.now() + 23 * 3_600_000);
    expect(stored[0].expiresAt.getTime()).toBeLessThan(Date.now() + 25 * 3_600_000);

    const first = await portal({ ...form("07 21 21 21 21"), inv: token });
    expect(first.status).toBe(200);
    const second = await portal({ ...form("07 21 21 21 22"), inv: token });
    expect(second.status).toBe(400);
    expect(await prisma.intakeInvite.count({ where: { clinicId: CLINIC } })).toBe(0);
    // Invitation mal formée : refusée sans toucher à la base.
    expect((await portal({ ...form("07 21 21 21 23"), inv: "n-importe-quoi" })).status).toBe(400);
  });

  it("7e envoi du même numéro : refusé (429), les 6 premiers passent", async () => {
    const results: number[] = [];
    for (let i = 0; i < 7; i++) results.push((await portal(form("07 99 88 77 66", { reason: `Motif ${i}` }))).status);
    expect(results).toEqual([200, 200, 200, 200, 200, 200, 429]);
  });

  it("client existant : reconnu à l'intérieur de l'état seulement, jamais dans une réponse", async () => {
    const res = await portal(form(knownPhone, { owner: { name: "Autre nom", phone: knownPhone } }));
    expect(res.status).toBe(200);
    const row = portalRows(await state()).find((x) => x.id === res.body.id)!;
    expect(row.knownClientId).toBe(knownClientId);
    const wire = JSON.stringify([res.body, (await portal({ action: "info" })).body, (await authed(tokens.acc).get("/api/intake/config")).body, (await authed(tokens.acc).post("/api/intake/invitation")).body]);
    expect(wire).not.toContain(knownClientName);
    expect(wire).not.toContain(knownClientId);
    expect(wire).not.toContain(knownPhone);
    expect(wire).not.toContain("Autre nom");
  });

  it("le comptable ne reçoit pas les demandes du portail dans l'état filtré ; l'accueil et le DG oui", async () => {
    expect(portalRows(await state(tokens.cpt))).toHaveLength(0);
    expect(portalRows(await state(tokens.acc)).length).toBeGreaterThan(0);
    expect(portalRows(await state(tokens.dg)).length).toBeGreaterThan(0);
  });

  it("effacement des demandes anciennes (sans tâche planifiée) : au chargement par le DG ou à l'envoi", async () => {
    const prune = app.get(IntakePruneService);
    const total = portalRows(await state()).length;
    expect(total).toBeGreaterThan(0);
    // Durée de conservation « 0 jour » : toutes les demandes PRE-… sont de trop ; les autres restent.
    const removed = await prune.prune(CLINIC, 0);
    expect(removed).toBe(total);
    const after = await state();
    expect(portalRows(after)).toHaveLength(0);
    expect(after.notifications.some((n) => n.id.startsWith("intake:"))).toBe(false);
    expect(await prisma.operation.count({ where: { clinicId: CLINIC, name: "systeme.preinscription.purge" } })).toBe(1);
  });

  it("limite stricte par adresse : au-delà de 20 appels par minute, 429", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 22; i++) statuses.push((await portal({ action: "info" }, { Origin: ORIGIN }, "10.9.9.9")).status);
    expect(statuses.slice(0, 20).every((c) => c === 200)).toBe(true);
    expect(statuses.slice(20).every((c) => c === 429)).toBe(true);
  });

  it("portail indisponible quand une variable manque : 503 propre, l'API continue de répondre", async () => {
    const key = process.env.INTAKE_KEY;
    delete process.env.INTAKE_KEY;
    try {
      const res = await portal({ action: "info" }, { Origin: ORIGIN }, "10.9.9.10");
      expect(res.status).toBe(503);
      expect(JSON.stringify(res.body)).toContain("Portail d'inscription indisponible");
      expect((await authed(tokens.acc).get("/api/intake/config")).status).toBe(503);
      expect((await agent().get("/api/health")).status).toBe(200);
    } finally {
      process.env.INTAKE_KEY = key;
    }
  });
});
