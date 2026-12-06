import type { RoleId } from "./types";

/**
 * Matrice de permissions SIMULÉE côté frontend.
 * ⚠️ Ne constitue en aucun cas une protection des données : les contrôles
 * d'autorisation réels seront implémentés côté serveur (phase backend).
 */

export type ModuleId =
  | "dashboard"
  | "agenda"
  | "clients"
  | "patients"
  | "exploitations"
  | "consultations"
  | "prescriptions"
  | "hospitalisation"
  | "missions"
  | "stock"
  | "achats"
  | "facturation"
  | "finances"
  | "salaires"
  | "relation"
  | "formations"
  | "documents"
  | "rapports"
  | "ia"
  | "admin"
  | "plateforme";

export type PermAction = "read" | "create" | "update" | "validate" | "export" | "admin";

export const MODULE_LABELS: Record<ModuleId, string> = {
  dashboard: "Vue d'ensemble",
  agenda: "Agenda et accueil",
  clients: "Clients",
  patients: "Patients",
  exploitations: "Exploitations",
  consultations: "Consultations",
  prescriptions: "Prescriptions / délivrances",
  hospitalisation: "Hospitalisation",
  missions: "Missions terrain",
  stock: "Pharmacie et stock",
  achats: "Achats et fournisseurs",
  facturation: "Devis et facturation",
  finances: "Caisse et finances",
  salaires: "Salaires et résultats confidentiels",
  relation: "Relation client",
  formations: "Formations",
  documents: "Documents",
  rapports: "Rapports",
  ia: "Assistant IA",
  admin: "Administration",
  plateforme: "Console éditeur Cliva",
};

export const ACTION_LABELS: Record<PermAction, string> = {
  read: "Lecture",
  create: "Création",
  update: "Modification",
  validate: "Validation",
  export: "Export",
  admin: "Administration",
};

/** Libellés des rôles (l'ordre est celui des listes : formulaire, onglets, profils de démo). */
export const ROLE_LABELS: Record<RoleId, string> = {
  editeur: "Éditeur Cliva",
  dg: "Directeur Général",
  associe: "Associé",
  gerant: "Gérant",
  vet_consultant: "Vétérinaire consultant",
  vet: "Vétérinaire",
  accueil: "Administration",
  comptabilite: "Comptabilité",
  assistant: "Assistant technique",
  assistant_comptable: "Assistant comptable",
  consultant_tech: "Consultant technicien",
  comptable: "Consultant comptable",
  stagiaire: "Stagiaire",
  confrere: "Confrère référent",
};

export const ROLE_DESCRIPTIONS: Record<RoleId, string> = {
  editeur: "Console de la plateforme : cliniques clientes, licences, statistiques d'usage anonymisées et campagnes publicitaires. Aucun accès aux données des cliniques.",
  dg: "Direction, administration, validation financière et données confidentielles.",
  associe: "Lecture de toute l'activité, y compris rapports, finances et résultats. Pas d'administration des utilisateurs ni des droits, pas de salaires, aucune validation à la place du DG.",
  gerant: "Gestion courante : agenda, clients, stock, achats, facturation, caisse et tâches d'équipe, avec les validations courantes. Pas de salaires ni de droits.",
  vet_consultant: "Activité clinique comme un vétérinaire (consultations, ordonnances, hospitalisation, élevages), sans validation finale ni accès aux finances.",
  vet: "Dossiers cliniques, consultations, prescriptions, hospitalisations et documents autorisés.",
  accueil: "Rendez-vous, clients, file d'attente, accueil et préparation du stock.",
  comptabilite: "Facturation, encaissements, caisse, dépenses, achats et dettes, rapports financiers ; validations comptables. Pas d'accès clinique.",
  assistant: "Tâches attribuées, soins autorisés, missions terrain et opérations de stock permises.",
  assistant_comptable: "Saisie comptable (facturation, caisse, dépenses, achats) sans validation ni suppression.",
  consultant_tech: "Comme l'assistant technique, en lecture et saisie, sans validation ni finances.",
  comptable: "Lecture des données financières autorisées et exports prévus (hors salaires).",
  stagiaire: "Lecture de la clinique et des élevages, brouillons (notes, constantes, consultations en brouillon). Aucune validation, aucune finance, aucun export.",
  confrere: "Consultation des seuls dossiers et documents explicitement partagés.",
};

