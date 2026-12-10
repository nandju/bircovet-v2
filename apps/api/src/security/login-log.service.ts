// Journal des connexions (table login_events) : chaque tentative ou événement de sécurité est enregistré avec
// date, compte, adresse IP, appareil/navigateur et résultat. Conservation 12 mois (purge quotidienne).
// L'écriture ne lève JAMAIS : un incident de journalisation ne doit pas empêcher une connexion.
import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import type { Request } from "express";
import { PrismaService } from "../prisma/prisma.service";

export type LoginKind = "login" | "logout" | "forgot" | "reset_code" | "2fa_activee" | "2fa_desactivee" | "2fa_reinitialisee";
export type LoginResult = "reussi" | "echec" | "bloque";

export interface ClientMeta {
  ip?: string;
  userAgent?: string;
}

export interface LoginEventInput extends ClientMeta {
  kind: LoginKind;
  result: LoginResult;
  email: string;
  clinicId?: string | null;
  accountId?: string | null;
  userId?: string | null;
  detail?: string;
}

const RETENTION_DAYS = 365;

/** Adresse IP et navigateur de la requête (trust proxy : X-Forwarded-For honoré). */
export const metaOf = (req: Request): ClientMeta => ({ ip: req.ip, userAgent: String(req.headers["user-agent"] ?? "").slice(0, 300) || undefined });

/** « Chrome · Windows » : lisible sans conserver plus que nécessaire. */
export function deviceOf(ua?: string): string | undefined {
  if (!ua) return undefined;
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : /node|supertest|axios|curl/i.test(ua) ? "Outil" : "Navigateur";
  const os = /Android/.test(ua) ? "Android" : /iPhone|iPad|iOS/.test(ua) ? "iOS" : /Windows/.test(ua) ? "Windows" : /Mac OS X|Macintosh/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "Autre";
  return `${browser} · ${os}`;
}

@Injectable()
export class LoginLogService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(LoginLogService.name);
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  onModuleInit() {
    void this.purge();
    this.timer = setInterval(() => void this.purge(), 24 * 60 * 60 * 1000);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async record(e: LoginEventInput): Promise<void> {
    try {
      await this.prisma.loginEvent.create({
        data: {
          clinicId: e.clinicId ?? null,
          accountId: e.accountId ?? null,
          userId: e.userId ?? null,
          email: e.email.slice(0, 200),
          kind: e.kind,
          result: e.result,
          ip: e.ip?.slice(0, 64) ?? null,
          userAgent: e.userAgent?.slice(0, 300) ?? null,
          device: deviceOf(e.userAgent) ?? null,
          detail: e.detail?.slice(0, 300) ?? null,
        },
      });
    } catch (err) {
      this.log.warn(`journal des connexions : écriture ignorée (${(err as Error).message})`);
    }
  }

  /** Conservation 12 mois. */
  async purge(): Promise<number> {
    try {
      const { count } = await this.prisma.loginEvent.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - RETENTION_DAYS * 86_400_000) } } });
      return count;
    } catch {
      return 0;
    }
  }
}
