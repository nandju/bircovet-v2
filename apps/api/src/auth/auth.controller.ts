// Routes d'authentification. Préfixe global /api (main.ts) → /api/auth/*.
// login et refresh sont @Public() (pas de jeton d'accès exigé) ;
// me et change-password sont protégés par le guard JWT global.
import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res, UnauthorizedException, UseGuards, ValidationPipe } from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import type { Request, Response } from "express";
import { AuthService, REFRESH_COOKIE } from "./auth.service";
import { ChangePasswordDto, ForgotDto, LoginDto, ResetWithCodeDto, TwoFactorCodeDto, TwoFactorDisableDto } from "./auth.dto";
import { metaOf } from "../security/login-log.service";
import { TwoFactorService } from "./twofactor.service";
import { RecoveryService } from "./recovery.service";
import { CurrentUser, type AuthUser } from "./current-user.decorator";
import { Public } from "./public.decorator";

// Pipe explicite : sans métadonnées de types, le ValidationPipe global
// ne connaît pas le DTO attendu — on le précise ici (mêmes options).
const dtoPipe = (expectedType: new () => object) =>
  new ValidationPipe({ expectedType, whitelist: true, forbidNonWhitelisted: true, transform: true });

@Controller("auth")
export class AuthController {
  // @Inject() explicite : tsx/esbuild n'émettent pas les métadonnées de types.
  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(RecoveryService) private readonly recovery: RecoveryService,
    @Inject(TwoFactorService) private readonly twoFactor: TwoFactorService,
  ) {}

  /**
   * Pose le jeton de renouvellement dans un cookie httpOnly (invisible en JS). Cookie de SESSION : ni Max-Age ni
   * Expires — le navigateur le supprime à sa fermeture (la durée maximale de 12 h est contrôlée côté serveur).
   */
  private setRefreshCookie(res: Response, token: string): void {
    res.cookie(REFRESH_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production", // HTTPS obligatoire en prod
      path: "/api/auth", // le cookie n'est envoyé qu'aux routes auth
    });
  }

  @Public()
  // Anti force brute par IP : 20 tentatives / minute maximum sur ce endpoint.
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @HttpCode(200)
  @Post("login")
  async login(@Body(dtoPipe(LoginDto)) dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const r = await this.auth.login(dto.email, dto.password, dto.code, metaOf(req));
    // Mot de passe correct mais code attendu : aucun jeton n'est émis.
    if ("twoFactorRequired" in r) return { twoFactorRequired: true };
    this.setRefreshCookie(res, r.refreshToken);
    return { accessToken: r.accessToken, mustChangePassword: r.mustChangePassword, ...(r.mustEnableTwoFactor ? { mustEnableTwoFactor: true } : {}) };
  }

  @Public() // le jeton d'accès peut être expiré : on prouve son identité par le cookie
  @HttpCode(200)
  @Post("refresh")
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = (req.cookies as Record<string, string | undefined>)[REFRESH_COOKIE];
    if (!token) throw new UnauthorizedException("Session expirée, reconnectez-vous");
    const { accessToken, refreshToken, mustChangePassword } = await this.auth.refresh(token, req.headers["x-cliva-idle"] !== "1");
    this.setRefreshCookie(res, refreshToken);
    return { accessToken, mustChangePassword };
  }

  /**
   * Déconnexion : publique, car elle sert aussi à l'ouverture de l'application (jeton d'accès perdu à la
   * fermeture) — la session est désignée par le cookie de renouvellement, ou à défaut par le jeton d'accès.
   */
  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @HttpCode(200)
  @Post("logout")
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = (req.cookies as Record<string, string | undefined>)[REFRESH_COOKIE];
    const header = req.headers.authorization;
    await this.auth.logout(token, metaOf(req), header?.startsWith("Bearer ") ? header.slice(7) : undefined);
    res.clearCookie(REFRESH_COOKIE, { path: "/api/auth" });
    return { ok: true };
  }

  /** Mot de passe oublié : réponse identique que l'adresse existe ou non (5 demandes / minute / IP). */
  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(200)
  @Post("forgot")
  forgot(@Body(dtoPipe(ForgotDto)) dto: ForgotDto, @Req() req: Request) {
    return this.recovery.forgot(dto.email, metaOf(req));
  }

  /** Nouveau mot de passe avec un code du DG ou un code de secours (10 essais / minute / IP, blocage après 5 codes faux). */
  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post("reset-with-code")
  resetWithCode(@Body(dtoPipe(ResetWithCodeDto)) dto: ResetWithCodeDto, @Req() req: Request) {
    return this.recovery.resetWithCode(dto.email, dto.code, dto.nouveauMotDePasse, metaOf(req));
  }

  /* ---- Double authentification (facultative) : depuis « Mon profil » ---- */

  @Get("2fa")
  twoFactorStatus(@CurrentUser() user: AuthUser) {
    return this.twoFactor.status(user);
  }

  /** QR code + secret pour l'application d'authentification (le secret n'est actif qu'après confirmation). */
  @HttpCode(200)
  @Post("2fa/setup")
  twoFactorSetup(@CurrentUser() user: AuthUser) {
    return this.twoFactor.setup(user);
  }

  /** Confirmation par un premier code à 6 chiffres. */
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post("2fa/enable")
  twoFactorEnable(@CurrentUser() user: AuthUser, @Body(dtoPipe(TwoFactorCodeDto)) dto: TwoFactorCodeDto, @Req() req: Request) {
    return this.twoFactor.enable(user, dto.code, metaOf(req));
  }

  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post("2fa/disable")
  twoFactorDisable(@CurrentUser() user: AuthUser, @Body(dtoPipe(TwoFactorDisableDto)) dto: TwoFactorDisableDto, @Req() req: Request) {
    return this.twoFactor.disable(user, dto.password, dto.code, metaOf(req));
  }

  /** Codes de secours personnels : génération (affichés une seule fois) et nombre restant. */
  @HttpCode(200)
  @Post("backup-codes")
  createBackupCodes(@CurrentUser() user: AuthUser) {
    return this.recovery.createBackupCodes(user);
  }

  @Get("backup-codes")
  backupCodes(@CurrentUser() user: AuthUser) {
    return this.recovery.backupCodesLeft(user);
  }

  @Get("me")
  async me(@CurrentUser() user: AuthUser) {
    return this.auth.getProfile(user.accountId);
  }

  @HttpCode(200)
  @Post("change-password")
  async changePassword(@CurrentUser() user: AuthUser, @Body(dtoPipe(ChangePasswordDto)) dto: ChangePasswordDto) {
    await this.auth.changePassword(user, dto.oldPassword, dto.newPassword);
    return { ok: true };
  }
}
