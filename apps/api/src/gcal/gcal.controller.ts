// Routes Google Agenda (préfixe global « api » → /api/gcal/*).
// connect / status / retry / ical-token exigent le jeton d'accès ;
// le callback OAuth et le flux .ics sont @Public() (le « state » chiffré
// et le jeton de flux font foi, comme /auth/refresh avec son cookie).
import { Controller, Delete, Get, HttpCode, Inject, Param, Post, Query, Res } from "@nestjs/common";
import type { Response } from "express";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { Public } from "../auth/public.decorator";
import { GcalService } from "./gcal.service";

@Controller("gcal")
export class GcalController {
  constructor(@Inject(GcalService) private readonly gcal: GcalService) {}

  /** Lien de consentement Google (le front navigue ensuite vers cette URL). */
  @Get("connect")
  connect(@CurrentUser() auth: AuthUser) {
    return this.gcal.authUrl(auth);
  }

  /**
   * Retour de Google après consentement (GET publique : c'est le navigateur
   * qui arrive ici, pas un appel API authentifié). Redirige vers la page
   * Agenda → Google avec un indicateur de résultat.
   */
  @Public()
  @Get("oauth/callback")
  async callback(@Query("code") code: string, @Query("state") state: string, @Res() res: Response) {
    const ok = await this.gcal.handleCallback(code ?? "", state ?? "").catch(() => false);
    res.redirect(`/agenda/google?gcal=${ok ? "ok" : "erreur"}`);
  }

  /** État de la liaison + file d'envois (statuts visibles par l'écran). */
  @Get("status")
  status(@CurrentUser() auth: AuthUser) {
    return this.gcal.status(auth);
  }

  /** « Réessayer » : remet mes envois en échec à échéance immédiate. */
  @HttpCode(200)
  @Post("retry")
  retry(@CurrentUser() auth: AuthUser) {
    return this.gcal.retry(auth);
  }

  /** Jeton du flux iCal privé (le créer régénère = révoque l'ancien lien). */
  @HttpCode(200)
  @Post("ical-token")
  createIcalToken(@CurrentUser() auth: AuthUser) {
    return this.gcal.createIcalToken(auth);
  }

  @HttpCode(200)
  @Delete("ical-token")
  revokeIcalToken(@CurrentUser() auth: AuthUser) {
    return this.gcal.revokeIcalToken(auth);
  }

  /** Flux iCalendar public par jeton révocable (abonnement dans un agenda). */
  @Public()
  @Get("ical/:token")
  async ical(@Param("token") token: string, @Res() res: Response) {
    const feed = await this.gcal.icalFeed(token);
    if (!feed) {
      res.status(404).send("Lien d'abonnement introuvable ou révoqué.");
      return;
    }
    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-store");
    res.send(feed);
  }
}
