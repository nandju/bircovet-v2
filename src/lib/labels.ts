/** Libellés métier (fr) et couleurs de badge associées aux statuts. */

export type Tone = "primary" | "success" | "error" | "warning" | "info" | "light" | "dark";
export type LabelMap = Record<string, { label: string; tone: Tone }>;

const m = (o: Record<string, [string, Tone]>): LabelMap =>
  Object.fromEntries(Object.entries(o).map(([k, [label, tone]]) => [k, { label, tone }]));

export const STATUS = {
  client: m({ actif: ["Actif", "success"], archive: ["Archivé", "light"] }),
  clientType: m({ particulier: ["Particulier", "info"], entreprise: ["Entreprise", "primary"] }),
  segment: m({
    standard: ["Standard", "light"],
    premium: ["Premium", "primary"],
    eleveur: ["Éleveur", "success"],
    professionnel: ["Professionnel", "info"],
  }),
  vital: m({ vivant: ["Vivant", "success"], decede: ["Décédé", "dark"] }),
  sex: m({
    male: ["Mâle", "info"],
    femelle: ["Femelle", "primary"],
    male_castre: ["Mâle castré", "info"],
    femelle_sterilisee: ["Femelle stérilisée", "primary"],
    inconnu: ["Inconnu", "light"],
  }),
  farm: m({ actif: ["Active", "success"], inactif: ["Inactive", "light"], suspendu: ["Suspendue", "warning"] }),
  farmType: m({
    avicole: ["Avicole", "warning"],
    bovin: ["Bovin", "primary"],
    porcin: ["Porcin", "error"],
    ovin_caprin: ["Ovin / caprin", "info"],
    piscicole: ["Piscicole", "info"],
    mixte: ["Mixte", "light"],
  }),
  appointment: m({
    demande: ["À valider", "warning"],
    planifie: ["Planifié", "info"],
    confirme: ["Confirmé", "primary"],
    honore: ["Honoré", "success"],
    annule: ["Annulé", "error"],
    absent: ["Absent", "warning"],
  }),
  queue: m({
    attendu: ["Attendu", "light"],
    arrive: ["Arrivé", "info"],
    regle: ["Consultation réglée", "primary"],
    en_consultation: ["En consultation", "warning"],
    termine: ["Terminé", "success"],
    annule: ["Annulé", "error"],
  }),
  clinical: m({
    brouillon: ["Brouillon", "light"],
    a_valider: ["En attente de validation", "warning"],
    valide: ["Validé", "success"],
  }),
  financial: m({
    non_regle: ["Non réglé", "error"],
    regle_avance: ["Réglé d'avance", "success"],
    exception_demandee: ["Exception demandée", "warning"],
    exception_approuvee: ["Exception DG approuvée", "info"],
    facture: ["Facturé", "primary"],
  }),
  prescription: m({
    brouillon: ["Brouillon", "light"],
    a_valider: ["À valider", "warning"],
    validee: ["Validée", "info"],
    partiellement_delivree: ["Partiellement délivrée", "warning"],
    delivree: ["Délivrée", "success"],
    annulee: ["Annulée", "error"],
  }),
  hospitalization: m({
    en_cours: ["Séjour en cours", "warning"],
    sortie_medicale: ["Sortie médicale", "info"],
    cloture: ["Clôturé", "success"],
  }),
  mission: m({
    brouillon: ["Brouillon", "light"],
    planifiee: ["Planifiée", "info"],
    en_cours: ["En cours", "warning"],
    terminee: ["Terminée", "success"],
    annulee: ["Annulée", "error"],
  }),
  lot: m({
    disponible: ["Disponible", "success"],
    reserve: ["Réservé", "info"],
    quarantaine: ["En quarantaine", "warning"],
    perime: ["Périmé", "error"],
  }),
  product: m({ actif: ["Actif", "success"], inactif: ["Inactif", "light"] }),
  category: m({
    medicament: ["Médicament", "primary"],
    vaccin: ["Vaccin", "info"],
    antiparasitaire: ["Antiparasitaire", "warning"],
    consommable: ["Consommable", "light"],
    aliment: ["Aliment", "success"],
    complement: ["Complément alimentaire", "info"],
    aliment_physiologique: ["Aliment physiologique (croissance, gestation, sénior…)", "success"],
    aliment_entretien: ["Aliment d'entretien", "success"],
    aliment_dietetique: ["Aliment diététique (régime, convalescence)", "success"],
    cmv: ["CMV (complexe minéral-vitaminé)", "warning"],
    materiel: ["Matériel", "dark"],
  }),
  movement: m({
    reception: ["Réception", "success"],
    delivrance: ["Délivrance", "primary"],
    administration: ["Administration", "primary"],
    transfert_sortie: ["Transfert sortant", "info"],
    transfert_entree: ["Transfert entrant", "info"],
    mission_sortie: ["Sortie mission", "info"],
    mission_retour: ["Retour mission", "success"],
    perte: ["Perte", "error"],
    retour_fournisseur: ["Retour fournisseur", "warning"],
    correction: ["Correction", "warning"],
    inventaire: ["Écart d'inventaire", "warning"],
    reconditionnement_sortie: ["Ouvert pour le détail", "info"],
    reconditionnement_entree: ["Mis au détail", "success"],
    stock_initial: ["Entrée directe", "success"],
    trousse_sortie: ["Vers trousse", "info"],
    trousse_retour: ["Retour de trousse", "success"],
  }),
  correction: m({ proposee: ["Proposée", "warning"], validee: ["Validée", "success"], rejetee: ["Rejetée", "error"] }),
  inventory: m({ en_cours: ["En cours", "info"], propose: ["Écarts proposés", "warning"], valide: ["Validé", "success"] }),
  supplier: m({ actif: ["Actif", "success"], inactif: ["Inactif", "light"] }),
  po: m({
    brouillon: ["Brouillon", "light"],
    envoyee: ["Commande envoyée (simulée)", "info"],
    partiellement_recue: ["Partiellement reçue", "warning"],
    recue: ["Reçue", "success"],
    cloturee: ["Clôturée", "dark"],
    annulee: ["Annulée", "error"],
  }),
  reception: m({ proposee: ["Proposée", "warning"], validee: ["Validée", "success"], rejetee: ["Rejetée", "error"] }),
  quote: m({
    brouillon: ["Brouillon", "light"],
    envoye: ["Envoyé (simulé)", "info"],
    accepte: ["Accepté", "success"],
    refuse: ["Refusé", "error"],
    converti: ["Converti en facture", "primary"],
  }),
  invoice: m({
    brouillon: ["Brouillon", "light"],
    a_valider: ["À valider", "warning"],
    validee: ["Validée", "info"],
    partiellement_payee: ["Partiellement payée", "warning"],
    payee: ["Payée", "success"],
    en_retard: ["En retard", "error"],
    annulee: ["Annulée", "dark"],
    ancien: ["Ancien dossier · hors comptabilité", "light"],
  }),
  paymentMethod: m({
    especes: ["Espèces", "success"],
    mobile_money: ["Mobile Money (simulé)", "warning"],
    carte: ["Carte (simulée)", "info"],
    virement: ["Virement (simulé)", "primary"],
    cheque: ["Chèque", "light"],
  }),
  paymentKind: m({
    reglement: ["Règlement", "success"],
    acompte: ["Acompte", "info"],
    ancienne_creance: ["Ancienne créance", "warning"],
  }),
  account: m({ caisse: ["Caisse", "success"], banque: ["Banque", "primary"], mobile_money: ["Mobile Money", "warning"], avance: ["Caisse de dépenses", "info"] }),
  expense: m({ en_attente: ["En attente de validation", "warning"], approuvee: ["Approuvée", "success"], rejetee: ["Rejetée", "error"], ancien: ["Avant Cliva · hors caisse", "light"] }),
  credit: m({ en_attente: ["En attente DG", "warning"], approuve: ["Approuvé", "success"], refuse: ["Refusé", "error"] }),
  task: m({ a_faire: ["À faire", "light"], en_cours: ["En cours", "info"], en_attente: ["En attente", "warning"], termine: ["Terminé", "success"] }),
  priority: m({ basse: ["Basse", "light"], normale: ["Normale", "info"], haute: ["Haute", "warning"], urgente: ["Urgente", "error"] }),
  taskCategory: m({
    rappel: ["Rappel client", "info"],
    impaye: ["Suivi d'impayé", "error"],
    suivi_consultation: ["Suivi consultation", "primary"],
    suivi_hospitalisation: ["Suivi hospitalisation", "warning"],
    relance_inactif: ["Client inactif", "light"],
    suivi_client: ["Suivi client", "primary"],
    prospect: ["Prospect", "info"],
    administratif: ["Administratif", "dark"],
    equipe: ["Tâche d'équipe", "primary"],
    document: ["Document à produire", "info"],
  }),
  session: m({
    planifiee: ["Planifiée", "info"],
    ouverte: ["Inscriptions ouvertes", "success"],
    complete: ["Complète", "warning"],
    terminee: ["Terminée", "dark"],
    annulee: ["Annulée", "error"],
  }),
  docCategory: m({
    rapport: ["Rapport", "primary"],
    analyse: ["Analyse", "info"],
    radiographie: ["Radiographie", "dark"],
    compte_rendu: ["Compte rendu", "success"],
    consentement: ["Consentement", "warning"],
    ordonnance: ["Ordonnance", "primary"],
    administratif: ["Administratif", "light"],
  }),
  doc: m({ actif: ["Actif", "success"], archive: ["Archivé", "light"] }),
  missionCategory: m({
    exploitation: ["Exploitation / ferme", "primary"],
    domicile: ["Intervention à domicile", "info"],
    interne: ["Mission interne", "light"],
    urgence: ["Urgence", "error"],
    hors_horaires: ["Clinique hors horaires", "warning"],
  }),
  serviceType: m({
    intervention: ["Intervention", "primary"],
    consultance: ["Consultance", "info"],
    formation_fdfp: ["Formation (FDFP)", "success"],
    insemination: ["Insémination artificielle", "warning"],
    autre: ["Autre prestation", "light"],
  }),
  examType: m({
    radiographie: ["Radiographie", "dark"],
    echographie: ["Échographie", "info"],
    biochimie: ["Biochimie", "primary"],
    hematologie: ["Hématologie", "error"],
    endoscopie: ["Endoscopie", "warning"],
    cytologie: ["Cytologie", "success"],
    autre: ["Autre examen", "light"],
  }),
  consignment: m({
    en_depot: ["En dépôt (pharmacie)", "info"],
    en_tresorerie: ["En trésorerie", "primary"],
    a_credit: ["À crédit", "warning"],
    solde: ["Soldé", "success"],
    retourne: ["Retourné", "light"],
  }),
  fne: m({
    fne: ["FNE (informatif)", "primary"],
    hors_fne: ["Hors FNE", "light"],
    non_renseigne: ["FNE non renseigné", "light"],
  }),
  licence: m({ payee: ["Payée", "success"], en_attente: ["En attente", "warning"], en_retard: ["En retard", "error"] }),
  news: m({
    sante_animale: ["Santé animale", "error"],
    pharmacie_vet: ["Pharmacie vétérinaire", "primary"],
    elevage: ["Élevage", "success"],
    reglementation: ["Réglementation", "warning"],
  }),
  sync: m({ synchronise: ["Synchronisé", "success"], en_attente: ["En attente de synchronisation", "warning"], conflit: ["Conflit", "error"] }),
  user: m({ true: ["Actif", "success"], false: ["Désactivé", "light"] }),
} satisfies Record<string, LabelMap>;

