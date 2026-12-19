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

/** Rôles de la clinique, dans l'ordre d'affichage. Identifiants techniques stables (les anciennes données restent valables). */
export const ROLE_LABELS: Record<CoreRoleId, string> = {
  dg: "Directeur général",
  associe: "Associé",
  gerant: "Gérant",
  vet_consultant: "Vétérinaire consultant",
  vet: "Vétérinaire",
  accueil: "Administration",
  comptabilite: "Comptabilité",
  assistant: "Assistant technique",
  assistant_comptable: "Assistant comptable",
  consultant_technicien: "Consultant technicien",
  comptable: "Consultant comptable",
  stagiaire: "Stagiaire",
  confrere: "Confrère référent",
  editeur: "Éditeur Cliva",
};

export const ROLE_DESCRIPTIONS: Record<CoreRoleId, string> = {
  dg: "Direction : tous les modules, validations, administration et données confidentielles (salaires).",
  associe: "Suivi de l'activité et des résultats : tableaux de bord, rapports, finances et facturation en lecture et export. Ne modifie rien.",
  gerant: "Gestion courante : agenda, clients, stock, achats, facturation, caisse et équipe au quotidien. Les validations réservées et les salaires restent au DG.",
  vet_consultant: "Vétérinaire extérieur ou à temps partiel : consultations, prescriptions, hospitalisations et dossiers des animaux qu'il suit ; facture ses actes.",
  vet: "Dossiers cliniques, consultations, prescriptions, hospitalisations et documents autorisés.",
  accueil: "Accueil et secrétariat : rendez-vous, clients, file d'attente, caisse, préparation du stock et documents.",
  comptabilite: "Comptable de la clinique : facturation, encaissements, dépenses, banque, achats et rapports (hors salaires).",
  assistant: "Tâches attribuées, soins autorisés, missions terrain et opérations de stock permises.",
  assistant_comptable: "Saisie comptable : factures, encaissements, dépenses et pièces d'achat, sans validation.",
  consultant_technicien: "Technicien extérieur : missions terrain, élevages et interventions qui lui sont confiées.",
  comptable: "Cabinet comptable extérieur : lecture des données financières et exports prévus (hors salaires).",
  stagiaire: "Apprentissage : consultation des dossiers, de l'agenda et des protocoles, sans modification ; tâches qui lui sont confiées.",
  confrere: "Consultation des seuls dossiers et documents explicitement partagés.",
  editeur: "Console de la plateforme : cliniques clientes, licences, statistiques d'usage anonymisées et campagnes publicitaires. Aucun accès aux données des cliniques.",
};

/**
 * Rôle de référence pour les règles écrites dans les opérations (« réservé au vétérinaire », « accueil ou DG »…) :
 * un vétérinaire consultant suit les règles d'un vétérinaire, un gérant celles de l'administration, etc.
 * Les droits module par module, eux, viennent de la matrice ci-dessous (modifiable par le DG).
 */
const ROLE_BASE: Partial<Record<CoreRoleId, CoreRoleId>> = {
  associe: "comptable",
  gerant: "accueil",
  vet_consultant: "vet",
  comptabilite: "comptable",
  assistant_comptable: "comptable",
  consultant_technicien: "assistant",
  stagiaire: "assistant",
};
export function baseRole(r: RoleId): CoreRoleId;
export function baseRole(r: RoleId | null | undefined): CoreRoleId | undefined;
export function baseRole(r: RoleId | null | undefined): CoreRoleId | undefined {
  if (!r) return undefined;
  const core = coreRole(r);
  return core ? (ROLE_BASE[core] ?? core) : undefined;
}

