/**
 * Licences Cliva : clés signées par l'éditeur (console), vérifiées par Cliva même sans Internet.
 *
 * Une clé = base64url(JSON du contenu) + "." + base64url(signature ECDSA P-256 / SHA-256).
 * - La clé PRIVÉE ne vit que côté éditeur (serveur de la console, variable d'environnement LICENCE_PRIVATE_KEY).
 * - Cliva ne connaît que la clé PUBLIQUE : il peut vérifier une clé, jamais en fabriquer une.
 * - Une licence échue ne bloque jamais l'accès aux données : rappels, puis retour aux fonctions de base ;
 *   les dossiers restent consultables et exportables.
 *
 * Ce fichier ne dépend de rien d'autre : il sert à Cliva, à la console et au serveur.
 */

export type FeatureKey =
  | "elevage"
  | "domicile"
  | "hospitalisation"
  | "pharmacie_avancee"
  | "achats"
  | "finances_avancees"
  | "crm"
  | "campagnes"
  | "formations"
  | "rapports_avances"
  | "assistant_ia"
  | "multi_sites"
  | "equipe_rh"
  | "autopsies"
  | "fne"
  | "marque_seule";

export interface FeatureDef {
  key: FeatureKey;
  label: string;
  description: string;
  /** Débuts de chemins de Cliva concernés : masqués du menu quand la fonction n'est pas incluse. */
  paths: string[];
}

/** Fonctions activables par abonnement. Le cœur (patients, consultations, ordonnances, facturation, stock de base, caisse) est toujours inclus. */
export const FEATURES: FeatureDef[] = [
  { key: "elevage", label: "Élevage et rural", description: "Exploitations, suivi des lots, alimentation des élevages, missions et rapports de terrain.", paths: ["/exploitations", "/missions", "/clients/eleveurs"] },
  { key: "domicile", label: "Consultations à domicile", description: "Tournées et consultations chez le client.", paths: ["/consultations/domicile"] },
  { key: "hospitalisation", label: "Hospitalisation", description: "Séjours, cages, feuilles de soins.", paths: ["/hospitalisation", "/traitements"] },
  { key: "autopsies", label: "Autopsies", description: "Fiches d'autopsie toutes espèces, photos des lésions.", paths: ["/consultations/autopsies"] },
  { key: "pharmacie_avancee", label: "Pharmacie avancée", description: "Index thérapeutique, calculateur, molécules, reconditionnement, trousses, comparateur, dépôts.", paths: ["/stock/index-therapeutique", "/stock/calculateur", "/stock/molecules", "/stock/reconditionnement", "/stock/trousses", "/stock/comparateur", "/stock/depots", "/stock/composition"] },
  { key: "achats", label: "Achats et fournisseurs", description: "Commandes, devis fournisseurs, réceptions, dettes, prévisions.", paths: ["/achats"] },
  { key: "finances_avancees", label: "Finances avancées", description: "Banque, apports, crédits, projets, budgets, charges fixes, clôture du mois.", paths: ["/finances/banque", "/finances/apports", "/finances/credits", "/finances/projets", "/budgets", "/finances/charges-fixes", "/finances/cloture"] },
  { key: "crm", label: "Relation client", description: "Suivi, rappels, anniversaires, interactions, classement des clients.", paths: ["/relation-client", "/clients/classement", "/clients/origines"] },
  { key: "campagnes", label: "Campagnes et prophylaxie", description: "Campagnes de vaccination, plans de prophylaxie.", paths: ["/campagnes", "/prophylaxie"] },
  { key: "formations", label: "Formations", description: "Sessions de formation, participants, paiements.", paths: ["/formations"] },
  { key: "rapports_avances", label: "Rapports avancés", description: "Marges, recettes, réunions, graphiques.", paths: ["/rapports/marges", "/rapports/recettes", "/rapports/reunion", "/graphiques"] },
  { key: "assistant_ia", label: "Assistant CLIVA AI", description: "Questions sur l'activité, aide à la rédaction.", paths: ["/assistant-ia"] },
  { key: "multi_sites", label: "Plusieurs sites", description: "Plusieurs établissements, transferts de stock entre sites.", paths: ["/stock/transferts", "/administration/etablissements"] },
  { key: "equipe_rh", label: "Équipe et organisation", description: "Personnel, organigramme, processus, protocoles, tâches d'équipe.", paths: ["/personnel", "/organisation", "/processus", "/equipe/taches"] },
  { key: "fne", label: "Facture normalisée (FNE)", description: "Suivi des factures normalisées.", paths: ["/facturation/fne"] },
  { key: "marque_seule", label: "Documents à votre seule marque", description: "Factures, ordonnances, comptes rendus et PDF sans la mention « Document édité avec Cliva ».", paths: [] },
];

export const ALL_FEATURES = FEATURES.map((f) => f.key);
/** Fonctions gardées quand une licence est échue depuis plus que la tolérance (le cœur reste toujours). */
export const BASE_FEATURES: FeatureKey[] = [];

