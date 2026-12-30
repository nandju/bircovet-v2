// Mot de passe oublié — sans e-mail ni SMS (aucun service extérieur ne voit les comptes).
//  1. POST /auth/forgot : réponse IDENTIQUE que l'adresse existe ou non ; si le compte existe, notification
//     (et push) aux DG de la clinique, au plus une par 10 minutes et par compte.
//  2. Le DG génère pour ce membre un code à usage unique valable 30 minutes (POST /accounts/:id/reset-code).
//  3. Codes de secours personnels (générés à la demande, remplacés à chaque génération, à usage unique).
//  4. POST /auth/reset-with-code : nouveau mot de passe (10 caractères minimum), sessions révoquées,
//     blocage de 15 minutes après 5 codes faux (en plus du throttler par IP).
// Les codes ne sont JAMAIS stockés en clair : HMAC-SHA256 avec un secret du serveur.
import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException, UnauthorizedException } from "@nestjs/common";
import { hash } from "@node-rs/argon2";
import { createHmac, randomInt, randomUUID } from "node:crypto";
import { canWith, isoLocal, SCHEMA_VERSION, type AppNotification, type DemoDB, type User } from "@cliva/core";
import { PrismaService } from "../prisma/prisma.service";
import { PushService } from "../push/push.service";
import { ClinicStateCache } from "../state/clinic-state-cache.service";
import { persistNewState } from "../state/clinic-tables";
import { SchemaMigrationService } from "../state/schema-migration.service";
import { LoginLogService, type ClientMeta } from "../security/login-log.service";
import type { AuthUser } from "./current-user.decorator";
import { SessionService } from "./session.service";

export const FORGOT_MESSAGE = "Si cette adresse correspond à un compte actif, le DG de la clinique vient d'être prévenu : il vous donnera un code valable 30 minutes.";
const BAD_CODE = "Code invalide ou expiré.";
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sans 0/O/1/I
const CODE_LEN = 10;
const DG_CODE_TTL_MS = 30 * 60 * 1000;
const MAX_RESET_FAILURES = 5;
const LOCK_MS = 15 * 60 * 1000;
const FORGOT_COOLDOWN_MS = 10 * 60 * 1000;
const BACKUP_COUNT = 8;