export type StatusKind = keyof typeof STATUS;

/* Libellés renommés dans les paramètres (ex. catégories de produits). */
let LABEL_OVERRIDES: Partial<Record<StatusKind, Record<string, string>>> = {};
export function applyLabelOverrides(o: Partial<Record<StatusKind, Record<string, string>>>) {
  LABEL_OVERRIDES = o;
}

export function labelOf(kind: StatusKind, value: string | undefined | null): string {
  if (value == null) return "—";
  return LABEL_OVERRIDES[kind]?.[value] || ((STATUS[kind] as LabelMap)[value]?.label ?? value);
}

/* Liste des catégories de produits définie par le DG (ordre et ajouts). */
let CATEGORY_LIST: string[] | null = null;
/** Catégories d'aliments et de compléments : fiche nutritionnelle, calcul de ration, conseils d'alimentation. */
export const FOOD_CATEGORIES = ["aliment", "aliment_physiologique", "aliment_entretien", "aliment_dietetique", "complement", "cmv"];

export function applyCategoryList(list: string[] | undefined) {
  CATEGORY_LIST = list?.length ? list : null;
}

export function optionsOf(kind: StatusKind): { value: string; label: string }[] {
  if (kind === "category" && CATEGORY_LIST) return CATEGORY_LIST.map((value) => ({ value, label: labelOf("category", value) }));
  return Object.entries(STATUS[kind] as LabelMap).map(([value, v]) => ({ value, label: LABEL_OVERRIDES[kind]?.[value] || v.label }));
}

export const SPECIES = [
  "Chien",
  "Chat",
  "Bovin",
  "Ovin",
  "Caprin",
  "Porcin",
  "Volaille",
  "Oiseau",
  "Lapin",
  "Équidé",
  "NAC",
];
