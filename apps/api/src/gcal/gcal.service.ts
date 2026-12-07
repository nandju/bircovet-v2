// Liaison Google Agenda — cœur serveur.
//
// - OAuth par utilisateur : l'URL de consentement porte un « state » chiffré
//   (compte + expiration) ; le callback échange le code et stocke les jetons
//   CHIFFRÉS dans google_links (jamais envoyés au navigateur).
// - Synchronisation sortante : afterWrite() compare l'état avant/après chaque
//   opération validée (RDV, événements d'agenda, journal gcal.sent, retraits)
//   et empile dans google_events ; processQueue() joue les envois avec des
//   tentatives espacées — un échec Google ne bloque jamais le RDV dans Cliva.
// - Idempotent : ref Cliva ↔ googleId mémorisé → jamais de doublon.
// - Flux iCal privé par utilisateur (jeton révocable) sans compte Google.
import {
  Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit,
} from "@nestjs/common";
import { randomBytes } from "node:crypto";
import {
  apiPayload, buildFeedIcs, eventFromAgendaEvent, eventFromAppointment,
  gcalSettingsOf, isoLocal, SCHEMA_VERSION, sentFor,
  type AgendaEvent, type Appointment, type DemoDB, type GcalRecurrence, type GcalReminder, type GcalSentEvent,
} from "@cliva/core";
import type { Prisma } from "../generated/prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { ClinicStateCache } from "../state/clinic-state-cache.service";
import { persistNewState } from "../state/clinic-tables";
import type { AuthUser } from "../auth/current-user.decorator";
import { decryptToken, encryptToken, tokenEncConfigured } from "./gcal.crypto";
import { GCAL_SCOPE, GCAL_TRANSPORT, type GcalTransport } from "./gcal.transport";

interface OauthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

/** Retours progressifs des nouvelles tentatives (minutes). */
const RETRY_MINUTES = [1, 5, 15, 60, 180, 480];
const MAX_ATTEMPTS = 7;
/** Fenêtre du flux iCal : 15 jours en arrière, 90 jours devant. */
const ICAL_PAST_DAYS = 15;
const ICAL_FUTURE_DAYS = 90;

const CANCELLED = new Set(["annule", "absent"]);

/** Champs d'un RDV dont le changement doit être répercuté dans Google. */
const apptSyncFields = (a: Appointment) =>
  JSON.stringify([a.start, a.durationMin, a.reason, a.status, a.practitionerId, a.clientId, a.patientId, a.establishmentId]);

/** Champs d'un événement d'agenda dont le changement doit être répercuté. */
const evtSyncFields = (e: AgendaEvent) =>
  JSON.stringify([e.title, e.start, e.end, e.location, e.notes, e.participantIds, e.ownerId]);

export interface GcalStatusEvent {
  ref: string;
  title: string;
  status: string;
  updatedAt: Date;
  lastError: string | null;
}

export interface GcalStatus {
  configured: boolean;
  connected: boolean;
  account?: string;
  connectedAt?: string;
  calendar?: string;
  /** Jeton du lien iCal privé (null = aucun ; l'écran compose l'URL). */
  icalToken: string | null;
  events: GcalStatusEvent[];
}

