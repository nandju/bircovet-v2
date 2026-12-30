// Sessions de connexion (v133) : durée maximale absolue, déconnexion après inactivité,
// révocation. Une ligne auth_sessions par connexion ; le jeton d'accès (JWT) porte son
// identifiant (« sid ») et chaque requête est contrôlée ici.
//  - durée maximale : 12 h après la connexion, même si la personne travaille sans arrêt ;
//  - inactivité : délai réglé par le DG (Paramètres, 5 à 60 min, 15 par défaut). Une requête
//    marquée « X-Cliva-Idle » (sondage envoyé par un poste sans clavier ni souris depuis
//    1 minute) est contrôlée mais ne compte PAS comme une activité ;
//  - révocation : déconnexion, mot de passe changé, accès fermé → tout jeton de la session est refusé.
// Un petit cache mémoire évite une lecture en base à chaque requête (revalidé toutes les 5 s,
// et l'activité n'est écrite qu'une fois toutes les 30 s).
import { Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { ClinicStateCache } from "../state/clinic-state-cache.service";
import { PrismaService } from "../prisma/prisma.service";

export const SESSION_MAX_MS = 12 * 60 * 60 * 1000;
export const IDLE_MIN_DEFAULT = 15;
export const IDLE_MIN_MIN = 5;
export const IDLE_MIN_MAX = 60;

const REVALIDATE_MS = 5_000;
const FLUSH_MS = 30_000;
const IDLE_MEMO_MS = 30_000;

interface Entry {
  accountId: string;
  startedAt: number;
  lastSeen: number;
  revoked: boolean;
  checkedAt: number;
  flushedAt: number;
}

/** Réglage « inactivité » du DG, borné (valeur absente ou folle → 15 min). */
export const clampIdleMin = (v: unknown): number => {
  const n = typeof v === "number" ? Math.round(v) : NaN;
  return Number.isFinite(n) && n >= IDLE_MIN_MIN && n <= IDLE_MIN_MAX ? n : IDLE_MIN_DEFAULT;
};

@Injectable()
export class SessionService {
  private readonly entries = new Map<string, Entry>();
  private readonly idleMemo = new Map<string, { ms: number; at: number }>();

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ClinicStateCache) private readonly state: ClinicStateCache,
  ) {}

  /** Ouvre une session (connexion réussie) et renvoie son identifiant. */
  async open(accountId: string): Promise<string> {
    const row = await this.prisma.authSession.create({ data: { accountId } });
    const now = Date.now();
    this.entries.set(row.id, { accountId, startedAt: row.startedAt.getTime(), lastSeen: now, revoked: false, checkedAt: now, flushedAt: now });
    return row.id;
  }

  /** Délai d'inactivité de la clinique en millisecondes (lu dans les paramètres du DG, mis en mémoire 30 s). */
  async idleMs(clinicId: string): Promise<number> {
    const memo = this.idleMemo.get(clinicId);
    if (memo && Date.now() - memo.at < IDLE_MEMO_MS) return memo.ms;
    let min = IDLE_MIN_DEFAULT;
    try {
      const { data } = await this.state.forRead(this.prisma, clinicId);
      min = clampIdleMin((data.settings as { sessionIdleMin?: unknown } | undefined)?.sessionIdleMin);
    } catch {
      /* état illisible : délai par défaut */
    }
    const ms = min * 60_000;
    this.idleMemo.set(clinicId, { ms, at: Date.now() });
    return ms;
  }

  /**
   * Contrôle une session : refuse (401) si elle est révoquée, inconnue, plus vieille que 12 h ou inactive trop
   * longtemps. `touch` : la requête compte comme une activité de la personne.
   */
  async verify(sid: string | undefined | null, who: { accountId: string; clinicId: string }, touch: boolean): Promise<void> {
    if (!sid) throw new UnauthorizedException("Session ancienne : reconnectez-vous");
    const now = Date.now();
    let e = this.entries.get(sid);
    if (!e || now - e.checkedAt > REVALIDATE_MS) {
      const row = await this.prisma.authSession.findUnique({ where: { id: sid } });
      if (!row) {
        this.entries.delete(sid);
        throw new UnauthorizedException("Session terminée : reconnectez-vous");
      }
      e = {
        accountId: row.accountId,
        startedAt: row.startedAt.getTime(),
        // L'activité vue par un autre processus compte aussi.
        lastSeen: Math.max(row.lastSeenAt.getTime(), e?.lastSeen ?? 0),
        revoked: !!row.revokedAt || !!e?.revoked,
        checkedAt: now,
        flushedAt: e?.flushedAt ?? now,
      };
      this.entries.set(sid, e);
    }
    if (e.revoked || e.accountId !== who.accountId) throw new UnauthorizedException("Session terminée : reconnectez-vous");
    if (now - e.startedAt > SESSION_MAX_MS) {
      await this.revoke(sid);
      throw new UnauthorizedException("Session de plus de 12 h : reconnectez-vous");
    }
    if (now - e.lastSeen > (await this.idleMs(who.clinicId))) {
      await this.revoke(sid);
      throw new UnauthorizedException("Session fermée après une période d'inactivité : reconnectez-vous");
    }
    if (touch) {
      e.lastSeen = now;
      if (now - e.flushedAt > FLUSH_MS) {
        e.flushedAt = now;
        void this.prisma.authSession.update({ where: { id: sid }, data: { lastSeenAt: new Date(now) } }).catch(() => undefined);
      }
    }
  }

  /** Ferme la session : tous ses jetons (accès et renouvellement) sont refusés dès maintenant. */
  async revoke(sid: string): Promise<void> {
    const e = this.entries.get(sid);
    if (e) e.revoked = true;
    const at = new Date();
    await this.prisma.$transaction([
      this.prisma.authSession.updateMany({ where: { id: sid, revokedAt: null }, data: { revokedAt: at } }),
      this.prisma.refreshToken.updateMany({ where: { sessionId: sid, revokedAt: null }, data: { revokedAt: at } }),
    ]);
  }

  /** Ferme toutes les sessions d'un compte (mot de passe changé, accès fermé…). */
  async revokeAccount(accountId: string): Promise<void> {
    for (const e of this.entries.values()) if (e.accountId === accountId) e.revoked = true;
    await this.prisma.authSession.updateMany({ where: { accountId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  /**
   * Après une révocation écrite en base par un autre service (mot de passe changé, accès fermé…) : la session est
   * aussi refusée tout de suite par ce processus, sans attendre la prochaine relecture (5 s).
   */
  markRevoked(accountId: string, exceptSid?: string): void {
    for (const [sid, e] of this.entries) if (e.accountId === accountId && sid !== exceptSid) e.revoked = true;
  }

  /** Dernière activité retenue en mémoire (tests). */
  peek(sid: string): number | undefined {
    return this.entries.get(sid)?.lastSeen;
  }

  /** Oublie le cache mémoire (tests, ou après une modification directe en base). */
  forget(): void {
    this.entries.clear();
    this.idleMemo.clear();
  }
}
