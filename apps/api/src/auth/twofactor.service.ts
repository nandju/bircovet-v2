// Double authentification TOTP — FACULTATIVE (sauf règle du DG, voir settings.twoFactorPolicy).
// Secret chiffré en base (AES-256-GCM, TOKEN_ENC_KEY) ; activation confirmée par un premier code ;
// codes de secours existants (/auth/backup-codes) acceptés à la place du code ; rejeu d'un code refusé.
import { ForbiddenException, Inject, Injectable, NotFoundException, ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import { verify } from "@node-rs/argon2";
import QRCode from "qrcode";
import { canWith, coreRole, type User } from "@cliva/core";
import { decryptToken, encryptToken, tokenEncConfigured } from "../gcal/gcal.crypto";
import { PrismaService } from "../prisma/prisma.service";
import { LoginLogService, type ClientMeta } from "../security/login-log.service";
import { ClinicStateCache } from "../state/clinic-state-cache.service";
import { SchemaMigrationService } from "../state/schema-migration.service";
import type { AuthUser } from "./current-user.decorator";
import { RecoveryService } from "./recovery.service";
import { newTotpSecret, otpauthUrl, verifyTotp } from "./totp";
import { SessionService } from "./session.service";

const BAD = "Code invalide.";

export interface TwoFactorPolicyState {
  /** true = la règle du DG s'applique à cette personne et la date est atteinte. */
  mustEnable: boolean;
  /** Date (AAAA-MM-JJ) à partir de laquelle la règle s'applique, si elle concerne cette personne. */
  from?: string;
}

@Injectable()
export class TwoFactorService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(RecoveryService) private readonly recovery: RecoveryService,
    @Inject(LoginLogService) private readonly logs: LoginLogService,
    @Inject(ClinicStateCache) private readonly cache: ClinicStateCache,
    @Inject(SchemaMigrationService) private readonly migration: SchemaMigrationService,
    @Inject(SessionService) private readonly sessions: SessionService,
  ) {}

  /** Règle du DG « double authentification obligatoire pour [rôles] à partir du [date] » appliquée à un compte. */
  async policyFor(clinicId: string, roleId: string, enabled: boolean): Promise<TwoFactorPolicyState> {
    try {
      await this.migration.ensureCurrent(clinicId);
      const { data } = await this.cache.forRead(this.prisma, clinicId);
      const pol = data.settings?.twoFactorPolicy;
      if (!pol?.from || !pol.roles?.length) return { mustEnable: false };
      const core = coreRole(roleId as never) ?? (data.settings?.subRoles ?? []).find((s) => s.id === roleId)?.parent;
      if (!core || !pol.roles.includes(core)) return { mustEnable: false };
      const today = new Date().toISOString().slice(0, 10);
      return { mustEnable: !enabled && today >= pol.from, from: pol.from };
    } catch {
      return { mustEnable: false };
    }
  }

  async status(auth: AuthUser) {
    const a = await this.prisma.account.findUniqueOrThrow({ where: { id: auth.accountId }, select: { totpEnabledAt: true, roleId: true } });
    const enabled = !!a.totpEnabledAt;
    const policy = await this.policyFor(auth.clinicId, a.roleId, enabled);
    const backup = await this.recovery.backupCodesLeft(auth);
    return { configured: tokenEncConfigured(), enabled, enabledAt: a.totpEnabledAt?.toISOString() ?? null, backupCodes: backup.remaining, policy };
  }

  /** Étape 1 : secret en attente + QR code (le secret n'est actif qu'après confirmation par un premier code). */
  async setup(auth: AuthUser): Promise<{ secret: string; otpauthUrl: string; qr: string }> {
    if (!tokenEncConfigured()) throw new ServiceUnavailableException("Double authentification non configurée sur le serveur (clé de chiffrement absente).");
    const a = await this.prisma.account.findUniqueOrThrow({ where: { id: auth.accountId }, select: { email: true, totpEnabledAt: true } });
    if (a.totpEnabledAt) throw new ForbiddenException("La double authentification est déjà activée.");
    const secret = newTotpSecret();
    await this.prisma.account.update({ where: { id: auth.accountId }, data: { totpPendingEnc: encryptToken(secret) } });
    const url = otpauthUrl(secret, a.email);
    return { secret, otpauthUrl: url, qr: await QRCode.toDataURL(url, { margin: 1, width: 240 }) };
  }

  /** Étape 2 : premier code → activation. */
  async enable(auth: AuthUser, code: string, meta: ClientMeta): Promise<{ ok: true }> {
    const a = await this.prisma.account.findUniqueOrThrow({ where: { id: auth.accountId } });
    if (a.totpEnabledAt) throw new ForbiddenException("La double authentification est déjà activée.");
    if (!a.totpPendingEnc) throw new UnauthorizedException("Commencez par afficher le QR code.");
    const secret = decryptToken(a.totpPendingEnc);
    const step = verifyTotp(secret, code, null);
    if (step === null) {
      await this.logs.record({ ...meta, kind: "2fa_activee", result: "echec", email: a.email, clinicId: a.clinicId, accountId: a.id, userId: a.userId, detail: "code de confirmation invalide" });
      throw new UnauthorizedException(BAD);
    }
    await this.prisma.account.update({
      where: { id: a.id },
      data: { totpSecret: encryptToken(secret), totpPendingEnc: null, totpEnabledAt: new Date(), totpLastStep: step },
    });
    await this.logs.record({ ...meta, kind: "2fa_activee", result: "reussi", email: a.email, clinicId: a.clinicId, accountId: a.id, userId: a.userId });
    return { ok: true };
  }

  /** Désactivation par la personne elle-même : mot de passe + code actuel (ou code de secours). */
  async disable(auth: AuthUser, password: string, code: string, meta: ClientMeta): Promise<{ ok: true }> {
    const a = await this.prisma.account.findUniqueOrThrow({ where: { id: auth.accountId } });
    if (!a.totpEnabledAt) return { ok: true };
    if (!(await verify(a.passwordHash, password))) throw new UnauthorizedException("Mot de passe incorrect.");
    const r = await this.checkCode(a, code);
    if (!r.ok) throw new UnauthorizedException(BAD);
    await this.clear(a.id);
    await this.logs.record({ ...meta, kind: "2fa_desactivee", result: "reussi", email: a.email, clinicId: a.clinicId, accountId: a.id, userId: a.userId });
    return { ok: true };
  }

  /** DG : réinitialise la double authentification d'un membre (appareil perdu). Tracé dans le journal. */
  async resetFor(auth: AuthUser, userId: string, meta: ClientMeta): Promise<{ ok: true }> {
    await this.migration.ensureCurrent(auth.clinicId);
    const { data } = await this.cache.forRead(this.prisma, auth.clinicId);
    const caller = data.users.find((u: User) => u.id === auth.userId);
    if (!caller || caller.roleId !== "dg" || !canWith(data.settings?.permissions, caller.roleId, "admin", "admin", data.settings?.subRoles)) {
      throw new ForbiddenException("Réservé au directeur général.");
    }
    const target = await this.prisma.account.findUnique({ where: { clinicId_userId: { clinicId: auth.clinicId, userId } } });
    if (!target) throw new NotFoundException("Aucun compte de connexion associé à cet utilisateur.");
    await this.clear(target.id);
    // Les sessions ouvertes sont fermées : la personne se reconnecte (et peut réactiver la double authentification).
    await this.prisma.refreshToken.updateMany({ where: { accountId: target.id, revokedAt: null }, data: { revokedAt: new Date() } });
    await this.prisma.authSession.updateMany({ where: { accountId: target.id, revokedAt: null }, data: { revokedAt: new Date() } });
    this.sessions.markRevoked(target.id);
    await this.logs.record({ ...meta, kind: "2fa_reinitialisee", result: "reussi", email: target.email, clinicId: auth.clinicId, accountId: target.id, userId, detail: `par ${caller.name}` });
    return { ok: true };
  }

  /** Membres de la clinique avec double authentification active (page Utilisateurs, DG). */
  async members(auth: AuthUser): Promise<{ userId: string; enabled: boolean }[]> {
    await this.migration.ensureCurrent(auth.clinicId);
    const { data } = await this.cache.forRead(this.prisma, auth.clinicId);
    const caller = data.users.find((u: User) => u.id === auth.userId);
    if (!caller || caller.roleId !== "dg") throw new ForbiddenException("Réservé au directeur général.");
    const rows = await this.prisma.account.findMany({ where: { clinicId: auth.clinicId }, select: { userId: true, totpEnabledAt: true } });
    return rows.map((r) => ({ userId: r.userId, enabled: !!r.totpEnabledAt }));
  }

  /** Code de connexion : TOTP (une période de tolérance) ou code de secours. Met à jour le pas pour refuser le rejeu. */
  async checkCode(a: { id: string; totpSecret: string | null; totpLastStep: number | null }, code: string): Promise<{ ok: boolean; via?: "totp" | "secours" }> {
    if (a.totpSecret) {
      const step = verifyTotp(decryptToken(a.totpSecret), code, a.totpLastStep);
      if (step !== null) {
        await this.prisma.account.update({ where: { id: a.id }, data: { totpLastStep: step } });
        return { ok: true, via: "totp" };
      }
    }
    if (await this.recovery.consumeBackupCode(a.id, code)) return { ok: true, via: "secours" };
    return { ok: false };
  }

  private async clear(accountId: string) {
    await this.prisma.account.update({ where: { id: accountId }, data: { totpSecret: null, totpPendingEnc: null, totpEnabledAt: null, totpLastStep: null } });
  }
}
