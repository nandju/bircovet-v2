// Routes de gestion des accès — réservées au DG (vérifié par canWith dans
// le service, sur le module « admin » de la matrice de permissions).
// Préfixe global /api → /api/accounts/*.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Req, ValidationPipe } from "@nestjs/common";
import type { Request } from "express";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { AccountsService, type CreateAccountResponse } from "./accounts.service";
import { RecoveryService } from "../auth/recovery.service";
import { TwoFactorService } from "../auth/twofactor.service";
import { metaOf } from "../security/login-log.service";
import { CreateAccountDto, ResetPasswordDto } from "./accounts.dto";

// Pipe explicite (tsx n'émet pas les métadonnées de types).
const dtoPipe = (expectedType: new () => object) =>
  new ValidationPipe({ expectedType, whitelist: true, forbidNonWhitelisted: true, transform: true });

@Controller("accounts")
export class AccountsController {
  constructor(
    @Inject(AccountsService) private readonly accounts: AccountsService,
    @Inject(RecoveryService) private readonly recovery: RecoveryService,
    @Inject(TwoFactorService) private readonly twoFactor: TwoFactorService,
  ) {}

  /** Membres avec double authentification active (DG). */
  @Get("two-factor")
  twoFactorMembers(@CurrentUser() auth: AuthUser) {
    return this.twoFactor.members(auth);
  }

  /** Le DG réinitialise la double authentification d'un membre (appareil perdu) ; tracé dans le journal. */
  @HttpCode(200)
  @Post(":userId/reset-2fa")
  resetTwoFactor(@CurrentUser() auth: AuthUser, @Param("userId") userId: string, @Req() req: Request) {
    return this.twoFactor.resetFor(auth, userId, metaOf(req));
  }

  /** Code à usage unique (30 minutes) donné de vive voix à un membre qui a oublié son mot de passe. */
  @HttpCode(200)
  @Post(":userId/reset-code")
  resetCode(@CurrentUser() auth: AuthUser, @Param("userId") userId: string) {
    return this.recovery.createResetCode(auth, userId);
  }

  /** Crée un utilisateur + son accès (mot de passe temporaire à changer). */
  @HttpCode(200)
  @Post()
  create(
    @CurrentUser() auth: AuthUser,
    @Body(dtoPipe(CreateAccountDto)) dto: CreateAccountDto,
  ): Promise<CreateAccountResponse> {
    return this.accounts.create(auth, dto);
  }

  /** Réinitialise le mot de passe d'un accès et révoque ses sessions. */
  @HttpCode(200)
  @Post(":userId/reset-password")
  resetPassword(
    @CurrentUser() auth: AuthUser,
    @Param("userId") userId: string,
    @Body(dtoPipe(ResetPasswordDto)) dto: ResetPasswordDto,
  ): Promise<{ ok: true }> {
    return this.accounts.resetPassword(auth, userId, dto);
  }
}
