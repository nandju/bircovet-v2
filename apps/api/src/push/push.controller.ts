// Routes push et réglages de notification — toutes protégées par le jeton
// (guard JWT global) ; le compte vient UNIQUEMENT du jeton (@CurrentUser).
//   GET  /api/push/public-key       clé VAPID publique (null si non configuré)
//   GET  /api/push/subscriptions    appareils abonnés de la personne
//   POST /api/push/subscribe        abonner cet appareil
//   POST /api/push/unsubscribe      désabonner cet appareil
//   POST /api/push/test             push de test (DG seulement)
//   GET  /api/notifications/prefs   réglages (son, volume, types)
//   PUT  /api/notifications/prefs
import { Body, Controller, Get, HttpCode, Inject, Post, Put, UseGuards, ValidationPipe } from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import type { NotificationPrefs } from "@cliva/core";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { NotificationPrefsDto, SubscribeDto, UnsubscribeDto } from "./push.dto";
import { PushService } from "./push.service";

const pipe = (expectedType: new () => object) =>
  new ValidationPipe({ expectedType, whitelist: true, forbidNonWhitelisted: true, transform: true });

@Controller("push")
export class PushController {
  constructor(@Inject(PushService) private readonly push: PushService) {}

  @Get("public-key")
  publicKey(): { publicKey: string | null } {
    return { publicKey: this.push.vapid()?.publicKey ?? null };
  }

  @Get("subscriptions")
  subscriptions(@CurrentUser() auth: AuthUser) {
    return this.push.list(auth);
  }

  @HttpCode(200)
  @Post("subscribe")
  subscribe(@CurrentUser() auth: AuthUser, @Body(pipe(SubscribeDto)) dto: SubscribeDto) {
    return this.push.subscribe(auth, { endpoint: dto.endpoint, p256dh: dto.keys.p256dh, auth: dto.keys.auth, device: dto.device });
  }

  @HttpCode(200)
  @Post("unsubscribe")
  unsubscribe(@CurrentUser() auth: AuthUser, @Body(pipe(UnsubscribeDto)) dto: UnsubscribeDto) {
    return this.push.unsubscribe(auth, dto.endpoint);
  }

  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post("test")
  test(@CurrentUser() auth: AuthUser) {
    return this.push.sendTest(auth);
  }
}

@Controller("notifications")
export class NotificationPrefsController {
  constructor(@Inject(PushService) private readonly push: PushService) {}

  @Get("prefs")
  get(@CurrentUser() auth: AuthUser): Promise<NotificationPrefs> {
    return this.push.getPrefs(auth);
  }

  @Put("prefs")
  set(@CurrentUser() auth: AuthUser, @Body(pipe(NotificationPrefsDto)) dto: NotificationPrefsDto): Promise<NotificationPrefs> {
    return this.push.setPrefs(auth, dto);
  }
}
