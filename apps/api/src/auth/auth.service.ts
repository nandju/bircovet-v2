// Logique métier de l'authentification.
// Principes : mots de passe et jetons de renouvellement stockés HACHÉS
// (Argon2 pour les mots de passe, SHA-256 pour les jetons aléatoires),
// messages d'erreur identiques quelle que soit la cause de l'échec.
import { Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { hash, verify } from "@node-rs/argon2";
import { createHash, randomBytes } from "node:crypto";
import { env } from "../config/env";
import { PrismaService } from "../prisma/prisma.service";
import type { AuthUser } from "./current-user.decorator";
import { DgNotifyService } from "../security/dg-notify.service";
import { LoginLogService, type ClientMeta } from "../security/login-log.service";
import { TwoFactorService } from "./twofactor.service";
import { SESSION_MAX_MS, SessionService } from "./session.service";

// Message unique : ne révèle jamais si l'email existe, si le mot de passe
// est faux, si le compte est inactif ou bloqué.
const INVALID_CREDENTIALS = "Email ou mot de passe incorrect";

const MAX_FAILED_LOGINS = 5; // tentatives avant blocage
const LOCK_DURATION_MS = 15 * 60 * 1000; // 15 minutes de blocage
const ACCESS_TOKEN_TTL = "15m"; // durée de vie du jeton d'accès
// Jeton de renouvellement : jamais plus que la durée maximale d'une session (12 h). Le cookie est un cookie de
// session (sans durée) : il disparaît à la fermeture du navigateur.
const REFRESH_TOKEN_TTL_MS = SESSION_MAX_MS;

export const REFRESH_COOKIE = "cliva_refresh";

export interface LoginResult {
  accessToken: string;
  refreshToken: string;
  mustChangePassword: boolean;
  /** Règle du DG : la double authentification doit être activée (jamais bloquant, y compris hors ligne). */
  mustEnableTwoFactor?: boolean;
}

/** Mot de passe correct, double authentification active : le code à 6 chiffres est demandé. */
export interface TwoFactorChallenge {
  twoFactorRequired: true;
}

@Injectable()
export class AuthService {
  // @Inject() explicite : tsx/esbuild n'émettent pas les métadonnées
  // de types nécessaires à l'injection automatique par Nest.
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(JwtService) private readonly jwt: JwtService,
    @Inject(LoginLogService) private readonly logs: LoginLogService,
    @Inject(DgNotifyService) private readonly dgNotify: DgNotifyService,
    @Inject(TwoFactorService) private readonly twoFactor: TwoFactorService,
    @Inject(SessionService) private readonly sessions: SessionService,
  ) {}

  /** 5e échec de suite sur un compte : alerte (notification + push) au DG. */
  private async alertLock(account: { clinicId: string; email: string; userId: string }, why: string): Promise<void> {
    await this.dgNotify.notifyDgs(account.clinicId, {
      title: "Compte bloqué : 5 échecs de connexion",
      body: `5 tentatives échouées sur le compte ${account.email} (${why}). Il est bloqué 15 minutes. Consultez Administration → Journal des connexions.`,
      link: "/administration/journal-connexions",
      level: "critique",
    });
  }

  /** Connexion : vérifie email/mot de passe avec anti-blocage et anti-force brute. */
  async login(email: string, password: string, code?: string, meta: ClientMeta = {}): Promise<LoginResult | TwoFactorChallenge> {
    // findUnique par email — mais on ne révèle jamais « email inconnu ».
    const account = await this.prisma.account.findUnique({ where: { email } });
    const ev = (result: "reussi" | "echec" | "bloque", detail?: string) =>
      this.logs.record({ ...meta, kind: "login", result, email, clinicId: account?.clinicId, accountId: account?.id, userId: account?.userId, detail });

    // Compte inexistant : même réponse qu'un mauvais mot de passe.
    if (!account) {
      await ev("echec", "adresse inconnue");
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }

    // Compte bloqué temporairement (trop d'échecs) : refus identique.
    if (account.lockedUntil && account.lockedUntil.getTime() > Date.now()) {
      await ev("bloque", "compte bloqué");
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }

    // Compte désactivé par un administrateur : refus identique.
    if (!account.active) {
      await ev("echec", "compte désactivé");
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }

    // Échec (mot de passe OU code) : même compteur, blocage de 15 minutes au 5e échec, alerte au DG.
    const fail = async (detail: string): Promise<never> => {
      const failedLogins = account.failedLogins + 1;
      const locks = failedLogins >= MAX_FAILED_LOGINS;
      await this.prisma.account.update({
        where: { id: account.id },
        data: { failedLogins, lockedUntil: locks ? new Date(Date.now() + LOCK_DURATION_MS) : null },
      });
      await ev("echec", detail);
      if (locks) await this.alertLock(account, detail);
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    };

    const passwordOk = await verify(account.passwordHash, password);
    if (!passwordOk) return fail("mot de passe incorrect");

    // Double authentification (si activée) : après le mot de passe, code à 6 chiffres ou code de secours.
    let via: string | undefined;
    if (account.totpEnabledAt) {
      if (!code) return { twoFactorRequired: true };
      const r = await this.twoFactor.checkCode(account, code);
      if (!r.ok) return fail("code de double authentification incorrect");
      via = r.via === "secours" ? "code de secours" : "double authentification";
    }

    // Succès : remise à zéro du compteur d'échecs et du blocage.
    await this.prisma.account.update({
      where: { id: account.id },
      data: { failedLogins: 0, lockedUntil: null },
    });
    await ev("reussi", via);

    const tokens = await this.issueTokens(account.id, account.clinicId, account.userId, account.roleId, account.mustChangePassword);
    const policy = await this.twoFactor.policyFor(account.clinicId, account.roleId, !!account.totpEnabledAt);
    return policy.mustEnable ? { ...tokens, mustEnableTwoFactor: true } : tokens;
  }

  /** Génère le couple jeton d'accès (JWT 15 min) + jeton de renouvellement (12 h au plus), rattachés à une session. */
  private async issueTokens(
    accountId: string,
    clinicId: string,
    userId: string,
    roleId: string,
    mustChangePassword: boolean,
    session?: { id: string; startedAt: Date },
  ): Promise<LoginResult> {
    const sid = session?.id ?? (await this.sessions.open(accountId));
    const accessToken = await this.jwt.signAsync(
      { sub: accountId, clinicId, userId, roleId, sid },
      { secret: env("JWT_SECRET"), expiresIn: ACCESS_TOKEN_TTL },
    );

    // Jeton de renouvellement : valeur aléatoire opaque, seul son haché
    // SHA-256 est stocké en base (vol de la base ≠ jetons réutilisables).
    const refreshToken = randomBytes(48).toString("base64url");
    await this.prisma.refreshToken.create({
      data: {
        accountId,
        sessionId: sid,
        tokenHash: this.hashToken(refreshToken),
        expiresAt: new Date(Math.min(Date.now() + REFRESH_TOKEN_TTL_MS, (session?.startedAt.getTime() ?? Date.now()) + SESSION_MAX_MS)),
      },
    });

    return { accessToken, refreshToken, mustChangePassword };
  }

  /** Renouvellement : vérifie le jeton, le RÉVOQUE et en émet un nouveau (rotation). */
  async refresh(refreshToken: string, touch = true): Promise<LoginResult> {
    const stored = await this.prisma.refreshToken.findFirst({
      where: { tokenHash: this.hashToken(refreshToken) },
      include: { account: true, session: true },
    });

    const valid =
      stored && !stored.revokedAt && stored.expiresAt.getTime() > Date.now() && stored.account.active && !!stored.session && !stored.session.revokedAt;
    if (!valid) throw new UnauthorizedException("Session expirée, reconnectez-vous");
    // Durée maximale (12 h) et inactivité : contrôlées aussi au renouvellement.
    await this.sessions.verify(stored.session!.id, { accountId: stored.account.id, clinicId: stored.account.clinicId }, touch);

    // Rotation : l'ancien jeton devient immédiatement inutilisable.
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    const { account } = stored;
    return this.issueTokens(account.id, account.clinicId, account.userId, account.roleId, account.mustChangePassword, { id: stored.session!.id, startedAt: stored.session!.startedAt });
  }

  /** Déconnexion : révoque le jeton de renouvellement s'il existe. */
  async logout(refreshToken: string | undefined, meta: ClientMeta = {}, bearer?: string): Promise<void> {
    // Session visée : celle du cookie, sinon celle du jeton d'accès (même expiré).
    let sid: string | undefined;
    if (bearer) {
      try {
        // Signature vérifiée, expiration ignorée : un jeton périmé peut fermer sa propre session.
        sid = (await this.jwt.verifyAsync<{ sid?: string }>(bearer, { secret: env("JWT_SECRET"), ignoreExpiration: true })).sid;
      } catch {
        /* jeton illisible : ignoré */
      }
    }
    if (!refreshToken) {
      if (sid) await this.sessions.revoke(sid);
      return;
    }
    const stored = await this.prisma.refreshToken.findFirst({ where: { tokenHash: this.hashToken(refreshToken) }, include: { account: true } });
    if (stored?.sessionId) await this.sessions.revoke(stored.sessionId);
    else if (sid) await this.sessions.revoke(sid);
    if (stored) await this.logs.record({ ...meta, kind: "logout", result: "reussi", email: stored.account.email, clinicId: stored.account.clinicId, accountId: stored.account.id, userId: stored.account.userId });
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: this.hashToken(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /** Renvoie le compte SANS les champs sensibles (hash, secret TOTP). */
  async getProfile(accountId: string) {
    const account = await this.prisma.account.findUniqueOrThrow({ where: { id: accountId } });
    const { passwordHash: _ph, totpSecret: _ts, totpPendingEnc: _tp, ...safe } = account;
    return { ...safe, totpEnabled: !!account.totpEnabledAt };
  }

  /** Changement de mot de passe : vérifie l'ancien, hache le nouveau,
   *  lève mustChangePassword et révoque toutes les sessions existantes. */
  async changePassword(user: AuthUser, oldPassword: string, newPassword: string): Promise<void> {
    const account = await this.prisma.account.findUniqueOrThrow({ where: { id: user.accountId } });
    if (!(await verify(account.passwordHash, oldPassword))) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }
    const passwordHash = await hash(newPassword);
    await this.prisma.$transaction([
      this.prisma.account.update({
        where: { id: account.id },
        data: { passwordHash, mustChangePassword: false },
      }),
      // Sécurité : toutes les AUTRES sessions sont invalidées (celle qui change le mot de passe continue).
      this.prisma.refreshToken.updateMany({
        where: { accountId: account.id, revokedAt: null, ...(user.sessionId ? { OR: [{ sessionId: null }, { sessionId: { not: user.sessionId } }] } : {}) },
        data: { revokedAt: new Date() },
      }),
      this.prisma.authSession.updateMany({ where: { accountId: account.id, revokedAt: null, ...(user.sessionId ? { id: { not: user.sessionId } } : {}) }, data: { revokedAt: new Date() } }),
    ]);
    this.sessions.markRevoked(account.id, user.sessionId);
  }

  private hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }
}