type Perms = Partial<Record<ModuleId, string>>; // lettres : r c u v e a

const ALL = "rcuvea";

const MATRIX: Record<RoleId, Perms> = {
  editeur: { plateforme: ALL },
  dg: Object.fromEntries(
    (Object.keys(MODULE_LABELS) as ModuleId[]).filter((m) => m !== "plateforme").map((m) => [m, ALL]),
  ) as Perms,
  vet: {
    dashboard: "r",
    agenda: "rcu",
    clients: "rcue",
    patients: "rcue",
    exploitations: "rcu",
    consultations: "rcuve",
    prescriptions: "rcuv",
    hospitalisation: "rcuv",
    missions: "rcu",
    stock: "ru",
    achats: "r",
    facturation: "rc",
    relation: "rcu",
    formations: "r",
    documents: "rcue",
    rapports: "r",
    ia: "rc",
  },
  assistant: {
    dashboard: "r",
    agenda: "ru",
    clients: "r",
    patients: "ru",
    exploitations: "ru",
    consultations: "rc",
    prescriptions: "ru",
    hospitalisation: "ru",
    missions: "ru",
    stock: "rcu",
    achats: "rc",
    relation: "ru",
    documents: "rc",
    ia: "rc",
  },
  accueil: {
    dashboard: "r",
    agenda: "rcue",
    clients: "rcue",
    patients: "rcu",
    exploitations: "r",
    consultations: "r",
    prescriptions: "ru",
    stock: "rcu",
    achats: "rc",
    facturation: "rc",
    finances: "rc",
    relation: "rcu",
    formations: "rcu",
    documents: "rc",
    ia: "rc",
  },
  comptable: {
    dashboard: "r",
    clients: "r",
    facturation: "re",
    finances: "re",
    achats: "r",
    rapports: "re",
    documents: "r",
  },
  confrere: {
    dashboard: "r",
    patients: "r",
    consultations: "r",
    documents: "r",
  },
  // Lecture de tout (rapports, finances, résultats) ; ni administration, ni salaires, ni validation.
  associe: Object.fromEntries(
    (Object.keys(MODULE_LABELS) as ModuleId[]).filter((m) => !["plateforme", "admin", "salaires"].includes(m)).map((m) => [m, "r"]),
  ) as Perms,
  gerant: {
    dashboard: "r",
    agenda: "rcuve",
    clients: "rcuve",
    patients: "r",
    exploitations: "r",
    consultations: "r",
    prescriptions: "ru",
    hospitalisation: "r",
    missions: "r",
    stock: "rcuve",
    achats: "rcuve",
    facturation: "rcuve",
    finances: "rcuv",
    relation: "rcu",
    formations: "rcuv",
    documents: "rcu",
    rapports: "re",
    ia: "rc",
  },
  vet_consultant: {
    dashboard: "r",
    agenda: "rcu",
    clients: "rcue",
    patients: "rcue",
    exploitations: "rcu",
    consultations: "rcue",
    prescriptions: "rcu",
    hospitalisation: "rcu",
    missions: "rcu",
    stock: "ru",
    achats: "r",
    relation: "rcu",
    formations: "r",
    documents: "rcue",
    rapports: "r",
    ia: "rc",
  },
  comptabilite: {
    dashboard: "r",
    clients: "r",
    stock: "r",
    achats: "rcuve",
    facturation: "rcuve",
    finances: "rcuve",
    rapports: "re",
    documents: "rc",
    ia: "rc",
  },
  assistant_comptable: {
    dashboard: "r",
    clients: "r",
    stock: "r",
    achats: "rcu",
    facturation: "rcu",
    finances: "rcu",
    rapports: "r",
    documents: "rc",
    ia: "rc",
  },
  consultant_tech: {
    dashboard: "r",
    agenda: "ru",
    clients: "r",
    patients: "ru",
    exploitations: "ru",
    consultations: "rc",
    prescriptions: "ru",
    hospitalisation: "ru",
    missions: "ru",
    stock: "rcu",
    achats: "rc",
    relation: "ru",
    documents: "rc",
    ia: "rc",
  },
  stagiaire: {
    dashboard: "r",
    agenda: "r",
    clients: "r",
    patients: "rc",
    exploitations: "r",
    consultations: "rc",
    prescriptions: "r",
    hospitalisation: "rc",
    missions: "r",
    stock: "r",
    formations: "r",
    documents: "r",
    ia: "rc",
  },
};