/** Rôle de base d'un rôle (un sous-rôle renvoie son rôle parent). */
export function coreRole(r: RoleId): CoreRoleId | undefined {
  if (isSubRole(r)) return SUBS[r]?.parent;
  return r as CoreRoleId;
}
export const isSubRole = (r: RoleId | string | undefined): r is `sr-${string}` => typeof r === "string" && r.startsWith("sr-");
/** Rôles de base qui peuvent recevoir des sous-rôles (pas le DG, l'éditeur ni le confrère externe). */
export const SUBROLE_PARENTS: CoreRoleId[] = ["associe", "gerant", "vet_consultant", "vet", "accueil", "comptabilite", "assistant", "assistant_comptable", "consultant_technicien", "comptable", "stagiaire"];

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
    facturation: "rcv",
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
    consultations: "rc",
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
  associe: {
    dashboard: "r",
    clients: "r",
    facturation: "re",
    finances: "re",
    achats: "r",
    rapports: "re",
    documents: "r",
  },
  gerant: {
    dashboard: "r",
    agenda: "rcue",
    clients: "rcue",
    patients: "rcu",
    exploitations: "rcu",
    consultations: "r",
    prescriptions: "ru",
    hospitalisation: "r",
    missions: "rcu",
    stock: "rcuve",
    achats: "rcuv",
    facturation: "rcue",
    finances: "rcue",
    relation: "rcu",
    formations: "rcu",
    documents: "rcue",
    rapports: "re",
    ia: "rc",
  },
  vet_consultant: {
    dashboard: "r",
    agenda: "rcu",
    clients: "r",
    patients: "rcu",
    exploitations: "ru",
    consultations: "rcuv",
    prescriptions: "rcuv",
    hospitalisation: "rcu",
    missions: "ru",
    stock: "r",
    facturation: "rc",
    documents: "rc",
    ia: "rc",
  },
  comptabilite: {
    dashboard: "r",
    clients: "r",
    facturation: "rcue",
    finances: "rcue",
    achats: "rcu",
    rapports: "re",
    documents: "rc",
    ia: "rc",
  },
  assistant_comptable: {
    dashboard: "r",
    clients: "r",
    facturation: "rc",
    finances: "rc",
    achats: "rc",
    documents: "rc",
  },
  consultant_technicien: {
    dashboard: "r",
    agenda: "r",
    patients: "r",
    exploitations: "ru",
    missions: "ru",
    stock: "r",
    documents: "rc",
    ia: "rc",
  },
  stagiaire: {
    dashboard: "r",
    agenda: "r",
    patients: "r",
    exploitations: "r",
    consultations: "r",
    hospitalisation: "r",
    stock: "r",
    formations: "r",
    documents: "r",
    ia: "rc",
  },
};

/**
 * Droit « Chiffres » par défaut : partout où le rôle lit un module chiffré, sauf pour les rôles d'exécution
 * (assistant, stagiaire, technicien) et le confrère externe, qui travaillent sans voir les chiffres du cabinet.
 */
const NO_FIGURES: CoreRoleId[] = ["assistant", "stagiaire", "consultant_technicien", "confrere"];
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

export function letters(role: RoleId, module: ModuleId): string {
  // Cloison éditeur / clinique : l'éditeur ne voit que la plateforme, les cliniques jamais la console.
  if (module === "plateforme") return role === "editeur" ? ALL : "";
  if (role === "editeur") return "";
  // Le DG conserve tous les droits de la clinique.
  if (role === "dg") return ALL;
  // Sous-rôle inconnu (supprimé) : aucun droit.
  if (isSubRole(role) && !SUBS[role]) return "";
  return OVERRIDES[role]?.[module] ?? defaultLetters(role, module);
}

export function can(role: RoleId | undefined, module: ModuleId, action: PermAction = "read"): boolean {
  if (!role) return false;
  const l = letters(role, module);
  // « Chiffres » n'existe que pour les modules chiffrés : ailleurs, lire suffit.
  if (action === "figures" && !FIGURE_MODULES[module]) return l.includes("r");
  return l.includes(LETTER[action]);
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
/** Rôles pouvant être désignés vétérinaire responsable. */
export const RESPONSIBLE_VET_ROLES: RoleId[] = ["dg", "vet", "vet_consultant"];
