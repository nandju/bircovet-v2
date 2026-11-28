// Robustesse des coupures Neon, au niveau REQUÊTE HTTP :
//  - DbResilienceInterceptor : sur erreur transitoire (connexion terminée,
//    socket coupée…), la connexion est recréée puis le handler est rejoué
//    UNE seule fois. Si l'échec persiste → 503 { message } propre.
//    Les opérations métier sont idempotentes par opKey : rejouer la requête
//    est sûr (un envoi répété est reconnu et rejoué, jamais réexécuté).
//  - DbTransientFilter : filet de sécurité — toute erreur transitoire qui
//    aurait échappé à l'intercepteur (avant/après le pipeline du contrôleur)
//    devient elle aussi un 503 sans pile d'erreurs. Tout le reste suit le
//    comportement par défaut de Nest (BaseExceptionFilter).
import { ArgumentsHost, CallHandler, ExecutionContext, Inject, Injectable, NestInterceptor, ServiceUnavailableException } from "@nestjs/common";
import { BaseExceptionFilter } from "@nestjs/core";
import type { Response } from "express";
import { catchError, from, mergeMap, Observable, retry, throwError, timer } from "rxjs";
import { isTransientDbError, PrismaService } from "./prisma.service";

export const DB_UNAVAILABLE_MESSAGE = "Serveur momentanément indisponible, réessayez dans un instant";

/** Petite pause avant la nouvelle tentative : laisse Neon se rétablir. */
const RETRY_DELAY_MS = 300;

@Injectable()
export class DbResilienceInterceptor implements NestInterceptor {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      retry({
        count: 1, // une seule nouvelle tentative
        delay: (error: unknown) =>
          isTransientDbError(error)
            ? from(this.prisma.reconnect()).pipe(mergeMap(() => timer(RETRY_DELAY_MS)))
            : throwError(() => error),
      }),
      catchError((error: unknown) => {
        if (isTransientDbError(error)) throw new ServiceUnavailableException(DB_UNAVAILABLE_MESSAGE);
        throw error;
      }),
    );
  }
}

@Injectable()
export class DbTransientFilter extends BaseExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    if (isTransientDbError(exception)) {
      // Même corps qu'un 503 Nest — l'erreur brute (pile incluse) n'est
      // ni envoyée au client ni journalisée en erreur.
      host.switchToHttp().getResponse<Response>().status(503).json({
        statusCode: 503,
        message: DB_UNAVAILABLE_MESSAGE,
        error: "Service Unavailable",
      });
      return;
    }
    super.catch(exception, host);
  }
}
