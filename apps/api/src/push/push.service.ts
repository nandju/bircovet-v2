// Notifications push (application fermée) et réglages de notification.
//
// - Abonnements : un par appareil (endpoint unique), plusieurs par personne,
//   rattachés au COMPTE authentifié (jamais à un identifiant fourni par le client).
// - Envois : à chaque écriture d'état (opération, scan d'alertes), les
//   notifications NOUVELLES sont classées (RDV, aval, stock, prophylaxie,
//   tâches) puis envoyées aux personnes qui les voient, dont le rôle a le droit
//   de lire le module concerné, et qui n'ont pas désactivé ce type.
// - Clés VAPID uniquement dans l'environnement de l'API (Render).
import { ForbiddenException, Inject, Injectable, Logger, ServiceUnavailableException } from "@nestjs/common";
import {
  newNotifications, normalizePrefs, notificationCategory, pushRecipients,
  type AppNotification, type DemoDB, type NotificationPrefs, type User,
} from "@cliva/core";
import type { AuthUser } from "../auth/current-user.decorator";
import { PrismaService } from "../prisma/prisma.service";
import { ClinicStateCache } from "../state/clinic-state-cache.service";
import { SchemaMigrationService } from "../state/schema-migration.service";
import { PUSH_TRANSPORT, type PushTarget, type PushTransport, type VapidConfig } from "./push.transport";

/** Au-delà, un seul message récapitulatif par personne et par écriture. */
const MAX_PER_USER = 3;
const TTL_SECONDS = 24 * 3600;

export interface PushPayload {
  title: string;
  body: string;
  url: string;
  tag?: string;
}

export interface PushSendReport {
  sent: number;
  failed: number;
  removed: number;
}

