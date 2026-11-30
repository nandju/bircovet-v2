// Configuration commune de l'application Express/Nest, factorisée pour être
// réutilisée telle quelle par les tests e2e (mêmes middlewares, mêmes règles).
import { ValidationPipe, type INestApplication } from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import compression from "compression";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { SentryGlobalFilter } from "@sentry/nestjs/setup";
import { DbTransientFilter } from "./prisma/db-resilience";

export function configureApp(app: INestApplication): void {
  // En-têtes HTTP de sécurité standards.
  app.use(helmet());
  // Réponses gzip : l'état de la clinique fait ~1 Mo de JSON — indispensable
  // pour les téléphones en bas débit (seules les réponses compressibles).
  app.use(compression());
  // Lecture des cookies (jeton de renouvellement httpOnly).
  app.use(cookieParser());
  // Corps JSON jusqu'à 10 Mo (100 Ko par défaut) : certaines opérations
  // transportent des images en data URL — photos de rapport de mission,
  // justificatifs de dépense (800 Ko), logo de la clinique (400 Ko).
  (app as NestExpressApplication).useBodyParser("json", { limit: "10mb" });
  // Derrière les proxies (Vercel → Render) : honorer X-Forwarded-For pour
  // que la limitation par IP (login) voie la vraie adresse du client et non
  // celle du proxy — sinon tous les utilisateurs partageraient la limite.
  app.getHttpAdapter().getInstance().set("trust proxy", true);
  // En déploiement same-origin (réécriture /api du front), aucun appel
  // cross-origin n'existe : CORS reste désactivé si aucune origine n'est
  // configurée. CORS_ORIGIN (ou API_PUBLIC_ORIGIN) n'est utile que pour un
  // front servi depuis un autre domaine.
  const corsOrigin = process.env.CORS_ORIGIN?.trim() || process.env.API_PUBLIC_ORIGIN?.trim();
  app.enableCors(corsOrigin ? { origin: corsOrigin, credentials: true } : { origin: false });
  // Validation/assainissement automatique des corps de requêtes (DTO).
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  // Sentry DOIT être enregistré en premier : il capture l'exception puis la
  // relance aux filtres suivants. Sans DSN configurée, il est inerte.
  app.useGlobalFilters(new SentryGlobalFilter(app.get(HttpAdapterHost).httpAdapter));
  // Coupure Neon : toute erreur transitoire non interceptée devient un 503
  // propre (« Serveur momentanément indisponible… »), jamais une pile d'erreurs.
  app.useGlobalFilters(new DbTransientFilter(app.get(HttpAdapterHost).httpAdapter));
  // Toutes les routes sous /api (ex. GET /api/health, POST /api/auth/login).
  app.setGlobalPrefix("api");
}
