// Routes de gestion des accès — réservées au DG (vérifié par canWith dans
// le service, sur le module « admin » de la matrice de permissions).
// Préfixe global /api → /api/accounts/*.
import { Body, Controller, HttpCode, Inject, Param, Post, ValidationPipe } from "@nestjs/common";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { AccountsService, type CreateAccountResponse } from "./accounts.service";
import { RecoveryService } from "../auth/recovery.service";
import { CreateAccountDto, ResetPasswordDto } from "./accounts.dto";

// Pipe explicite (tsx n'émet pas les métadonnées de types).
const dtoPipe = (expectedType: new () => object) =>
  new ValidationPipe({ expectedType, whitelist: true, forbidNonWhitelisted: true, transform: true });

@Controller("accounts")
export class AccountsController {
  constructor(
    @Inject(AccountsService) private readonly accounts: AccountsService,
    @Inject(RecoveryService) private readonly recovery: RecoveryService,
  ) {}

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
