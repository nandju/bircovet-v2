// Notifications push (Web Push / VAPID) et réglages de notification.
// PushService est exporté : OpsModule et AlertsModule l'appellent après
// chaque écriture d'état pour envoyer les notifications nouvelles.
import { forwardRef, Module } from "@nestjs/common";
import { StateModule } from "../state/state.module";
import { NotificationPrefsController, PushController } from "./push.controller";
import { PushService } from "./push.service";
import { PUSH_TRANSPORT, webPushTransport } from "./push.transport";

@Module({
  imports: [forwardRef(() => StateModule)],
  controllers: [PushController, NotificationPrefsController],
  providers: [PushService, { provide: PUSH_TRANSPORT, useValue: webPushTransport }],
  exports: [PushService],
})
export class PushModule {}