const normalize = (code: string) => code.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
const genCode = () => Array.from({ length: CODE_LEN }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
/** Affichage : « ABCDE-FGHJK ». */
const pretty = (c: string) => `${c.slice(0, 5)}-${c.slice(5)}`;

@Injectable()
export class RecoveryService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ClinicStateCache) private readonly cache: ClinicStateCache,
    @Inject(SchemaMigrationService) private readonly migration: SchemaMigrationService,
    @Inject(PushService) private readonly push: PushService,
    @Inject(LoginLogService) private readonly logs: LoginLogService,
    @Inject(SessionService) private readonly sessions: SessionService,
  ) {}

  /** Code de secours utilisé à la place d'un code TOTP à la connexion : usage unique. */
  async consumeBackupCode(accountId: string, code: string): Promise<boolean> {
    const h = this.hashCode(code);
    const row = await this.prisma.passwordResetCode.findFirst({ where: { accountId, kind: "secours", usedAt: null, codeHash: h } });
    if (!row) return false;
    await this.prisma.passwordResetCode.update({ where: { id: row.id }, data: { usedAt: new Date() } });
    return true;
  }

  private hashCode(code: string): string {
    return createHmac("sha256", process.env.JWT_REFRESH_SECRET ?? "").update(normalize(code)).digest("hex");
  }

  /** POST /auth/forgot : toujours la même réponse. */
  async forgot(email: string, meta: ClientMeta = {}): Promise<{ message: string }> {
    try {
      const account = await this.prisma.account.findUnique({ where: { email } });
      await this.logs.record({ ...meta, kind: "forgot", result: "reussi", email, clinicId: account?.clinicId, accountId: account?.id, userId: account?.userId, detail: account ? undefined : "adresse inconnue" });
      if (account?.active && (!account.lastForgotAt || Date.now() - account.lastForgotAt.getTime() > FORGOT_COOLDOWN_MS)) {
        await this.prisma.account.update({ where: { id: account.id }, data: { lastForgotAt: new Date() } });
        await this.notifyDg(account.clinicId, account.userId);
      }
    } catch {
      /* jamais d'erreur visible : la réponse ne dépend pas de l'existence du compte */
    }
    return { message: FORGOT_MESSAGE };
  }

  /** Notification aux DG (liste et push) : écrite dans l'état, même verrou/version qu'une opération. */
  private async notifyDg(clinicId: string, userId: string): Promise<void> {
    await this.migration.ensureCurrent(clinicId);
    const written: { value?: { before: DemoDB; after: DemoDB } } = {};
    await this.prisma.$transaction(async (tx) => {
      const { version, data, tablesMigrated } = await this.cache.forUpdate(tx, clinicId);
      const who = data.users.find((u: User) => u.id === userId);
      const next = structuredClone(data);
      const n: AppNotification = {
        id: `ntf-forgot-${randomUUID().slice(0, 8)}`,
        date: `${isoLocal(new Date())}:00`,
        read: false,
        title: "Mot de passe oublié",
        body: `${who?.name ?? "Un membre de l'équipe"} a oublié son mot de passe. Générez-lui un code à usage unique (30 minutes) dans Administration → Utilisateurs.`,
        level: "alerte",
        link: "/administration/utilisateurs",
        toRoles: ["dg"],
        push: true,
      };
      next.notifications = [n, ...next.notifications].slice(0, 100);
      await persistNewState(tx, clinicId, data as unknown as Record<string, unknown>, next as unknown as Record<string, unknown>, tablesMigrated, version + 1, next.schemaVersion ?? SCHEMA_VERSION);
      this.cache.set(clinicId, version + 1, next);
      written.value = { before: data, after: next };
    }, { timeout: 15_000 });
    if (written.value) void this.push.dispatch(clinicId, written.value.before, written.value.after);
  }

  /** DG : code à usage unique de 30 minutes pour un membre (l'ancien code non utilisé est annulé). */
  async createResetCode(auth: AuthUser, userId: string): Promise<{ code: string; expiresAt: string }> {
    await this.migration.ensureCurrent(auth.clinicId);
    const { data } = await this.cache.forRead(this.prisma, auth.clinicId);
    const caller = data.users.find((u: User) => u.id === auth.userId);
    if (!caller || !canWith(data.settings?.permissions, caller.roleId, "admin", "admin", data.settings?.subRoles)) {
      throw new ForbiddenException("Action non autorisée pour votre rôle");
    }
    const account = await this.prisma.account.findUnique({ where: { clinicId_userId: { clinicId: auth.clinicId, userId } }, select: { id: true } });
    if (!account) throw new NotFoundException("Aucun compte de connexion associé à cet utilisateur.");
    const code = genCode();
    const expiresAt = new Date(Date.now() + DG_CODE_TTL_MS);
    await this.prisma.$transaction([
      this.prisma.passwordResetCode.deleteMany({ where: { accountId: account.id, kind: "dg", usedAt: null } }),
      this.prisma.passwordResetCode.create({ data: { accountId: account.id, kind: "dg", codeHash: this.hashCode(code), expiresAt, createdById: auth.userId } }),
      this.prisma.operation.create({
        data: { clinicId: auth.clinicId, opKey: randomUUID(), name: "auth.code-reinitialisation", input: { userId } as object, userId: auth.userId, clientNow: new Date(), status: "ok" },
      }),
    ]);
    return { code: pretty(code), expiresAt: expiresAt.toISOString() };
  }

  /** Codes de secours personnels : les anciens non utilisés sont remplacés ; affichés UNE fois. */
  async createBackupCodes(auth: AuthUser): Promise<{ codes: string[] }> {
    const codes = Array.from({ length: BACKUP_COUNT }, genCode);
    await this.prisma.$transaction([
      this.prisma.passwordResetCode.deleteMany({ where: { accountId: auth.accountId, kind: "secours" } }),
      this.prisma.passwordResetCode.createMany({ data: codes.map((c) => ({ accountId: auth.accountId, kind: "secours", codeHash: this.hashCode(c), createdById: auth.userId })) }),
    ]);
    return { codes: codes.map(pretty) };
  }

  async backupCodesLeft(auth: AuthUser): Promise<{ remaining: number }> {
    return { remaining: await this.prisma.passwordResetCode.count({ where: { accountId: auth.accountId, kind: "secours", usedAt: null } }) };
  }

  /** POST /auth/reset-with-code. Messages d'erreur identiques quelle que soit la cause. */
  async resetWithCode(email: string, code: string, newPassword: string, meta: ClientMeta = {}): Promise<{ message: string; codesSecoursRestants: number | null }> {
    if (newPassword.length < 10) throw new BadRequestException("Le mot de passe doit avoir 10 caractères au moins.");
    const account = await this.prisma.account.findUnique({ where: { email } });
    const ev = (result: "reussi" | "echec" | "bloque", detail?: string) =>
      this.logs.record({ ...meta, kind: "reset_code", result, email, clinicId: account?.clinicId, accountId: account?.id, userId: account?.userId, detail });
    if (!account || !account.active) {
      await ev("echec", "compte inconnu ou inactif");
      throw new UnauthorizedException(BAD_CODE);
    }
    if (account.resetLockedUntil && account.resetLockedUntil.getTime() > Date.now()) {
      await ev("bloque");
      throw new UnauthorizedException(BAD_CODE);
    }

    const h = this.hashCode(code);
    const candidates = await this.prisma.passwordResetCode.findMany({
      where: { accountId: account.id, usedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
    });
    const match = candidates.find((c) => c.codeHash === h);
    if (!match) {
      const failures = account.resetFailures + 1;
      await this.prisma.account.update({
        where: { id: account.id },
        data: failures >= MAX_RESET_FAILURES ? { resetFailures: 0, resetLockedUntil: new Date(Date.now() + LOCK_MS) } : { resetFailures: failures },
      });
      await ev("echec", "code invalide ou expiré");
      throw new UnauthorizedException(BAD_CODE);
    }
    const passwordHash = await hash(newPassword);
    await this.prisma.$transaction([
      this.prisma.account.update({
        where: { id: account.id },
        data: { passwordHash, mustChangePassword: false, failedLogins: 0, lockedUntil: null, resetFailures: 0, resetLockedUntil: null },
      }),
      this.prisma.passwordResetCode.update({ where: { id: match.id }, data: { usedAt: new Date() } }),
      // Un code du DG encore valable ne survit pas à un changement de mot de passe.
      this.prisma.passwordResetCode.deleteMany({ where: { accountId: account.id, kind: "dg", usedAt: null } }),
      // Sécurité : toutes les sessions ouvertes sont révoquées.
      this.prisma.refreshToken.updateMany({ where: { accountId: account.id, revokedAt: null }, data: { revokedAt: new Date() } }),
      this.prisma.authSession.updateMany({ where: { accountId: account.id, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
    this.sessions.markRevoked(account.id);
    await ev("reussi", match.kind === "dg" ? "code du DG" : "code de secours");
    const left = await this.prisma.passwordResetCode.count({ where: { accountId: account.id, kind: "secours", usedAt: null } });
    const hadBackups = (await this.prisma.passwordResetCode.count({ where: { accountId: account.id, kind: "secours" } })) > 0;
    return { message: "Mot de passe changé. Vous pouvez vous connecter.", codesSecoursRestants: hadBackups ? left : null };
  }
}