@Injectable()
export class PushService {
  private readonly log = new Logger(PushService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ClinicStateCache) private readonly cache: ClinicStateCache,
    @Inject(SchemaMigrationService) private readonly migration: SchemaMigrationService,
    @Inject(PUSH_TRANSPORT) private readonly transport: PushTransport,
  ) {}

  /** Clés VAPID lues à chaque appel (absentes = push désactivé, l'API continue). */
  vapid(): VapidConfig | null {
    const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
    const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
    const subject = process.env.VAPID_SUBJECT?.trim();
    return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null;
  }

  /* ---------- Abonnements ---------- */

  async subscribe(auth: AuthUser, sub: PushTarget & { device?: string }): Promise<{ ok: true }> {
    if (!this.vapid()) throw new ServiceUnavailableException("Notifications push non configurées sur le serveur.");
    // endpoint unique : un appareil réabonné (ou passé à un autre compte sur
    // le même navigateur) est rattaché au compte courant.
    await this.prisma.pushSubscription.upsert({
      where: { endpoint: sub.endpoint },
      update: { accountId: auth.accountId, p256dh: sub.p256dh, auth: sub.auth, device: sub.device ?? null },
      create: { accountId: auth.accountId, endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth, device: sub.device ?? null },
    });
    return { ok: true };
  }

  async unsubscribe(auth: AuthUser, endpoint: string): Promise<{ ok: true; removed: number }> {
    // Seuls les abonnements DU compte courant peuvent être retirés.
    const { count } = await this.prisma.pushSubscription.deleteMany({ where: { endpoint, accountId: auth.accountId } });
    return { ok: true, removed: count };
  }

  async list(auth: AuthUser): Promise<{ id: string; device: string | null; createdAt: Date; endpointHint: string }[]> {
    const subs = await this.prisma.pushSubscription.findMany({
      where: { accountId: auth.accountId },
      select: { id: true, device: true, createdAt: true, endpoint: true },
      orderBy: { createdAt: "asc" },
    });
    // L'endpoint complet n'est pas renvoyé : seule l'origine du service push.
    return subs.map((s) => ({ id: s.id, device: s.device, createdAt: s.createdAt, endpointHint: new URL(s.endpoint).host }));
  }

  /* ---------- Réglages par personne ---------- */

  async getPrefs(auth: AuthUser): Promise<NotificationPrefs> {
    const acc = await this.prisma.account.findUnique({ where: { id: auth.accountId }, select: { notificationPrefs: true } });
    return normalizePrefs(acc?.notificationPrefs);
  }

  async setPrefs(auth: AuthUser, raw: unknown): Promise<NotificationPrefs> {
    const prefs = normalizePrefs(raw);
    await this.prisma.account.update({ where: { id: auth.accountId }, data: { notificationPrefs: prefs as object } });
    return prefs;
  }

  /* ---------- Envois ---------- */

  /** Push de test vers TOUS les appareils de la personne — réservé au DG. */
  async sendTest(auth: AuthUser): Promise<PushSendReport & { devices: number }> {
    await this.migration.ensureCurrent(auth.clinicId);
    const { data } = await this.cache.forRead(this.prisma, auth.clinicId);
    const user = data.users.find((u: User) => u.id === auth.userId);
    if (!user || user.roleId !== "dg") throw new ForbiddenException("Réservé au directeur général.");
    const vapid = this.vapid();
    if (!vapid) throw new ServiceUnavailableException("Notifications push non configurées sur le serveur.");
    const subs = await this.prisma.pushSubscription.findMany({ where: { accountId: auth.accountId } });
    const report = await this.deliver(subs, {
      title: "Cliva — notification de test",
      body: "Si ce message s'affiche alors que Cliva est fermée, le push fonctionne sur cet appareil.",
      url: "/administration/alertes",
      tag: "cliva-test",
    }, vapid, "normal");
    return { ...report, devices: subs.length };
  }

  /**
   * Notifications apparues entre deux états d'une clinique → push.
   * Appelé APRÈS la validation de l'écriture ; ne lève jamais (le métier a réussi).
   */
  async dispatch(clinicId: string, before: DemoDB, after: DemoDB): Promise<void> {
    try {
      const vapid = this.vapid();
      if (!vapid) return;
      const fresh = newNotifications(before, after);
      if (!fresh.length) return;

      const byUser = new Map<string, AppNotification[]>();
      for (const n of fresh) {
        for (const { user } of pushRecipients(after, n)) byUser.set(user.id, [...(byUser.get(user.id) ?? []), n]);
      }
      if (!byUser.size) return;

      const accounts = await this.prisma.account.findMany({
        where: { clinicId, active: true, userId: { in: [...byUser.keys()] } },
        select: { userId: true, notificationPrefs: true, pushSubscriptions: true },
      });
      for (const acc of accounts) {
        if (!acc.pushSubscriptions.length) continue;
        const prefs = normalizePrefs(acc.notificationPrefs);
        const notes = (byUser.get(acc.userId) ?? []).filter((n) => prefs.types[notificationCategory(n)]);
        if (!notes.length) continue;
        const payloads: PushPayload[] = notes.length > MAX_PER_USER
          ? [{ title: `Cliva — ${notes.length} nouvelles notifications`, body: notes.slice(0, 3).map((n) => n.title).join(" ; "), url: "/", tag: "cliva-summary" }]
          : notes.map((n) => ({ title: n.title, body: n.body, url: n.link || "/", tag: n.id }));
        const urgent = notes.some((n) => n.level === "critique");
        for (const p of payloads) await this.deliver(acc.pushSubscriptions, p, vapid, urgent ? "high" : "normal");
      }
    } catch (e) {
      this.log.warn(`push ${clinicId.slice(0, 8)}… : ${e instanceof Error ? e.message : e}`);
    }
  }

  /** Envoi à une liste d'appareils ; abonnements expirés (404/410) supprimés. */
  private async deliver(subs: (PushTarget & { id: string })[], payload: PushPayload, vapid: VapidConfig, urgency: "normal" | "high"): Promise<PushSendReport> {
    const body = JSON.stringify(payload);
    const ok: string[] = [];
    const gone: string[] = [];
    let failed = 0;
    await Promise.all(subs.map(async (s) => {
      try {
        const status = await this.transport.send(s, body, vapid, { ttl: TTL_SECONDS, urgency });
        if (status >= 200 && status < 300) ok.push(s.id);
        else if (status === 404 || status === 410) gone.push(s.id);
        else failed++;
      } catch {
        failed++;
      }
    }));
    if (gone.length) await this.prisma.pushSubscription.deleteMany({ where: { id: { in: gone } } });
    if (ok.length) await this.prisma.pushSubscription.updateMany({ where: { id: { in: ok } }, data: { lastUsedAt: new Date() } });
    return { sent: ok.length, failed, removed: gone.length };
  }
}
