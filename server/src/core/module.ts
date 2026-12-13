/**
 * Contrat d'un module Cliva. Chaque module (stock, facturation, FNE, rapports…) :
 * - possède ses tables (migrations) — un module dont la migration échoue est mis hors service, pas le serveur ;
 * - expose ses routes sous /api/<module> — une erreur dans une route n'atteint jamais les autres modules ;
 * - publie une interface (`provides`) que les autres modules appellent, jamais ses tables directement ;
 * - traite ses envois différés (`jobs`) — un service extérieur en panne ne bloque pas les ventes.
 */
import type { CircuitBreaker } from "./breaker.ts";
import type { Sql } from "./db.ts";

export type Role =
  | "dg"
  | "associe"
  | "gerant"
  | "vet_consultant"
  | "vet"
  | "accueil"
  | "comptabilite"
  | "assistant"
  | "assistant_comptable"
  | "consultant_technicien"
  | "comptable"
  | "stagiaire"
  | "confrere"
  | "editeur"
  /** Équipe de l'éditeur (console) : technique, ou suivi des paiements et licences. */
  | "editeur_tech"
  | "editeur_paiements";

/**
 * Espace de l'éditeur de Cliva (licences, maintenance des cabinets).
 * C'est un espace comme un autre pour la base : les règles RLS l'empêchent de lire les données des cliniques,
 * et les cliniques ne lisent pas le sien.
 */
export const EDITOR_TENANT = "editeur";

export interface RequestCtx {
  clinicId: string;
  userId: string;
  /** « public » : appel sans connexion (webhook d'un intégrateur), à authentifier par signature. */
  role: Role | "public";
  requestId: string;
  now: Date;
}

export interface Outbox {
  /**
   * Envoi différé : enregistré dans la MÊME transaction que l'opération, traité ensuite par le travailleur.
   * `clinicId` : traiter l'envoi dans un autre espace. Une clinique ne peut viser que l'espace éditeur
   * (ex. demander un lien de paiement de sa maintenance) ; seules les routes publiques visent n'importe quel espace.
   */
  push(topic: string, payload: unknown, opts?: { clinicId?: string }): Promise<void>;
}

export interface HandlerTools {
  /** Transaction de la requête, limitée à la clinique (RLS). */
  sql: Sql;
  ctx: RequestCtx;
  outbox: Outbox;
  /** Interface publique d'un autre module ; lève ModuleUnavailableError s'il est coupé ou en échec. */
  use<T>(module: string): T;
  audit(action: string, target?: string, detail?: unknown): Promise<void>;
  requireRole(...roles: Role[]): void;
}

export interface RouteInput {
  body: unknown;
  /** Corps tel que reçu (vérification de signature des webhooks). */
  rawBody: string;
  headers: Record<string, string | string[] | undefined>;
  params: Record<string, string>;
  query: Record<string, string | undefined>;
}

/**
 * Réponse avec un code HTTP choisi, SANS annuler la transaction (ex. webhook refusé mais journalisé).
 * Une erreur levée, elle, annule tout ce que l'appel avait écrit.
 */
export const STATUS = Symbol("status");
export const respond = (status: number, body: unknown) => ({ [STATUS]: status, body });
export const statusOf = (out: unknown): { status: number; body: unknown } | undefined =>
  out && typeof out === "object" && STATUS in out ? { status: (out as Record<symbol, number>)[STATUS]!, body: (out as unknown as { body: unknown }).body } : undefined;

export type Handler = (input: RouteInput, t: HandlerTools) => Promise<unknown>;

export interface ModuleRouter {
  get(path: string, h: Handler): void;
  /** `idempotent` : la même clé `Idempotency-Key` rejouée renvoie la première réponse sans refaire l'opération. */
  /**
   * `public` : sans jeton de connexion (webhooks). La transaction n'est PAS limitée à une clinique :
   * le gestionnaire doit vérifier la signature avant toute écriture, et n'écrire que le strict nécessaire.
   */
  post(path: string, h: Handler, opts?: { idempotent?: boolean; public?: boolean }): void;
  patch(path: string, h: Handler): void;
}

export interface JobCtx {
  clinicId: string;
  attempt: number;
  now: Date;
  use<T>(module: string): T;
  /** Disjoncteur nommé (un par service extérieur). */
  breaker(name: string): CircuitBreaker;
  /** Transaction système limitée à la clinique de l'envoi. */
  tx<T>(fn: (sql: Sql) => Promise<T>): Promise<T>;
}

export type JobHandler = (payload: unknown, ctx: JobCtx) => Promise<void>;

export interface ModuleDef {
  id: string;
  label: string;
  /** Module indispensable : s'il ne démarre pas, le serveur refuse de démarrer (ex. authentification). */
  critical?: boolean;
  migrations?: { name: string; sql: string }[];
  routes?: (r: ModuleRouter) => void;
  /** Interface offerte aux autres modules. */
  provides?: unknown;
  jobs?: Record<string, JobHandler>;
  /** Démarrage propre au module (chargement de référentiels…). Une erreur ici met seulement ce module hors service. */
  init?: () => Promise<void>;
  /** Coupure automatique si le module accumule les erreurs (modules non vitaux seulement). */
  autoTrip?: { errors: number; windowMs: number };
}
