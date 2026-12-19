import type { CoreRoleId, RoleId, SubRole, Settings, DemoDB, User, InternalDuty } from "./types";

/**
 * Matrice de permissions SIMULÉE côté frontend.
 * ⚠️ Ne constitue en aucun cas une protection des données : les contrôles
 * d'autorisation réels seront implémentés côté serveur (phase backend).
 */

export const dutyLabels:Record<InternalDuty,string>={
  positions:"Créer et modifier les fiches de poste",
  processes:"Valider et archiver les procédures internes",
  leaves:"Voir les demandes de congé et d’absence de l’équipe, les approuver ou les refuser",
  announcements:"Publier et gérer les annonces du bandeau interne",
  tasks:"Vérifier les tâches confiées par d’autres responsables"
};
export function adminProfile(settings:Settings,role:RoleId){
  return role==="accueil"||!!settings.subRoles?.some(x=>x.id===role&&x.parent==="accueil");
}
export function hasDuty(db:DemoDB,user:Pick<User,"id"|"roleId">|null|undefined,duty:InternalDuty){
  if(!user||!adminProfile(db.settings,user.roleId))return false;
  const entry=db.settings.internalDuties?.[user.id];
  return entry?.role===user.roleId && entry.duties.includes(duty)&&db.users.some(u=>u.id===user.id&&u.active&&u.roleId===user.roleId);
}
export function mayDecideLeave(db:DemoDB,user:User|null|undefined,owner:string){
  return user?.roleId==="dg" || (hasDuty(db,user,"leaves")&&owner!==user?.id&&db.users.some(u=>u.id===owner&&u.roleId!=="dg"));
}
export function dutyAllows(db:DemoDB,userId:string,roleId:RoleId,name:string){
  const duty=name==="adminService.saveAnnouncement"?"announcements":name==="organisationService.savePosition"?"positions":name==="organisationService.setProcessStatus"?"processes":name==="staffService.decideLeave"?"leaves":undefined;
  return !!duty&&hasDuty(db,{id:userId,roleId},duty);
}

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
  | "encaissement"
  | "finances"
  | "salaires"
  | "relation"
  | "formations"
  | "documents"
  | "rapports"
  | "ia"
  | "admin"
  | "plateforme";

export type PermAction = "read" | "figures" | "create" | "update" | "validate" | "delete" | "export" | "admin";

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
  encaissement: "Encaisser une facture",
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
  figures: "Chiffres",
  create: "Création",
  update: "Modification",
  validate: "Validation",
  delete: "Suppression",
  export: "Export",
  admin: "Administration",
};

