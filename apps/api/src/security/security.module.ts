// Sécurité : journal des connexions (12 mois) et alertes aux DG. Exporté pour l'authentification.
import { Module } from "@nestjs/common";
import { PushModule } from "../push/push.module";
import { StateModule } from "../state/state.module";
import { DgNotifyService } from "./dg-notify.service";
import { LoginLogService } from "./login-log.service";
import { SecurityController } from "./security.controller";

@Module({
  imports: [StateModule, PushModule],
  controllers: [SecurityController],
  providers: [LoginLogService, DgNotifyService],
  exports: [LoginLogService, DgNotifyService],
})
export class SecurityModule {}