export interface LicencePayload {
  /** Version du format. */
  v: 1;
  /** Identifiant de la clé (unique). */
  id: string;
  clinicId: string;
  clinicName: string;
  plan: string;
  features: FeatureKey[];
  maxUsers: number;
  maxSites: number;
  issuedAt: string;
  /** Fin de la période payée (AAAA-MM-JJ). */
  expiresAt: string;
  /** Jours de tolérance après l'échéance avant le retour aux fonctions de base. */
  graceDays: number;
  /** v123 : fonctions achetées à vie. Elles restent ouvertes même quand l'abonnement s'arrête. */
  lifetime?: FeatureKey[];
  /** v123 : fin du contrat de maintenance (aide, interventions). N'arrête aucune fonction. */
  maintenanceUntil?: string;
}

/** Échéance écrite dans une clé sans abonnement : elle ne se périme pas (lisible aussi par les anciennes versions). */
export const NO_EXPIRY = "9999-12-31";
export const neverExpires = (p: Pick<LicencePayload, "expiresAt">) => p.expiresAt === NO_EXPIRY;

export type LicenceState = "valide" | "a_renouveler" | "tolerance" | "echue";

export function licenceState(p: Pick<LicencePayload, "expiresAt" | "graceDays">, today: string): { state: LicenceState; days: number } {
  const days = Math.round((Date.parse(`${p.expiresAt}T00:00:00Z`) - Date.parse(`${today.slice(0, 10)}T00:00:00Z`)) / 86_400_000);
  if (days > 30) return { state: "valide", days };
  if (days >= 0) return { state: "a_renouveler", days };
  if (days >= -p.graceDays) return { state: "tolerance", days };
  return { state: "echue", days };
}

/** Fonctions actives : celles de la licence, ou les fonctions de base quand elle est échue. Sans licence installée : tout (usage propre de l'éditeur, démonstration). */
export function activeFeatures(p: LicencePayload | undefined, today: string, revoked?: string[]): Set<FeatureKey> {
  if (!p) return new Set(ALL_FEATURES);
  if (revoked?.includes(p.id)) return new Set(BASE_FEATURES);
  const life = (p.lifetime ?? []).filter((f) => ALL_FEATURES.includes(f));
  return new Set([...(licenceState(p, today).state === "echue" ? BASE_FEATURES : p.features), ...life]);
}

export function featureForPath(path: string): FeatureDef | undefined {
  const clean = path.split("?")[0]!;
  return FEATURES.find((f) => f.paths.some((p) => clean === p || clean.startsWith(`${p}/`)));
}

/* ───── Encodage ───── */

const enc = new TextEncoder();
const dec = new TextDecoder();
function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function unb64url(s: string): Uint8Array {
  const t = s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4);
  const bin = atob(t);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Lit le contenu d'une clé sans la vérifier (affichage). */
export function readLicenceKey(key: string): LicencePayload | null {
  try {
    const [body] = key.trim().split(".");
    const p = JSON.parse(dec.decode(unb64url(body ?? ""))) as LicencePayload;
    return p && p.v === 1 && p.clinicId && p.expiresAt ? p : null;
  } catch {
    return null;
  }
}

type Subtle = SubtleCrypto;
const ALG = { name: "ECDSA", namedCurve: "P-256" } as const;
const SIG = { name: "ECDSA", hash: "SHA-256" } as const;

/** Vérifie la signature d'une clé avec la clé publique de l'éditeur. Renvoie le contenu, ou null si la clé est fausse. */
export async function verifyLicenceKey(key: string, publicJwk: JsonWebKey, subtle: Subtle = globalThis.crypto.subtle): Promise<LicencePayload | null> {
  const [body, sig] = key.trim().split(".");
  if (!body || !sig) return null;
  try {
    const pub = await subtle.importKey("jwk", publicJwk, ALG, false, ["verify"]);
    const ok = await subtle.verify(SIG, pub, unb64url(sig) as BufferSource, enc.encode(body) as BufferSource);
    return ok ? readLicenceKey(key) : null;
  } catch {
    return null;
  }
}

/** Signe n'importe quel contenu JSON avec la clé de l'éditeur (licences, accès d'essai). */
export async function signPayload(payload: unknown, privateJwk: JsonWebKey, subtle: Subtle = globalThis.crypto.subtle): Promise<string> {
  const priv = await subtle.importKey("jwk", privateJwk, ALG, false, ["sign"]);
  const body = b64url(enc.encode(JSON.stringify(payload)));
  const sig = new Uint8Array(await subtle.sign(SIG, priv, enc.encode(body) as BufferSource));
  return `${body}.${b64url(sig)}`;
}

