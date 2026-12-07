// Tests e2e de la liaison Google Agenda contre la base Neon de TEST
// (DATABASE_URL_TEST → cliva_test) : connexion OAuth (Google simulé),
// synchro sortante d'un RDV (création → modification → annulation),
// envois manuels, échec + nouvelle tentative, déconnexion, flux iCal.
//
// AUCUN appel réel à Google : GCAL_TRANSPORT est remplacé par un
// enregistreur (comme PUSH_TRANSPORT pour les notifications).
import "reflect-metadata";
import "dotenv/config";
import { execSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { hash } from "@node-rs/argon2";
import { PrismaNeon } from "@prisma/adapter-neon";
import request from "supertest";
import { createSeed, stripDemoPasswords, SCHEMA_VERSION, type DemoDB } from "@cliva/core";
import { PrismaClient } from "../src/generated/prisma/client";
import { AppModule } from "../src/app.module";
import { configureApp } from "../src/app.setup";
import { decryptToken } from "../src/gcal/gcal.crypto";
import { GCAL_SCOPE, GCAL_TRANSPORT, type GcalTransport } from "../src/gcal/gcal.transport";

const TEST_DB_URL = process.env.DATABASE_URL_TEST;
const PASSWORD = "MotDePasse-Test!1";
const CLINIC = "00000000-0000-4000-8000-0000000000c6";
const DG_EMAIL = "dg.gcal.e2e@cliva.demo";
const DG_USER = "u-dg";

interface GcalCall {
  kind: "upsert" | "delete" | "revoke" | "exchange" | "refresh";
  googleId?: string | null;
  body?: Record<string, unknown>;
  token?: string;
}

describe("Google Agenda (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let tokenDg: string;
  let est: string;
  let clientId: string;
  const calls: GcalCall[] = [];
  let failNext = false;
  let seq = 0;

  // Enregistreur : aucun HTTP vers Google ; upsert renvoie un id factice,
  // failNext simule une panne (l'envoi part alors en file d'attente).
  const recorder: GcalTransport = {
    async exchangeCode(code, redirectUri) {
      expect(code).toBe("code-de-test");
      expect(redirectUri).toBe("http://localhost:3000/api/gcal/oauth/callback");
      calls.push({ kind: "exchange" });
      return { accessToken: "ya29.fake-access", refreshToken: "rt.fake-refresh", expiresInSec: 3600, scope: GCAL_SCOPE, email: "marc.gcal.e2e@gmail.com" };
    },
    async refreshAccess(refreshToken) {
      calls.push({ kind: "refresh", token: refreshToken });
      return { accessToken: "ya29.renewed", expiresInSec: 3600 };
    },
    async revoke(token) {
      calls.push({ kind: "revoke", token });
    },
    async upsertEvent(_accessToken, _calendarId, googleId, body) {
      calls.push({ kind: "upsert", googleId, body });
      if (failNext) {
        failNext = false;
        throw new Error("Google indisponible (simulé)");
      }
      return googleId ?? `gev_${++seq}`;
    },
    async deleteEvent(_accessToken, _calendarId, googleId) {
      calls.push({ kind: "delete", googleId });
      if (failNext) {
        failNext = false;
        throw new Error("Google indisponible (simulé)");
      }
    },
  };

  const agent = () => request(app.getHttpServer());
  const authed = (token: string) => ({
    get: (url: string) => agent().get(url).set("Authorization", `Bearer ${token}`),
    post: (url: string) => agent().post(url).set("Authorization", `Bearer ${token}`),
    delete: (url: string) => agent().delete(url).set("Authorization", `Bearer ${token}`),
  });
  const login = async (email: string): Promise<string> => {
    const res = await agent().post("/api/auth/login").send({ email, password: PASSWORD });
    expect(res.status).toBe(200);
    return res.body.accessToken as string;
  };
  const opBody = (name: string, input: unknown) => ({ opKey: randomUUID(), name, input, clientNow: new Date().toISOString() });
  /** L'envoi Google part APRÈS la réponse de l'op : on attend qu'il arrive. */
  const waitFor = async (pred: () => boolean | Promise<boolean>, tries = 60) => {
    for (let i = 0; i < tries; i++) {
      if (await pred()) return true;
      await new Promise((r) => setTimeout(r, 150));
    }
    return pred();
  };
  const makeRdv = (reason: string, start: string) =>
    authed(tokenDg).post("/api/ops").send(
      opBody("agenda.creerRdv", {
        input: {
          establishmentId: est,
          clientId,
          practitionerId: DG_USER,
          start,
          durationMin: 30,
          reason,
          resource: "",
          reminder: { enabled: false, channel: "sms", offsetHours: 24 },
        },
      }),
    );

  beforeAll(async () => {
    if (!TEST_DB_URL) throw new Error("DATABASE_URL_TEST est vide : remplissez apps/api/.env avec l'adresse directe de cliva_test.");
    execSync("pnpm exec prisma migrate deploy", { env: { ...process.env, DIRECT_URL: TEST_DB_URL }, stdio: "inherit" });

    // Configuration OAuth de test + clé de chiffrement des jetons.
    process.env.GOOGLE_CLIENT_ID = "test-google-client-id.apps.googleusercontent.com";
    process.env.GOOGLE_CLIENT_SECRET = "test-google-secret";
    process.env.GOOGLE_REDIRECT_URI = "http://localhost:3000/api/gcal/oauth/callback";
    process.env.TOKEN_ENC_KEY = randomBytes(32).toString("hex");
    process.env.GCAL_WORKER_MS = "0"; // la file est jouée après chaque écriture + via /gcal/retry

    prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString: TEST_DB_URL }) });
    const passwordHash = await hash(PASSWORD);

    // État RÉDUIT (quota Neon) : utilisateurs + établissements + un client.
    const seed = stripDemoPasswords(createSeed(new Date())) as DemoDB;
    const small = { ...seed } as Record<string, unknown>;
    for (const [k, v] of Object.entries(small)) if (Array.isArray(v) && !["users", "establishments", "clients"].includes(k)) small[k] = v.slice(0, 1);
    const data = small as unknown as DemoDB;
    est = data.establishments[0].id;
    clientId = data.clients[0].id;

    await prisma.clinic.upsert({ where: { id: CLINIC }, update: {}, create: { id: CLINIC, name: "Clinique gcal (test)", country: "CI", licenseStatus: "trial" } });
    await prisma.clinicState.upsert({
      where: { clinicId: CLINIC },
      update: { data: data as object, schemaVersion: SCHEMA_VERSION, version: { increment: 1 } },
      create: { clinicId: CLINIC, version: 1, schemaVersion: SCHEMA_VERSION, data: data as object },
    });
    await prisma.account.upsert({
      where: { clinicId_userId: { clinicId: CLINIC, userId: DG_USER } },
      update: { passwordHash, active: true, icalToken: null },
      create: { clinicId: CLINIC, userId: DG_USER, email: DG_EMAIL, passwordHash, roleId: "dg", active: true },
    });
    await prisma.googleLink.deleteMany({ where: { clinicId: CLINIC } });
    await prisma.googleEvent.deleteMany({ where: { clinicId: CLINIC } });

    process.env.DATABASE_URL = TEST_DB_URL;
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(GCAL_TRANSPORT)
      .useValue(recorder)
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    tokenDg = await login(DG_EMAIL);
  });

  afterAll(async () => {
    await prisma?.clinic.deleteMany({ where: { id: CLINIC } });
    await prisma?.$disconnect();
    await app?.close();
  });

  it("GET /api/gcal/status : configuré, pas encore relié ; /connect donne l'URL de consentement", async () => {
    const st = await authed(tokenDg).get("/api/gcal/status");
    expect(st.status).toBe(200);
    expect(st.body).toMatchObject({ configured: true, connected: false, icalToken: null });

    const connect = await authed(tokenDg).get("/api/gcal/connect");
    expect(connect.status).toBe(200);
    const url = new URL(connect.body.url);
    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(url.searchParams.get("client_id")).toBe(process.env.GOOGLE_CLIENT_ID);
    expect(url.searchParams.get("redirect_uri")).toBe("http://localhost:3000/api/gcal/oauth/callback");
    expect(url.searchParams.get("scope")).toBe(GCAL_SCOPE); // calendar.events uniquement
    expect(url.searchParams.get("access_type")).toBe("offline");
    expect(url.searchParams.get("state")).toBeTruthy();
  });

  it("callback OAuth : jetons stockés CHIFFRÉS, état « connecté », retour vers la page", async () => {
    const connect = await authed(tokenDg).get("/api/gcal/connect");
    const state = new URL(connect.body.url).searchParams.get("state")!;
    // Le navigateur revient de Google sur l'URL de rappel (sans jeton d'accès : publique).
    const cb = await agent().get(`/api/gcal/oauth/callback?code=code-de-test&state=${encodeURIComponent(state)}`);
    expect(cb.status).toBe(302);
    expect(cb.headers.location).toBe("/agenda/google?gcal=ok");
    expect(calls.some((c) => c.kind === "exchange")).toBe(true);

    const link = await prisma.googleLink.findUnique({ where: { clinicId_userId: { clinicId: CLINIC, userId: DG_USER } } });
    expect(link?.email).toBe("marc.gcal.e2e@gmail.com");
    // Jamais en clair en base : le blob est déchiffrable côté serveur seulement.
    expect(link!.accessTokenEnc).not.toContain("ya29.fake-access");
    expect(decryptToken(link!.accessTokenEnc)).toBe("ya29.fake-access");
    expect(decryptToken(link!.refreshTokenEnc)).toBe("rt.fake-refresh");

    const st = await authed(tokenDg).get("/api/gcal/status");
    expect(st.body).toMatchObject({ configured: true, connected: true, account: "marc.gcal.e2e@gmail.com" });
    // L'état partagé reflète la connexion (gcal.settings → sendToGcal autorisé).
    const s = (await authed(tokenDg).get("/api/state")).body.data as DemoDB;
    expect(s.gcal?.settings[DG_USER]?.connected).toBe(true);
  });

  it("callback OAuth : state falsifié ou expiré → erreur, aucune liaison", async () => {
    const cb = await agent().get("/api/gcal/oauth/callback?code=code-de-test&state=etat.invalide.for");
    expect(cb.status).toBe(302);
    expect(cb.headers.location).toBe("/agenda/google?gcal=erreur");
  });

  it("RDV créé → 1 événement Google ; modifié → mise à jour du MÊME événement ; annulé → supprimé", async () => {
    const day = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
    calls.length = 0;

    // Création : op ok + un seul insert Google.
    const res = await makeRdv("Vaccination Rex", `${day}T09:00`);
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    const apptId = res.body.data as string;
    expect(await waitFor(() => calls.some((c) => c.kind === "upsert"))).toBe(true);
    const inserts = calls.filter((c) => c.kind === "upsert" && c.googleId === null);
    expect(inserts).toHaveLength(1);
    expect((inserts[0].body?.start as { dateTime: string }).dateTime).toContain(`${day}T09:00`);
    const row = await prisma.googleEvent.findUnique({ where: { clinicId_userId_ref: { clinicId: CLINIC, userId: DG_USER, ref: `rdv:${apptId}` } } });
    expect(row?.status).toBe("synced");
    const googleId = row!.googleId!;
    expect(googleId).toMatch(/^gev_/);

    // Modification : update sur le MÊME événement Google (pas de doublon).
    const mod = await authed(tokenDg).post("/api/ops").send(
      opBody("agenda.modifierRdv", {
        id: apptId,
        input: {
          establishmentId: est, clientId, practitionerId: DG_USER,
          start: `${day}T11:00`, durationMin: 45, reason: "Vaccination Rex (décalé)", resource: "",
          reminder: { enabled: false, channel: "sms", offsetHours: 24 },
        },
      }),
    );
    expect(mod.body.ok).toBe(true);
    expect(await waitFor(() => calls.filter((c) => c.kind === "upsert" && c.googleId === googleId).length > 0)).toBe(true);
    const updates = calls.filter((c) => c.kind === "upsert" && c.googleId === googleId);
    expect(updates).toHaveLength(1);
    expect((updates[0].body?.start as { dateTime: string }).dateTime).toContain(`${day}T11:00`);
    // Toujours UNE seule ligne pour ce RDV.
    const rows = await prisma.googleEvent.findMany({ where: { clinicId: CLINIC, userId: DG_USER, ref: `rdv:${apptId}` } });
    expect(rows).toHaveLength(1);

    // Annulation : l'événement Google est supprimé.
    const cancel = await authed(tokenDg).post("/api/ops").send(opBody("agenda.annulerRdv", { id: apptId, reason: "Client absent" }));
    expect(cancel.body.ok).toBe(true);
    expect(await waitFor(() => calls.some((c) => c.kind === "delete" && c.googleId === googleId))).toBe(true);
    expect(await waitFor(async () => !(await prisma.googleEvent.findUnique({ where: { clinicId_userId_ref: { clinicId: CLINIC, userId: DG_USER, ref: `rdv:${apptId}` } } })))).toBe(true);
  });

  it("échec Google : le RDV est quand même enregistré, l'envoi part en file puis réussit au retry", async () => {
    const day = new Date(Date.now() + 6 * 86_400_000).toISOString().slice(0, 10);
    calls.length = 0;
    failNext = true; // le premier appel Google échoue

    const res = await makeRdv("Consultation Panne", `${day}T14:00`);
    expect(res.body.ok).toBe(true); // jamais bloqué par Google
    const apptId = res.body.data as string;
    const ref = `rdv:${apptId}`;

    // L'envoi a été tenté et a échoué : ligne en attente avec prochaine tentative planifiée.
    const rowOf = () => prisma.googleEvent.findUnique({ where: { clinicId_userId_ref: { clinicId: CLINIC, userId: DG_USER, ref } } });
    expect(await waitFor(async () => ((await rowOf())?.attempts ?? 0) >= 1)).toBe(true);
    const row = await rowOf();
    expect(row?.status).toBe("pending");
    expect(row?.attempts).toBe(1);
    expect(row?.lastError).toContain("Google indisponible");
    expect(row!.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());

    const st = await authed(tokenDg).get("/api/gcal/status");
    const ev = (st.body.events as { ref: string; status: string }[]).find((e) => e.ref === ref);
    expect(ev?.status).toBe("pending");

    // « Réessayer » depuis l'écran : remet à échéance → l'envoi passe.
    expect((await authed(tokenDg).post("/api/gcal/retry")).status).toBe(200);
    expect(await waitFor(async () => (await prisma.googleEvent.findUnique({ where: { clinicId_userId_ref: { clinicId: CLINIC, userId: DG_USER, ref } } }))?.status === "synced")).toBe(true);
    expect(calls.filter((c) => c.kind === "upsert").length).toBeGreaterThanOrEqual(2);
  });

  it("envoi manuel (gcal.envoyer) avec rappels → corps Google exact ; gcal.retirer → suppression", async () => {
    const day = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
    calls.length = 0;
    const res = await authed(tokenDg).post("/api/ops").send(
      opBody("gcal.envoyer", {
        ref: "test:e2e-1",
        event: { title: "Réunion d'équipe", start: `${day}T08:30`, end: `${day}T09:00` },
        reminders: [
          { amount: 10, unit: "minutes", method: "popup" },
          { amount: 1, unit: "jours", method: "email" },
        ],
        recurrence: { freq: "WEEKLY", interval: 1, count: 4 },
      }),
    );
    expect(res.body.ok).toBe(true);
    expect(await waitFor(() => calls.some((c) => c.kind === "upsert" && (c.body?.summary as string)?.includes("Réunion")))).toBe(true);
    const up = calls.find((c) => c.kind === "upsert")!;
    expect(up.body?.recurrence).toEqual(["RRULE:FREQ=WEEKLY;COUNT=4"]);
    expect(up.body?.reminders).toEqual({ useDefault: false, overrides: [{ method: "popup", minutes: 10 }, { method: "email", minutes: 1440 }] });

    const sentId = ((await authed(tokenDg).get("/api/state")).body.data as DemoDB).gcal?.sent.find((e) => e.ref === "test:e2e-1")?.id;
    const rm = await authed(tokenDg).post("/api/ops").send(opBody("gcal.retirer", { id: sentId }));
    expect(rm.body.ok).toBe(true);
    expect(await waitFor(() => calls.some((c) => c.kind === "delete"))).toBe(true);
  });

  it("flux iCal privé : jeton → .ics avec mes RDV ; révoqué → 404", async () => {
    const day = new Date(Date.now() + 8 * 86_400_000).toISOString().slice(0, 10);
    const res = await makeRdv("RDV pour iCal", `${day}T10:00`);
    expect(res.body.ok).toBe(true);

    const tok = await authed(tokenDg).post("/api/gcal/ical-token");
    expect(tok.status).toBe(200);
    const token = tok.body.token as string;
    expect(token).toMatch(/^[0-9a-f]{48}$/);

    // Le flux est public (le jeton fait foi) : pas d'en-tête Authorization.
    const feed = await agent().get(`/api/gcal/ical/${token}`);
    expect(feed.status).toBe(200);
    expect(feed.headers["content-type"]).toContain("text/calendar");
    expect(feed.text).toContain("BEGIN:VCALENDAR");
    expect(feed.text).toContain("BEGIN:VEVENT");
    expect(feed.text).toContain("RDV pour iCal");
    expect(feed.text).toContain("BEGIN:VALARM"); // rappels par défaut

    expect((await authed(tokenDg).delete("/api/gcal/ical-token")).status).toBe(200);
    expect((await agent().get(`/api/gcal/ical/${token}`)).status).toBe(404);
  });

  it("événement d'agenda individuel : créé → envoyé ; supprimé → retiré", async () => {
    const day = new Date(Date.now() + 9 * 86_400_000).toISOString().slice(0, 10);
    calls.length = 0;
    const res = await authed(tokenDg).post("/api/ops").send(
      opBody("agenda.evenement.enregistrer", {
        kind: "perso",
        title: "Dentiste",
        start: `${day}T17:00`,
        end: `${day}T18:00`,
        participantIds: [],
        visibility: "prive",
        othersSee: "occupe",
        blocksAppointments: false,
      }),
    );
    expect(res.body.ok).toBe(true);
    expect(await waitFor(() => calls.some((c) => c.kind === "upsert" && c.body?.summary === "Dentiste"))).toBe(true);
    const evId = res.body.data as string;
    const row = await prisma.googleEvent.findUnique({ where: { clinicId_userId_ref: { clinicId: CLINIC, userId: DG_USER, ref: `evt:${evId}` } } });
    expect(row?.status).toBe("synced");

    const del = await authed(tokenDg).post("/api/ops").send(opBody("agenda.evenement.supprimer", { id: evId }));
    expect(del.body.ok).toBe(true);
    expect(await waitFor(() => calls.some((c) => c.kind === "delete" && c.googleId === row!.googleId))).toBe(true);
  });

  it("déconnexion : révocation côté Google + jetons supprimés, statut déconnecté", async () => {
    calls.length = 0;
    const res = await authed(tokenDg).post("/api/ops").send(opBody("gcal.deconnecter", {}));
    expect(res.body.ok).toBe(true);
    expect(await waitFor(() => calls.some((c) => c.kind === "revoke"))).toBe(true);
    // La révocation a porté le refresh_token déchiffré.
    const rev = calls.find((c) => c.kind === "revoke")!;
    expect(rev.token).toBe("rt.fake-refresh");

    expect(await waitFor(async () => !(await prisma.googleLink.findUnique({ where: { clinicId_userId: { clinicId: CLINIC, userId: DG_USER } } })))).toBe(true);
    const st = await authed(tokenDg).get("/api/gcal/status");
    expect(st.body.connected).toBe(false);
    // La file locale est purgée : plus rien à envoyer.
    const remaining = await prisma.googleEvent.findMany({ where: { clinicId: CLINIC, userId: DG_USER } });
    expect(remaining).toHaveLength(0);
  });
});