/** Libellés des rôles (l'ordre est celui des listes : formulaire, onglets, profils de démo). */
export const ROLE_LABELS: Record<CoreRoleId, string> = {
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

export const ROLE_DESCRIPTIONS: Record<CoreRoleId, string> = {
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

/** Rôle de base d'un rôle (un sous-rôle renvoie son rôle parent). */
export function coreRole(r: RoleId): CoreRoleId | undefined {
  if (isSubRole(r)) return SUBS[r]?.parent;
  return r as CoreRoleId;
}
export const isSubRole = (r: RoleId | string | undefined): r is `sr-${string}` => typeof r === "string" && r.startsWith("sr-");
/** Rôles de base qui peuvent recevoir des sous-rôles (pas le DG, l'éditeur ni le confrère externe). */
export const SUBROLE_PARENTS: CoreRoleId[] = ["associe", "gerant", "vet_consultant", "vet", "accueil", "comptabilite", "assistant", "assistant_comptable", "consultant_tech", "comptable", "stagiaire"];

type Perms = Partial<Record<ModuleId, string>>; // lettres : r f c u v d e a

/** Ordre d'affichage et d'enregistrement des lettres de droits (f = voir les chiffres). */
export const LETTER_ORDER = "rfcuvdea";
const ALL = LETTER_ORDER;

/**
 * Modules où le droit « Chiffres » a un effet. Sans lui, la personne travaille dans le module (entrer du stock, faire un devis,
 * encaisser) sans voir les chiffres du cabinet : ventes des autres, totaux, coûts d'achat, marges, valeur du stock, soldes.
 */
export const FIGURE_MODULES: Partial<Record<ModuleId, string>> = {
  dashboard: "Recettes du jour, chiffre d'affaires, paiements reçus, soldes et graphiques financiers de l'accueil.",
  clients: "Total facturé, réglé et dû sur la fiche client.",
  stock: "Coût d'achat, marge, valeur du stock, valeur des entrées et des écarts d'inventaire, gains du reconditionnement, comparateur.",
  achats: "Montants des commandes et des réceptions, dettes fournisseurs, volume d'achat, prévisions.",
  facturation: "Factures, devis et avoirs des autres, encours et retards : la personne ne voit que les documents qu'elle a faits.",
  finances: "Soldes des caisses et comptes, recettes, banque, crédits, créances : la personne ne voit que ses encaissements et ses dépenses.",
  rapports: "Tous les rapports (marges, recettes, statistiques).",
};

const MATRIX: Record<CoreRoleId, Perms> = {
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

export const ROLE_BASE: Partial<Record<CoreRoleId, RoleBase>> = {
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
export function baseRole(r: RoleId): CoreRoleId;
export function baseRole(r: RoleId | null | undefined): CoreRoleId | undefined;
export function baseRole(r: RoleId | null | undefined): CoreRoleId | undefined {
  const core = r ? coreRole(r) : undefined;
  return core ? ((ROLE_BASE[core]?.base[0] as CoreRoleId | undefined) ?? core) : undefined;
}

/** Le rôle peut-il réaliser l'action `what`, réservée par un service aux rôles `roles` ? */
export function roleAllows(role: RoleId, roles: readonly RoleId[], what: string): boolean {
  if (roles.includes(role)) return true;
  // Sous-rôle : il suit exactement les règles de son rôle de base (seuls ses droits par module diffèrent).
  const core = coreRole(role);
  if (!core) return false;
  if (core !== role && roles.includes(core)) return true;
  const m = ROLE_BASE[core];
  if (!m || m.deny?.includes(what)) return false;
  if (!m.validate && isValidationAction(what)) return false;
  return m.base.some((b) => roles.includes(b)) || !!m.extra?.includes(what);
}

/** Le rôle appartient-il (directement ou par son rôle de base) à l'un des rôles listés ? */
export const roleIsOneOf = (role: RoleId | undefined, roles: readonly RoleId[]) => {
  const core = role ? coreRole(role) : undefined;
  return !!role && !!core && (roles.includes(role) || roles.includes(core) || !!ROLE_BASE[core]?.base.some((b) => roles.includes(b)));
};

/**
 * Droit « Chiffres » par défaut : partout où le rôle lit un module chiffré, sauf pour les rôles d'exécution
 * (assistant, stagiaire, technicien) et le confrère externe, qui travaillent sans voir les chiffres du cabinet.
 */
const NO_FIGURES: CoreRoleId[] = ["assistant", "stagiaire", "consultant_tech", "confrere"];
for (const r of Object.keys(MATRIX) as CoreRoleId[]) {
  if (r === "dg" || r === "editeur" || NO_FIGURES.includes(r)) continue;
  for (const m of Object.keys(MATRIX[r]) as ModuleId[]) {
    const l = MATRIX[r][m]!;
    if (FIGURE_MODULES[m] && l.includes("r") && !l.includes("f")) MATRIX[r][m] = sortLetters(l + "f");
  }
}

export function sortLetters(l: string): string {
  return LETTER_ORDER.split("").filter((c) => l.includes(c)).join("");
}

const LETTER: Record<PermAction, string> = {
  read: "r",
  figures: "f",
  create: "c",
  update: "u",
  validate: "v",
  delete: "d",
  export: "e",
  admin: "a",
};

/* Réglages du DG (paramètres) appliqués par-dessus la matrice par défaut. */
let OVERRIDES: Partial<Record<RoleId, Perms>> = {};
let LABELS: Partial<Record<RoleId, { label?: string; description?: string }>> = {};
let SUBS: Record<string, SubRole> = {};
let HIDDEN: Partial<Record<RoleId, string[]>> = {};
let CURRENT: RoleId | undefined;
export function applyRoleSettings(perms?: Partial<Record<RoleId, Partial<Record<string, string>>>>, labels?: Partial<Record<RoleId, { label?: string; description?: string }>>, subRoles?: SubRole[], hiddenPages?: Partial<Record<RoleId, string[]>>, currentRole?: RoleId) {
  OVERRIDES = (perms ?? {}) as Partial<Record<RoleId, Perms>>;
  LABELS = labels ?? {};
  SUBS = Object.fromEntries((subRoles ?? []).map((s) => [s.id, s]));
  HIDDEN = hiddenPages ?? {};
  CURRENT = currentRole;
}

/**
 * Exécute `fn` avec les réglages de droits de CET état (droits modifiés par le DG, sous-rôles, pages masquées), puis
 * restaure les précédents. Indispensable côté serveur : les services (requireRole → roleAllows → sous-rôles) et le
 * filtrage par rôle s'appuient sur ces réglages, et le serveur n'a pas de « personne connectée » globale.
 * Synchrone par construction : aucun await entre la mise en place et la restauration.
 */
export function withRoleSettings<T>(
  settings: { permissions?: Partial<Record<RoleId, Partial<Record<string, string>>>>; roleLabels?: Partial<Record<RoleId, { label?: string; description?: string }>>; subRoles?: SubRole[]; hiddenPages?: Partial<Record<RoleId, string[]>> } | undefined,
  fn: () => T,
): T {
  const prev = { o: OVERRIDES, l: LABELS, s: SUBS, h: HIDDEN };
  OVERRIDES = (settings?.permissions ?? {}) as Partial<Record<RoleId, Perms>>;
  LABELS = settings?.roleLabels ?? {};
  SUBS = Object.fromEntries((settings?.subRoles ?? []).map((x) => [x.id, x]));
  HIDDEN = settings?.hiddenPages ?? {};
  try {
    return fn();
  } finally {
    OVERRIDES = prev.o;
    LABELS = prev.l;
    SUBS = prev.s;
    HIDDEN = prev.h;
  }
}

/** Rôle de la personne connectée (pour masquer les sous-modules sans repasser le rôle partout). */
export const currentRole = () => CURRENT;

/**
 * Pages (sous-modules du menu) masquées pour un rôle. Le DG voit tout. Un sous-rôle sans réglage propre
 * reprend les pages masquées de son rôle parent.
 */
export function hiddenPages(role: RoleId | undefined): string[] {
  if (!role || role === "dg") return [];
  const own = HIDDEN[role];
  if (own) return own;
  const parent = isSubRole(role) ? SUBS[role]?.parent : undefined;
  return parent ? (HIDDEN[parent] ?? []) : [];
}

/** Sous-rôles connus (dans l'ordre de création). */
export const subRoles = (): SubRole[] => Object.values(SUBS);
export const subRole = (id: RoleId | string | undefined) => (id ? SUBS[id] : undefined);

/** Droits par défaut : la matrice de Cliva pour un rôle de base, les droits actuels du rôle parent pour un sous-rôle. */
export function defaultLetters(role: RoleId, module: ModuleId): string {
  if (isSubRole(role)) {
    const parent = SUBS[role]?.parent;
    return parent ? letters(parent, module) : "";
  }
  if (module === "encaissement") return can(role, "finances", "create") ? "rc" : "";
  return MATRIX[role as CoreRoleId]?.[module] ?? "";
}

/**
 * Lettres de droits d'un rôle sur un module — fonction PURE (réglages du DG et sous-rôles passés en paramètres).
 * Un sous-rôle part des droits de son rôle de base et le DG les ajuste, mais il ne peut JAMAIS dépasser son rôle de base :
 * le résultat est l'intersection de ses lettres et de celles du parent (aussi vrai côté serveur).
 */
export function resolveLetters(
  perms: Partial<Record<RoleId, Partial<Record<string, string>>>> | undefined,
  subs: Record<string, SubRole> | undefined,
  role: RoleId,
  module: ModuleId,
): string {
  // Cloison éditeur / clinique : l'éditeur ne voit que la plateforme, les cliniques jamais la console.
  if (module === "plateforme") return role === "editeur" ? ALL : "";
  if (role === "editeur") return "";
  // Le DG conserve tous les droits de la clinique.
  if (role === "dg") return ALL;
  const explicit = perms?.[role]?.[module];
  // « Encaisser une facture » (v106-2) : jamais enregistré dans les rôles de production, déduit de Caisse et finances / créer.
  const derived = () => (module === "encaissement" && resolveLetters(perms, subs, role, "finances").includes("c") ? "rc" : "");
  if (isSubRole(role)) {
    // Sous-rôle inconnu (supprimé) : aucun droit.
    const parent = subs?.[role]?.parent;
    if (!parent) return "";
    const cap = resolveLetters(perms, subs, parent, module);
    const own = explicit ?? (module === "encaissement" ? derived() : cap);
    return LETTER_ORDER.split("").filter((c) => own.includes(c) && cap.includes(c)).join("");
  }
  return explicit ?? (module === "encaissement" ? derived() : (MATRIX[role]?.[module] ?? ""));
}

export function letters(role: RoleId, module: ModuleId): string {
  return resolveLetters(OVERRIDES, SUBS, role, module);
}

const allows = (l: string, module: ModuleId, action: PermAction) =>
  // « Chiffres » n'existe que pour les modules chiffrés : ailleurs, lire suffit.
  action === "figures" && !FIGURE_MODULES[module] ? l.includes("r") : l.includes(LETTER[action]);

export function can(role: RoleId | undefined, module: ModuleId, action: PermAction = "read"): boolean {
  if (!role) return false;
  return allows(letters(role, module), module, action);
}

/**
 * Version PURE de can() : mêmes règles (cloison éditeur/clinique, admin DG
 * inviolable, réglages du DG par-dessus la matrice, droit « Chiffres », plafond
 * des sous-rôles), mais sans AUCUN état de module — le serveur l'appelle avec
 * db.settings.permissions et db.settings.subRoles.
 */
export function canWith(
  settingsPermissions: Partial<Record<RoleId, Partial<Record<string, string>>>> | undefined,
  roleId: RoleId | undefined,
  module: ModuleId,
  action: PermAction = "read",
  subRoleList?: readonly SubRole[],
): boolean {
  if (!roleId) return false;
  const subs = subRoleList ? Object.fromEntries(subRoleList.map((x) => [x.id, x])) : undefined;
  return allows(resolveLetters(settingsPermissions, subs, roleId, module), module, action);
}

export const ACTION_LETTER = LETTER;

export function rolePermissions(role: RoleId): Perms {
  return Object.fromEntries((Object.keys(MODULE_LABELS) as ModuleId[]).map((m) => [m, letters(role, m)])) as Perms;
}

export function roleLabel(r: RoleId | undefined): string {
  if (!r) return "";
  if (isSubRole(r)) return SUBS[r]?.label || "Sous-rôle supprimé";
  return LABELS[r]?.label || ROLE_LABELS[r as CoreRoleId] || r;
}
export function roleDescription(r: RoleId): string {
  if (isSubRole(r)) return SUBS[r]?.description ?? "";
  return LABELS[r]?.description || ROLE_DESCRIPTIONS[r as CoreRoleId];
}

/** Le rôle (ou son rôle parent, ou son rôle de référence) figure-t-il dans la liste ? */
export function roleIn(role: RoleId | undefined, list: readonly RoleId[]): boolean {
  if (!role) return false;
  const core = coreRole(role);
  return list.includes(role) || (!!core && list.includes(core)) || list.includes(baseRole(role));
}

/** Rôles autorisés à valider un acte clinique. */
export const CLINICAL_VALIDATORS: RoleId[] = ["dg", "vet", "vet_consultant"];
/** Profils qui voient et gèrent les pré-inscriptions du portail public (liens, demandes PRE-…). */
export const INTAKE_ROLES: RoleId[] = ["dg", "vet", "assistant", "accueil", "vet_consultant"];
/** Rôles pouvant être désignés vétérinaire responsable. */
export const RESPONSIBLE_VET_ROLES: RoleId[] = ["dg", "vet", "vet_consultant"];