/** Vérifie une signature de l'éditeur et renvoie le contenu JSON, ou null. */
export async function verifyPayload<T>(key: string, publicJwk: JsonWebKey, subtle: Subtle = globalThis.crypto.subtle): Promise<T | null> {
  const [body, sig] = key.trim().split(".");
  if (!body || !sig) return null;
  try {
    const pub = await subtle.importKey("jwk", publicJwk, ALG, false, ["verify"]);
    const ok = await subtle.verify(SIG, pub, unb64url(sig) as BufferSource, enc.encode(body) as BufferSource);
    return ok ? (JSON.parse(dec.decode(unb64url(body))) as T) : null;
  } catch {
    return null;
  }
}

/** Encode un texte en base64url (codes de demande copiables). */
export const toB64url = (s: string) => b64url(enc.encode(s));
export const fromB64url = (s: string) => dec.decode(unb64url(s));

/** Signe un contenu de licence (côté éditeur seulement : il faut la clé privée). */
export async function signLicence(payload: LicencePayload, privateJwk: JsonWebKey, subtle: Subtle = globalThis.crypto.subtle): Promise<string> {
  const priv = await subtle.importKey("jwk", privateJwk, ALG, false, ["sign"]);
  const body = b64url(enc.encode(JSON.stringify(payload)));
  const sig = new Uint8Array(await subtle.sign(SIG, priv, enc.encode(body) as BufferSource));
  return `${body}.${b64url(sig)}`;
}

/**
 * Clé publique de l'éditeur. En production, elle est fournie au moment de construire Cliva
 * (NEXT_PUBLIC_LICENCE_PUBLIC_KEY, JSON) ; celle-ci est la clé de DÉMONSTRATION, associée à la clé privée
 * de démonstration de la console. À remplacer avant toute vente réelle.
 */
export const DEMO_PUBLIC_KEY: JsonWebKey = {"kty": "EC", "crv": "P-256", "x": "mhqVZBhjGTOgEJPN3ZI_xxmVnb3SQ67obUjKmrOpnZg", "y": "gJ99-BP8cnUO4joBDbcnvN6YxJn8w2-P-O5XZYWG9-w"};

/* ───── Compteurs d'usage envoyés à l'éditeur ───── */

/** Ce que la clinique envoie à l'éditeur : des nombres seulement, jamais un nom, un montant ou un dossier. */
export interface UsageCounters {
  month: string;
  animalsTotal: number;
  animalsSeen: number;
  newAnimals: number;
  consultations: number;
  vaccinations: number;
  hospitalisations: number;
  necropsies: number;
  prescriptions: number;
  activeUsers: number;
  sites: number;
  species: Record<string, number>;
  appVersion: string;
  /** Missions (élevages, prestations) commencées dans le mois. */
  missions?: number;
  /** Animaux vaccinés en élevage (séances de vaccination, en têtes). */
  farmVaccinated?: number;
  /** Ventes au comptoir de la pharmacie. */
  pharmacySales?: number;
  /** Diagnostics posés et suspicions (hypothèses) notés dans le mois. */
  diagnosed?: number;
  suspected?: number;
  /** Maladies : nombre de cas posés (d) et suspectés (s) par libellé. Envoyé seulement si la clinique l'accepte. */
  pathologies?: Record<string, { d: number; s: number }>;
  /** Campagnes de la clinique (vaccination, déparasitage…) actives dans le mois : type et nombre d'actes saisis. */
  campaigns?: Record<string, { kind: string; acts: number }>;
  /** Vaccinations du mois par maladie visée (animaux de compagnie et élevages, en têtes). Si la clinique l'accepte. */
  vaccinesByDisease?: Record<string, number>;
  /** Maladies à déclaration obligatoire : cas posés (d) et suspectés (s). Si la clinique l'accepte. */
  mdo?: Record<string, { d: number; s: number }>;
  /** Molécules dispensées (nombre de délivrances ou d'administrations). Si la clinique l'accepte. */
  molecules?: Record<string, number>;
  /** Couples « maladie|molécule » : molécule prescrite ou donnée lors d'une consultation de cette maladie. */
  pairs?: Record<string, number>;
  /** Vues et clics cumulés des publicités de l'éditeur affichées dans la clinique. */
  ads?: Record<string, { v: number; c: number }>;
  /** v124 : pages utilisées : ouvertures (n), personnes différentes (u), enregistrements (s), refus (e). */
  pages?: Record<string, { n: number; u: number; s: number; e: number }>;
}

/* ───── État courant (appliqué au rendu, comme les réglages de rôles) ───── */
let ACTIVE: Set<FeatureKey> | null = null;
export function applyFeatures(set: Set<FeatureKey> | null) {
  ACTIVE = set;
}
/** Cette adresse relève-t-elle d'une fonction non incluse dans l'abonnement ? */
export function pathNotInPlan(path: string): FeatureDef | undefined {
  if (!ACTIVE) return undefined;
  const f = featureForPath(path);
  return f && !ACTIVE.has(f.key) ? f : undefined;
}