@Injectable()
export class GcalService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(GcalService.name);
  private timer: ReturnType<typeof setInterval> | null = null;
  private processing = false;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ClinicStateCache) private readonly cache: ClinicStateCache,
    @Inject(GCAL_TRANSPORT) private readonly transport: GcalTransport,
  ) {}

  onModuleInit() {
    const ms = Number(process.env.GCAL_WORKER_MS ?? 60_000);
    if (ms > 0) {
      this.timer = setInterval(() => void this.processQueue().catch(() => {}), ms);
      this.timer.unref();
    }
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  /* ---------- Configuration ---------- */

  config(): OauthConfig | null {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
    const redirectUri = process.env.GOOGLE_REDIRECT_URI?.trim();
    if (!clientId || !clientSecret || !redirectUri || !tokenEncConfigured()) return null;
    return { clientId, clientSecret, redirectUri };
  }

  get configured(): boolean {
    return this.config() !== null;
  }

  /* ---------- Connexion OAuth ---------- */

  /** URL de consentement Google ; « state » = identité chiffrée + expiration (10 min). */
  authUrl(auth: AuthUser): { configured: boolean; url?: string } {
    const cfg = this.config();
    if (!cfg) return { configured: false };
    const state = encryptToken(JSON.stringify({
      a: auth.accountId,
      c: auth.clinicId,
      u: auth.userId,
      e: Date.now() + 10 * 60_000,
    }));
    const q = new URLSearchParams({
      client_id: cfg.clientId,
      redirect_uri: cfg.redirectUri,
      response_type: "code",
      scope: GCAL_SCOPE,
      access_type: "offline",
      prompt: "consent",
      state,
    });
    return { configured: true, url: `https://accounts.google.com/o/oauth2/v2/auth?${q.toString()}` };
  }

  /** Retour de Google : échange du code, stockage chiffré, état « connecté ». */
  async handleCallback(code: string, state: string): Promise<boolean> {
    const cfg = this.config();
    if (!cfg || !code || !state) return false;
    let payload: { a: string; c: string; u: string; e: number };
    try {
      payload = JSON.parse(decryptToken(state)) as typeof payload;
      if (!payload.a || !payload.c || !payload.u || payload.e < Date.now()) return false;
    } catch {
      return false;
    }
    // Le compte à l'origine de la demande doit toujours exister et être actif.
    const account = await this.prisma.account.findFirst({
      where: { id: payload.a, clinicId: payload.c, userId: payload.u, active: true },
      select: { id: true },
    });
    if (!account) return false;

    const tokens = await this.transport.exchangeCode(code, cfg.redirectUri, cfg.clientId, cfg.clientSecret);
    await this.prisma.googleLink.upsert({
      where: { clinicId_userId: { clinicId: payload.c, userId: payload.u } },
      update: {
        accountId: payload.a,
        email: tokens.email,
        accessTokenEnc: encryptToken(tokens.accessToken),
        refreshTokenEnc: encryptToken(tokens.refreshToken),
        tokenExpiry: new Date(Date.now() + tokens.expiresInSec * 1000),
        scope: tokens.scope,
      },
      create: {
        clinicId: payload.c,
        accountId: payload.a,
        userId: payload.u,
        email: tokens.email,
        accessTokenEnc: encryptToken(tokens.accessToken),
        refreshTokenEnc: encryptToken(tokens.refreshToken),
        tokenExpiry: new Date(Date.now() + tokens.expiresInSec * 1000),
        scope: tokens.scope,
      },
    });
    // « connecté » vit dans l'état partagé : l'écran et sendToGcal le lisent là.
    await this.markConnected(payload.c, payload.u, tokens.email);
    return true;
  }

  /** Écrit connected=true dans gcal.settings (même verrou/version qu'une op). */
  private async markConnected(clinicId: string, userId: string, email: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { version, data, tablesMigrated } = await this.cache.forUpdate(tx, clinicId);
      const after = structuredClone(data);
      const g = (after.gcal = after.gcal ?? { settings: {}, sent: [] });
      const now = isoLocal(new Date());
      g.settings[userId] = {
        ...gcalSettingsOf(after, userId),
        connected: true,
        account: email,
        connectedAt: now,
      };
      await persistNewState(tx, clinicId, data as unknown as Record<string, unknown>, after as unknown as Record<string, unknown>, tablesMigrated, version + 1, after.schemaVersion ?? SCHEMA_VERSION);
      this.cache.set(clinicId, version + 1, after);
    }, { timeout: 15_000 });
  }

  /* ---------- Statut visible ---------- */

  async status(auth: AuthUser): Promise<GcalStatus> {
    const [link, account, events] = await Promise.all([
      this.prisma.googleLink.findUnique({
        where: { clinicId_userId: { clinicId: auth.clinicId, userId: auth.userId } },
        select: { email: true, calendarId: true, createdAt: true },
      }),
      this.prisma.account.findUnique({
        where: { id: auth.accountId },
        select: { icalToken: true },
      }),
      this.prisma.googleEvent.findMany({
        where: { clinicId: auth.clinicId, userId: auth.userId },
        select: { ref: true, title: true, status: true, updatedAt: true, lastError: true },
        orderBy: { updatedAt: "desc" },
        take: 200,
      }),
    ]);
    return {
      configured: this.configured,
      connected: !!link,
      account: link?.email,
      calendar: link?.calendarId,
      connectedAt: link?.createdAt.toISOString(),
      icalToken: account?.icalToken ?? null,
      events,
    };
  }

  /* ---------- File d'envois ---------- */

  /** Empile (ou ré-empile) un envoi : idempotent par (clinique, user, ref). */
  private async enqueue(
    clinicId: string,
    userId: string,
    ref: string,
    action: "upsert" | "delete",
    title: string,
    payload: Record<string, unknown> | null,
  ): Promise<void> {
    await this.prisma.googleEvent.upsert({
      where: { clinicId_userId_ref: { clinicId, userId, ref } },
      update: {
        action,
        title,
        payload: (payload ?? undefined) as Prisma.InputJsonValue | undefined,
        status: "pending",
        attempts: 0,
        nextAttemptAt: new Date(),
        lastError: null,
      },
      create: { clinicId, userId, ref, action, title, payload: (payload ?? undefined) as Prisma.InputJsonValue | undefined },
    });
  }

  /** Corps Google + titre pour une entrée du journal gcal.sent. */
  private sentPayload(e: Pick<GcalSentEvent, "title" | "start" | "end"> & { reminders: GcalReminder[]; recurrence?: GcalRecurrence }) {
    return apiPayload({ title: e.title, start: e.start, end: e.end }, e.reminders, e.recurrence);
  }

  /**
   * Appelé après CHAQUE écriture d'état validée (OpsService) : répercute dans
   * Google les changements de RDV, d'événements d'agenda et du journal gcal.sent.
   * Ne lève jamais : le métier a déjà réussi.
   */
  async afterWrite(clinicId: string, actorId: string, opName: string, before: DemoDB, after: DemoDB): Promise<void> {
    try {
      if (!this.configured) return;
      const queued: Promise<void>[] = [];

      // Déconnexion demandée via l'op : révocation Google + purge des jetons.
      if (opName === "gcal.deconnecter") await this.disconnectUser(clinicId, actorId);

      const sentBefore = new Map((before.gcal?.sent ?? []).map((e) => [`${e.userId}|${e.ref}`, e]));
      const sentAfter = new Map((after.gcal?.sent ?? []).map((e) => [`${e.userId}|${e.ref}`, e]));

      // 1) Envois explicites : entrées gcal.sent ajoutées ou modifiées.
      for (const [k, e] of sentAfter) {
        const prev = sentBefore.get(k);
        if (prev && JSON.stringify(prev) === JSON.stringify(e)) continue;
        queued.push(this.enqueue(clinicId, e.userId, e.ref, "upsert", e.title, this.sentPayload(e)));
      }
      // Entrées retirées du journal → suppression côté Google.
      for (const [k, e] of sentBefore) {
        if (!sentAfter.has(k)) {
          queued.push(this.enqueue(clinicId, e.userId, e.ref, "delete", e.title, null));
        }
      }

      // 2) Rendez-vous : création / modification / annulation / suppression.
      const apptBefore = new Map((before.appointments ?? []).map((a) => [a.id, a]));
      const apptAfter = new Map((after.appointments ?? []).map((a) => [a.id, a]));
      for (const a of apptAfter.values()) {
        const prev = apptBefore.get(a.id);
        if (prev && apptSyncFields(prev) === apptSyncFields(a)) continue;
        const st = gcalSettingsOf(after, a.practitionerId);
        if (!st.connected || st.syncAppointments === false) continue;
        const ref = `rdv:${a.id}`;
        if (CANCELLED.has(a.status)) {
          // Le RDV vient d'être annulé : retirer l'événement s'il était envoyé.
          if (prev && !CANCELLED.has(prev.status) && (sentFor(after, ref, a.practitionerId) || sentFor(before, ref, a.practitionerId) || (await this.knownRef(clinicId, a.practitionerId, ref)))) {
            queued.push(this.enqueue(clinicId, a.practitionerId, ref, "delete", `RDV ${a.start.slice(0, 16)}`, null));
          }
          continue;
        }
        // Un envoi manuel existe ? Il fait foi (rappels/répétition personnalisés).
        const sent = sentFor(after, ref, a.practitionerId);
        if (sent) continue; // déjà pris en charge par le point 1
        const ev = eventFromAppointment(after, a, st.privacy);
        queued.push(this.enqueue(clinicId, a.practitionerId, ref, "upsert", ev.title, apiPayload(ev, st.defaults)));
      }
      // RDV supprimés de l'état (rare, fusion de doublons) : retirer de Google.
      for (const a of apptBefore.values()) {
        if (apptAfter.has(a.id)) continue;
        const ref = `rdv:${a.id}`;
        if (sentFor(before, ref, a.practitionerId) || (await this.knownRef(clinicId, a.practitionerId, ref))) {
          queued.push(this.enqueue(clinicId, a.practitionerId, ref, "delete", `RDV ${a.start.slice(0, 16)}`, null));
        }
      }

      // 3) Événements d'agenda individuels : agenda personnel de l'auteur.
      const evBefore = new Map((before.agendaEvents ?? []).map((e) => [e.id, e]));
      const evAfter = new Map((after.agendaEvents ?? []).map((e) => [e.id, e]));
      for (const e of evAfter.values()) {
        const prev = evBefore.get(e.id);
        if (prev && evtSyncFields(prev) === evtSyncFields(e)) continue;
        const st = gcalSettingsOf(after, e.ownerId);
        if (!st.connected || st.syncEvents === false) continue;
        const ref = `evt:${e.id}`;
        if (sentFor(after, ref, e.ownerId)) continue; // envoi manuel fait foi
        const ev = eventFromAgendaEvent(e);
        queued.push(this.enqueue(clinicId, e.ownerId, ref, "upsert", ev.title, apiPayload(ev, st.defaults)));
      }
      for (const e of evBefore.values()) {
        if (evAfter.has(e.id)) continue;
        const ref = `evt:${e.id}`;
        if (sentFor(before, ref, e.ownerId) || (await this.knownRef(clinicId, e.ownerId, ref))) {
          queued.push(this.enqueue(clinicId, e.ownerId, ref, "delete", e.title, null));
        }
      }

      if (queued.length) {
        await Promise.all(queued);
        void this.processQueue(clinicId).catch(() => {});
      }
    } catch (e) {
      this.log.warn(`afterWrite Google ignoré (${clinicId.slice(0, 8)}…) : ${(e as Error).message}`);
    }
  }

  private async knownRef(clinicId: string, userId: string, ref: string): Promise<boolean> {
    const row = await this.prisma.googleEvent.findUnique({
      where: { clinicId_userId_ref: { clinicId, userId, ref } },
      select: { id: true },
    });
    return !!row;
  }

  /* ---------- Déconnexion ---------- */

  /** Révoque le jeton chez Google puis supprime la liaison et la file locale. */
  async disconnectUser(clinicId: string, userId: string): Promise<void> {
    const link = await this.prisma.googleLink.findUnique({
      where: { clinicId_userId: { clinicId, userId } },
    });
    if (link) {
      try {
        await this.transport.revoke(decryptToken(link.refreshTokenEnc));
      } catch (e) {
        this.log.warn(`Révocation Google non confirmée : ${(e as Error).message}`);
      }
    }
    await this.prisma.$transaction([
      this.prisma.googleLink.deleteMany({ where: { clinicId, userId } }),
      this.prisma.googleEvent.deleteMany({ where: { clinicId, userId } }),
    ]);
  }

  /* ---------- Traitement de la file ---------- */

  /** Jeton d'accès frais pour un envoi ; renvoie null si le compte n'est plus relié. */
  private async accessTokenOf(linkId: string): Promise<{ accessToken: string; calendarId: string } | null> {
    const cfg = this.config();
    const link = await this.prisma.googleLink.findUnique({ where: { id: linkId } });
    if (!cfg || !link) return null;
    if (link.tokenExpiry && link.tokenExpiry.getTime() > Date.now() + 60_000) {
      return { accessToken: decryptToken(link.accessTokenEnc), calendarId: link.calendarId };
    }
    // Jeton expiré : renouvellement (le refresh_token seul suffit à Google).
    const fresh = await this.transport.refreshAccess(decryptToken(link.refreshTokenEnc), cfg.clientId, cfg.clientSecret);
    const tokenExpiry = new Date(Date.now() + fresh.expiresInSec * 1000);
    await this.prisma.googleLink.update({
      where: { id: link.id },
      data: { accessTokenEnc: encryptToken(fresh.accessToken), tokenExpiry },
    });
    return { accessToken: fresh.accessToken, calendarId: link.calendarId };
  }

  /**
   * Joue les envois arrivés à échéance (appelé après chaque écriture,
   * périodiquement par le worker, et sur « Réessayer » depuis l'écran).
   */
  async processQueue(clinicId?: string): Promise<void> {
    if (this.processing || !this.configured) return;
    this.processing = true;
    try {
      const due = await this.prisma.googleEvent.findMany({
        where: {
          ...(clinicId ? { clinicId } : {}),
          status: { in: ["pending", "failed"] },
          nextAttemptAt: { lte: new Date() },
        },
        orderBy: { nextAttemptAt: "asc" },
        take: 25,
      });
      const links = new Map<string, string>(); // `${clinicId}|${userId}` → linkId
      for (const row of due) {
        const linkKey = `${row.clinicId}|${row.userId}`;
        if (!links.has(linkKey)) {
          const link = await this.prisma.googleLink.findUnique({
            where: { clinicId_userId: { clinicId: row.clinicId, userId: row.userId } },
            select: { id: true },
          });
          links.set(linkKey, link?.id ?? "");
        }
        const linkId = links.get(linkKey);
        if (!linkId) {
          await this.prisma.googleEvent.update({
            where: { id: row.id },
            data: { status: "failed", lastError: "Compte Google non relié.", nextAttemptAt: this.nextRetry(MAX_ATTEMPTS) },
          });
          continue;
        }
        try {
          const { accessToken, calendarId } = (await this.accessTokenOf(linkId)) ?? { accessToken: "", calendarId: "" };
          if (!accessToken) throw new Error("Compte Google non relié.");
          if (row.action === "delete") {
            if (row.googleId) await this.transport.deleteEvent(accessToken, calendarId, row.googleId);
            await this.prisma.googleEvent.delete({ where: { id: row.id } });
          } else {
            const googleId = await this.transport.upsertEvent(accessToken, calendarId, row.googleId, (row.payload ?? {}) as Record<string, unknown>);
            await this.prisma.googleEvent.update({
              where: { id: row.id },
              data: { googleId, status: "synced", attempts: row.attempts + 1, lastError: null },
            });
          }
        } catch (e) {
          const attempts = row.attempts + 1;
          await this.prisma.googleEvent.update({
            where: { id: row.id },
            data: {
              attempts,
              lastError: (e as Error).message.slice(0, 500),
              status: attempts >= MAX_ATTEMPTS ? "failed" : "pending",
              nextAttemptAt: this.nextRetry(attempts),
            },
          });
        }
      }
    } finally {
      this.processing = false;
    }
  }

  private nextRetry(attempts: number): Date {
    const min = RETRY_MINUTES[Math.min(attempts - 1, RETRY_MINUTES.length - 1)] ?? 480;
    return new Date(Date.now() + min * 60_000);
  }

  /** « Réessayer » depuis l'écran : remet mes envois en échec à échéance immédiate. */
  async retry(auth: AuthUser): Promise<{ ok: true }> {
    await this.prisma.googleEvent.updateMany({
      where: { clinicId: auth.clinicId, userId: auth.userId, status: { in: ["failed", "pending"] } },
      data: { nextAttemptAt: new Date(), status: "pending" },
    });
    void this.processQueue(auth.clinicId).catch(() => {});
    return { ok: true };
  }

  /* ---------- Flux iCal privé ---------- */

  /** Crée (ou régénère : révocation de l'ancien) le jeton du flux iCal. */
  async createIcalToken(auth: AuthUser): Promise<{ token: string }> {
    const token = randomBytes(24).toString("hex");
    await this.prisma.account.update({ where: { id: auth.accountId }, data: { icalToken: token } });
    return { token };
  }

  async revokeIcalToken(auth: AuthUser): Promise<{ ok: true }> {
    await this.prisma.account.update({ where: { id: auth.accountId }, data: { icalToken: null } });
    return { ok: true };
  }

  /** Contenu du flux .ics : mes RDV et mes événements d'agenda, sans auth (le jeton fait foi). */
  async icalFeed(token: string): Promise<string | null> {
    const account = await this.prisma.account.findFirst({
      where: { icalToken: token, active: true },
      select: { clinicId: true, userId: true },
    });
    if (!account) return null;
    const { data } = await this.cache.forRead(this.prisma, account.clinicId);
    const user = data.users.find((u) => u.id === account.userId);
    if (!user) return null;
    const st = gcalSettingsOf(data, account.userId);
    const stamp = isoLocal(new Date());
    const lo = new Date(Date.now() - ICAL_PAST_DAYS * 86400_000).toISOString().slice(0, 10);
    const hi = new Date(Date.now() + ICAL_FUTURE_DAYS * 86400_000).toISOString().slice(0, 10);
    const items: Parameters<typeof buildFeedIcs>[1] = [];
    for (const a of data.appointments ?? []) {
      if (a.practitionerId !== account.userId || CANCELLED.has(a.status)) continue;
      const day = a.start.slice(0, 10);
      if (day < lo || day > hi) continue;
      items.push({ event: eventFromAppointment(data, a, st.privacy), reminders: st.defaults, uid: `rdv-${a.id}` });
    }
    for (const e of data.agendaEvents ?? []) {
      if (e.ownerId !== account.userId && !e.participantIds.includes(account.userId)) continue;
      const day = e.start.slice(0, 10);
      if (day < lo || day > hi) continue;
      items.push({ event: eventFromAgendaEvent(e), reminders: st.defaults, uid: `evt-${e.id}` });
    }
    const name = user.name ? `Cliva — ${user.name}` : "Cliva — Agenda";
    return buildFeedIcs(name, items, stamp);
  }
}
