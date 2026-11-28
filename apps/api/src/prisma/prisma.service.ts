// Service NestJS qui encapsule le client Prisma.
// Prisma 7 n'embarque plus de moteur de requête interne : il passe par un
// « driver adapter ». Ici @prisma/adapter-neon = le driver serverless de Neon,
// connecté via DATABASE_URL (connexion pooled — voir prisma.config.ts).
//
// Robustesse Neon (« Connection terminated unexpectedly », micro-coupures) :
// le client réel vit dans `inner` — il peut être RECRÉÉ sans redémarrer
// l'API (reconnect()). Les appelants continuent d'utiliser this.prisma.*
// normalement : chaque propriété est déléguée au client courant via le
// Proxy retourné par le constructeur, donc après une reconnexion les
// injections existantes parlent au NOUVEAU client. withRetry()/l'intercepteur
// DbResilienceInterceptor font la nouvelle tentative et la réponse 503.
import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../generated/prisma/client";
import { env } from "../config/env";

/**
 * Erreurs transitoires de connexion (Neon injoignable, socket coupée,
 * coupure réseau) : elles méritent UNE nouvelle tentative sur un client
 * recréé — contrairement aux erreurs métier/SQL, qui remontent telles quelles.
 */
export const isTransientDbError = (e: unknown): boolean => {
  if (e instanceof Error && typeof e.message === "string") {
    return /connection terminated|connection (reset|refused)|terminated unexpectedly|econnreset|econnrefused|etimedout|epipe|socket (hang|closed|timeout)|fetch failed|network error|connect timeout|read timed? ?out|pool.*(closed|ended|terminated)/i.test(e.message);
  }
  // ErrorEvent du driver Neon quand la websocket tombe ({ type: "error" }).
  return typeof e === "object" && e !== null && (e as { type?: unknown }).type === "error";
};

const buildClient = (): PrismaClient => new PrismaClient({ adapter: new PrismaNeon({ connectionString: env("DATABASE_URL") }) });

// Méthodes propres au service : tout autre accès est délégué à `inner`.
const OWN_PROPS = new Set<PropertyKey>(["withRetry", "reconnect", "onModuleDestroy"]);

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  private inner: PrismaClient;

  constructor() {
    super({ adapter: new PrismaNeon({ connectionString: env("DATABASE_URL") }) });
    this.inner = buildClient();
    return new Proxy(this, {
      get: (target, prop, receiver) => {
        if (OWN_PROPS.has(prop)) {
          const v = Reflect.get(target, prop, receiver) as unknown;
          return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(target) : v;
        }
        const v = Reflect.get(target.inner as object, prop) as unknown;
        return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(target.inner) : v;
      },
      set: (target, prop, value) => Reflect.set(OWN_PROPS.has(prop) ? target : (target.inner as object), prop, value),
    });
  }

  /**
   * Réessaie UNE FOIS la requête si Neon vient de couper la connexion :
   * le client (et son pool) est recréé, puis la fonction rejoue dessus.
   * Si la deuxième tentative échoue aussi, l'erreur remonte — l'intercepteur
   * DbResilienceInterceptor la transforme en 503 propre.
   */
  async withRetry<T>(fn: (db: PrismaClient) => Promise<T>): Promise<T> {
    try {
      return await fn(this.inner);
    } catch (e) {
      if (!isTransientDbError(e)) throw e;
      await this.reconnect();
      return fn(this.inner);
    }
  }

  /** Recrée le client Prisma (nouveau pool Neon) — sans redémarrer l'API. */
  async reconnect(): Promise<void> {
    const old = this.inner;
    this.inner = buildClient();
    try {
      await old.$disconnect();
    } catch {
      /* la connexion était déjà morte : rien à fermer */
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.inner.$disconnect();
  }
}