/* ------------------------------------------------------------------------------------------
 * Correspondance unique ROLE_BASE : rôle → rôle(s) de base pour les contrôles des services
 * (requireRole). Les services listent les rôles historiques ; un nouveau rôle hérite des droits
 * d'action de ses rôles de base, filtrés :
 *  - validate=false : aucune action de validation / annulation / suppression ;
 *  - extra : actions supplémentaires autorisées (libellé exact passé à requireRole) ;
 *  - deny : actions retirées malgré le rôle de base.
 * Un rôle absent de la table (DG, vétérinaire, assistant…) ne vaut que pour lui-même.
 * ------------------------------------------------------------------------------------------ */
export interface RoleBase {
  base: RoleId[];
  validate: boolean;
  extra?: string[];
  deny?: string[];
}

/** Actions de validation (et assimilées : annulation, suppression, clôture, autorisation). */
export const isValidationAction = (what: string) => /^(validation|approbation|autorisation|annulation|renvoi|émission d'avoir|clôture de caisse|suppression|retrait|arrêt|activation)/i.test(what.trim());

/** Actions financières (facturation, caisse, dépenses, achats) ouvertes à la comptabilité. */
const FINANCE_ACTIONS = [
  "facturation",
  "validation de facture",
  "émission d'avoir",
  "conversion de pro forma",
  "saisie de dépense",
  "validation de dépense",
  "clôture de caisse",
  "affectation aux caisses",
  "entrée de caisse",
  "commande d'achat",
  "revue des commandes",
  "gestion des commandes",
  "réception",
  "validation de réception",
];

export const ROLE_BASE: Partial<Record<RoleId, RoleBase>> = {
  associe: { base: [], validate: false },
  gerant: { base: ["accueil"], validate: true, extra: ["validation de correction de stock", "validation d'inventaire"] },
  vet_consultant: { base: ["vet"], validate: false, deny: ["facturation", "préfacturation", "vente au comptoir"] },
  comptabilite: { base: ["comptable"], validate: true, extra: FINANCE_ACTIONS },
  assistant_comptable: { base: ["comptable"], validate: false, extra: FINANCE_ACTIONS },
  consultant_tech: { base: ["assistant"], validate: false, deny: ["vente au comptoir"] },
  stagiaire: { base: [], validate: false },
};

/**
 * Rôle de « base » d'un nouveau rôle (premier de ROLE_BASE), utilisé par les
 * écrans du client pour les tests « agit comme » (ex. baseRole(r) === "vet").
 * Sans base (associé, stagiaire), le rôle est retourné tel quel.
 */
export function baseRole(r: RoleId): RoleId;
export function baseRole(r: RoleId | null | undefined): RoleId | undefined;
export function baseRole(r: RoleId | null | undefined): RoleId | undefined {
  return r ? (ROLE_BASE[r]?.base[0] ?? r) : undefined;
}

/** Le rôle peut-il réaliser l'action `what`, réservée par un service aux rôles `roles` ? */
export function roleAllows(role: RoleId, roles: readonly RoleId[], what: string): boolean {
  if (roles.includes(role)) return true;
  const m = ROLE_BASE[role];
  if (!m || m.deny?.includes(what)) return false;
  if (!m.validate && isValidationAction(what)) return false;
  return m.base.some((b) => roles.includes(b)) || !!m.extra?.includes(what);
}

/** Le rôle appartient-il (directement ou par son rôle de base) à l'un des rôles listés ? */
export const roleIsOneOf = (role: RoleId | undefined, roles: readonly RoleId[]) => !!role && (roles.includes(role) || !!ROLE_BASE[role]?.base.some((b) => roles.includes(b)));

const LETTER: Record<PermAction, string> = {
  read: "r",
  create: "c",
  update: "u",
  validate: "v",
  export: "e",
  admin: "a",
};

/* Réglages du DG (paramètres) appliqués par-dessus la matrice par défaut. */
let OVERRIDES: Partial<Record<RoleId, Perms>> = {};
let LABELS: Partial<Record<RoleId, { label?: string; description?: string }>> = {};
export function applyRoleSettings(perms?: Partial<Record<RoleId, Partial<Record<string, string>>>>, labels?: Partial<Record<RoleId, { label?: string; description?: string }>>) {
  OVERRIDES = (perms ?? {}) as Partial<Record<RoleId, Perms>>;
  LABELS = labels ?? {};
}

export const defaultLetters = (role: RoleId, module: ModuleId) => MATRIX[role]?.[module] ?? "";

export function letters(role: RoleId, module: ModuleId): string {
  // Cloison éditeur / clinique : l'éditeur ne voit que la plateforme, les cliniques jamais la console.
  if (module === "plateforme") return role === "editeur" ? ALL : "";
  if (role === "editeur") return "";
  // Le DG garde toujours l'administration (pas de verrouillage possible).
  if (role === "dg" && module === "admin") return ALL;
  return OVERRIDES[role]?.[module] ?? MATRIX[role]?.[module] ?? "";
}

export function can(role: RoleId | undefined, module: ModuleId, action: PermAction = "read"): boolean {
  if (!role) return false;
  return letters(role, module).includes(LETTER[action]);
}

/**
 * Version PURE de can() : mêmes règles (cloison éditeur/clinique, admin DG
 * inviolable, réglages du DG par-dessus la matrice), mais sans AUCUN état de
 * module — le serveur l'appelle avec db.settings.permissions.
 */
export function canWith(
  settingsPermissions: Partial<Record<RoleId, Partial<Record<string, string>>>> | undefined,
  roleId: RoleId | undefined,
  module: ModuleId,
  action: PermAction = "read",
): boolean {
  if (!roleId) return false;
  let l: string;
  if (module === "plateforme") l = roleId === "editeur" ? ALL : "";
  else if (roleId === "editeur") l = "";
  else if (roleId === "dg" && module === "admin") l = ALL;
  else l = settingsPermissions?.[roleId]?.[module] ?? MATRIX[roleId]?.[module] ?? "";
  return l.includes(LETTER[action]);
}

export const ACTION_LETTER = LETTER;

export function rolePermissions(role: RoleId): Perms {
  return Object.fromEntries((Object.keys(MODULE_LABELS) as ModuleId[]).map((m) => [m, letters(role, m)])) as Perms;
}

export const roleLabel = (r: RoleId) => LABELS[r]?.label || ROLE_LABELS[r] || r;
export const roleDescription = (r: RoleId) => LABELS[r]?.description || ROLE_DESCRIPTIONS[r] || "";

/** Rôles autorisés à valider un acte clinique. */
export const CLINICAL_VALIDATORS: RoleId[] = ["dg", "vet", "vet_consultant"];
/** Rôles pouvant être désignés vétérinaire responsable. */
export const RESPONSIBLE_VET_ROLES: RoleId[] = ["dg", "vet", "vet_consultant"];
