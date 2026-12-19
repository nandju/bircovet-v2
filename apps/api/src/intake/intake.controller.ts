// Routes du portail de pré-inscription (préfixe global /api).
//   POST /api/intake/portail      PUBLIC : informations du cabinet, dépôt d'une demande
//   GET  /api/intake/config       jeton (dg, vet, assistant, accueil, vet_consultant) : lien + WhatsApp
//   POST /api/intake/invitation   jeton (mêmes rôles) : lien individuel de 24 h, à usage unique
// Aucune route ne renvoie de donnée d'un client, d'un animal ou d'une demande.
import { Body, Controller, Get, HttpCode, Inject, PayloadTooLargeException, Post, Req, UseGuards } from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import type { Request } from "express";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { Public } from "../auth/public.decorator";
import { IntakeService } from "./intake.service";

/** Taille maximale d'une demande publique (le parseur global accepte 10 Mo : trop pour une route sans jeton). */
const MAX_PUBLIC_BODY = 100_000;

@Controller("intake")
export class IntakeController {
  constructor(@Inject(IntakeService) private readonly intake: IntakeService) {}

  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: 60_000 } }) // strict : 20 appels par minute et par adresse
  @HttpCode(200)
  @Post("portail")
  portal(@Req() req: Request, @Body() body: unknown) {
    if (Number(req.headers["content-length"] ?? 0) > MAX_PUBLIC_BODY) throw new PayloadTooLargeException("Demande trop volumineuse.");
    return this.intake.portal({ origin: req.headers.origin, contentType: req.headers["content-type"] }, body);
  }

  @Get("config")
  config(@CurrentUser() auth: AuthUser) {
    return this.intake.config(auth);
  }

  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post("invitation")
  invitation(@CurrentUser() auth: AuthUser) {
    return this.intake.invitation(auth);
  }
}
