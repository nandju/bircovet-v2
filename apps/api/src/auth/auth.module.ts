// Module d'authentification : contrôleur + service + guard JWT global
// (APP_GUARD = s'applique à TOUTES les routes de l'API, y compris health).
import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { JwtModule } from "@nestjs/jwt";
import { ThrottlerModule } from "@nestjs/throttler";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { RecoveryService } from "./recovery.service";
import { TwoFactorService } from "./twofactor.service";
import { SecurityModule } from "../security/security.module";
import { PushModule } from "../push/push.module";
import { StateModule } from "../state/state.module";
import { JwtAuthGuard } from "./jwt-auth.guard";
import { SessionService } from "./session.service";

@Module({
  imports: [
    // Signatures/lectures JWT (le secret est lu à l'usage dans le service/guard).
    JwtModule.register({ global: true }),
    // Stockage mémoire des compteurs anti-force brute (par IP).
    ThrottlerModule.forRoot({ throttlers: [{ ttl: 60_000, limit: 100 }] }),
    StateModule,
    PushModule,
    SecurityModule,
  ],
  exports: [RecoveryService, TwoFactorService, SessionService],
  controllers: [AuthController],
  providers: [
    AuthService,
    RecoveryService,
    TwoFactorService,
    SessionService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AuthModule {}
