/**
 * Cliva — modèle de données frontend (démonstration).
 * Ces types décrivent la forme des entités manipulées localement.
 * Ils sont conçus pour être remplacés/alignés sur les DTO du futur backend.
 */

export type ID = string;
export type ISODate = string; // "2026-10-11" ou ISO complet

/** Rôles de base de Cliva. */
export type CoreRoleId =
  | "editeur"
  | "dg"
  | "associe"
  | "gerant"
  | "vet_consultant"
  | "vet"
  | "accueil"
  | "comptabilite"
  | "assistant"
  | "assistant_comptable"
  | "consultant_tech"
  | "comptable"
  | "stagiaire"
  | "confrere";

/** Rôle d'un membre : un rôle de base ou un sous-rôle créé par le DG (« sr-… »). */
export type RoleId = CoreRoleId | `sr-${string}`;

/** Sous-rôle : un rôle de base dont le DG a ajusté les droits (ex. « Assistant pharmacie »). */
export interface SubRole {
  id: `sr-${string}`;
  parent: CoreRoleId;
  label: string;
  description: string;
  createdAt: ISODate;
  createdById: ID;
}

export type SyncStatus = "synchronise" | "en_attente" | "conflit";

export interface EntityRef {
  lineId?: ID;
  kind:
    | "client"
    | "patient"
    | "consultation"
    | "hospitalisation"
    | "mission"
    | "exploitation"
    | "facture"
    | "formation"
    | "commande"
    | "reception"
    | "prescription"
    | "inventaire"
    | "correction"
    | "transfert"
    | "reconditionnement"
    | "trousse"
    | "autre";
  id: ID;
}

export interface Note {
  id: ID;
  text: string;
  authorId: ID;
  date: ISODate;
  syncStatus?: SyncStatus;
}

export interface User {
  id: ID;
  name: string;
  email: string;
  roleId: RoleId;
  establishmentId: ID;
  title: string;
  phone: string;
  active: boolean;
  createdAt: ISODate;
  demoPassword: string; // mot de passe de démonstration public (aucune valeur réelle)
  sharedPatientIds?: ID[]; // confrère référent : dossiers explicitement partagés
}

export interface Establishment {
  id: ID;
  name: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  slotMinutes: number;
  openingHours: string;
  active: boolean;
  resources: string[];
  locations: string[]; // emplacements de stockage
  cages: string[]; // emplacements d'hospitalisation
}

/* ---------------- Clients & patients ---------------- */

export type ClientType = "particulier" | "entreprise";
export type BirthPrecision = "jour" | "mois" | "annee" | "age";

/** Photo jointe (signe observé, exploitation…), compressée dans le navigateur. */
export interface AttachedPhoto {
  id: ID;
  dataUrl: string;
  caption?: string;
  at: ISODate;
}
export type ClientSegment = "standard" | "premium" | "eleveur" | "professionnel";

export interface ClientContact {
  id: ID;
  name: string;
  phone: string;
  relation: string;
}

export interface CommPrefs {
  sms: boolean;
  whatsapp: boolean;
  email: boolean;
  call: boolean;
}

export interface Client {
  id: ID;
  code: string;
  type: ClientType;
  /** Civilité (particulier) : « Bonjour Monsieur … » dans les messages. */
  civility?: "M." | "Mme" | "Mlle";
  /** v111 : profil montré par l'icône (éleveur, famille…). Le genre vient de la civilité. */
  icon?: import("./clientIcon").ClientIconKind;
  name: string;
  phoneCode: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  /** Lien Google Maps du domicile ou du lieu de rendez-vous. */
  mapsUrl?: string;
  contacts: ClientContact[];
  commPrefs: CommPrefs;
  segment: ClientSegment;
  /** v110 : classement interne donné par la clinique (1 à 5) et sa raison. */
  stars?: number;
  starNote?: string;
  payerName: string;
  payerTaxId: string;
  notes: Note[];
  status: "actif" | "archive";
  mergedIntoId?: ID;
  establishmentId: ID;
  createdAt: ISODate;
  lastActivityAt: ISODate;
  /** Fiche créée rapidement (nom + téléphone) : à compléter. */
  incomplete?: boolean;
  /** Dossier papier scanné avant Cliva (Google Drive…) : signalé en haut de la fiche. */
  archive?: { url: string; note?: string; before?: ISODate };
  /** Recommandant : qui a envoyé ce client (nom libre ou client existant). */
  referredBy?: string;
  referredByClientId?: ID;
  /** Comment le client nous a connus (bouche-à-oreille, réseaux, passage, labo…). */
  acquisition?: string;
  /** Compte générique « client de passage » de la pharmacie. */
  isWalkIn?: boolean;
  /** Client venu par une campagne (vaccination, déparasitage…). */
  campaignId?: ID;
}

export interface Vital {
  condition?:import("./condition").Condition;
  id: ID;
  date: ISODate;
  weightKg: number;
  temperature?: number;
  heartRate?: number;
  respRate?: number;
  /** Note d'état corporel sur 9. */
  bcs?: number;
  authorId: ID;
}

export interface Vaccination {
  id: ID;
  name: string;
  date: ISODate;
  nextDue?: ISODate;
  authorId: ID;
  lotRef?: string;
  /** Vaccin fait au cabinet : consultation d'origine et article du stock (la dose est sortie du stock). */
  consultationId?: ID;
  productId?: ID;
  /** v112 : rappel d'un soin administré (vermifuge, antiparasitaire…) ; identifiant du soin dans la consultation. */
  careId?: ID;
  /** v125 : rappel fermé (vaccin fait sous un autre nom, ou arrêté) ; « due » permet de le rétablir. */
  closedDue?: { due: ISODate; why: "fait" | "arret"; at: ISODate; byId: ID; reason?: string };
}

/** Vaccin fait pendant une consultation : sort du stock, s'inscrit au carnet, facturé, jamais sur l'ordonnance. */
export interface VaccineGiven {
  id: ID;
  productId: ID;
  /** Quantité en unité de stock (le plus souvent 1 dose). */
  qty: number;
  /** Lot choisi ; vide : le lot qui périme le premier. */
  lotId?: ID;
  nextDue?: ISODate;
  price: number;
  /** Sorties de stock faites (une fois l'enregistrement fait) et ligne du carnet créée. */
  draws?: { lotId: ID; qty: number; lotRef: string }[];
  vaccinationId?: ID;
}

export interface OwnerPeriod {
  clientId: ID;
  from: ISODate;
  to?: ISODate;
  reason: string;
}

export type ExamType =
  | "radiographie"
  | "echographie"
  | "biochimie"
  | "hematologie"
  | "endoscopie"
  | "cytologie"
  | "autre";

/** Examen complémentaire consigné dans le dossier patient. */
export interface PatientExam {
  id: ID;
  date: ISODate;
  type: ExamType;
  label: string;
  result: string;
  consultationId?: ID;
  /** Nom de fichier joint (contenu non persisté en démo). */
  fileName?: string;
  /** Images, PDF et liens du résultat (repris de la consultation). */
  files?: ExamFile[];
  authorId: ID;
}

export interface PatientPhoto {
  id: ID;
  /** Data URL de l'image (persistée en démo — petits fichiers uniquement). */
  dataUrl: string;
  caption: string;
  date: ISODate;
}

export interface Patient {
  withersCm?:number;
  setting?:"compagnie"|"rente";
  id: ID;
  code: string;
  name: string;
  /** Photo de profil (carré réduit, data URL) affichée en miniature partout. */
  avatar?: string;
  species: string;
  /** v100 : espèce précise d'un NAC ou d'un oiseau (perroquet, tortue, hérisson…). */
  nacKind?: string;
  /** v102 : icône choisie pour l'animal (sinon celle de son espèce). */
  icon?: string;
  breed: string;
  sex: "male" | "femelle" | "male_castre" | "femelle_sterilisee" | "inconnu";
  birthDate: ISODate;
  birthDateEstimated: boolean;
  /** Ce qui est connu de la naissance : le jour exact, le mois, l'année, ou un âge donné par le propriétaire. */
  birthPrecision?: BirthPrecision;
  /** Lien Google Maps du lieu où vit l'animal (domicile, élevage). */
  mapsUrl?: string;
  chip: string;
  passport: string;
  insurance: string;
  color: string;
  ownerId: ID;
  ownerHistory: OwnerPeriod[];
  allergies: string[];
  alerts: string[];
  vitalStatus: "vivant" | "decede";
  deathDate?: ISODate;
  deathReason?: string;
  vitals: Vital[];
  vaccinations: Vaccination[];
  notes: Note[];
  photos: PatientPhoto[];
  /** v99 : consentements signés sur papier (scan ou photo). */
  signedConsents?: SignedConsent[];
  exams: PatientExam[];
  archived: boolean;
  /** Enregistré rapidement : informations à compléter. */
  incomplete?: boolean;
  /** Dossier papier scanné avant Cliva (Google Drive…) : signalé en haut de la fiche. */
  archive?: { url: string; note?: string; before?: ISODate };
  /** Dernier mode de vie connu (repris de la dernière consultation qui l'a renseigné). */
  lifestyle?: Lifestyle & { updatedAt?: ISODate; consultationId?: ID };
  /** Le propriétaire accepte qu'on souhaite l'anniversaire de l'animal (message, offre). */
  birthdayWish?: boolean;
  /** Le propriétaire accepte que la photo de l'animal soit publiée sur les réseaux de la clinique. */
  socialConsent?: boolean;
  /** Petit d'une portée suivie : portée, mère, marque d'identification provisoire (collier, couleur). */
  litterId?: ID;
  motherId?: ID;
  /** v120 : père, quand il a un dossier. */
  fatherId?: ID;
  mark?: string;
  /** Examens de nouveau-né pris avec la portée (constantes propres à l'espèce). */
  youngExams?: YoungExam[];
  /** Suivi des chaleurs, saillies ou inséminations, diagnostic de gestation. */
  heats?: HeatRecord[];
  createdAt: ISODate;
}

export type ExamReportKind = "echographie" | "radiographie" | "autopsie" | "endoscopie" | "biologie" | "ecg" | "cytologie" | "autre";

/** Rapport d'examen complémentaire (échographie, radiographie, autopsie…) : images commentées, conclusion,
 *  ordonnance liée, conseils et suivi ; imprimé ou envoyé au propriétaire. */
export interface ExamReport {
  id: ID;
  code: string;
  patientId: ID;
  clientId: ID;
  consultationId?: ID;
  kind: ExamReportKind;
  title: string;
  date: ISODate;
  indication: string;
  technique?: string;
  findings: string;
  images: { id: ID; dataUrl: string; caption: string }[];
  conclusion: string;
  orderId?: ID;
  advice: AdviceNote[];
  followUp?: { date?: ISODate; text: string };
  vetId: ID;
  status: "brouillon" | "valide";
  authorId: ID;
  createdAt: ISODate;
  validatedAt?: ISODate;
}

/** Résultats d'analyses de sang (hématologie, biochimie) saisis depuis un bulletin de laboratoire ou un automate. */
export interface LabResult {
  id: ID;
  code: string;
  patientId: ID;
  clientId: ID;
  consultationId?: ID;
  date: ISODate;
  /** Laboratoire ou appareil (ex. « Labo de la clinique », « LANADA Bingerville »). */
  lab?: string;
  /** Valeurs telles qu'écrites sur le bulletin : nombre et unité choisie (vide = unité de référence de Cliva). */
  values: Record<string, { value: number; unit?: string }>;
  /** Intervalles donnés par le laboratoire (prioritaires sur le référentiel), dans l'unité de référence. */
  labRefs?: Record<string, [number, number]>;
  /** Photos du bulletin papier (réduites sur l'appareil). */
  photos: { id: ID; dataUrl: string; caption: string }[];
  comment?: string;
  authorId: ID;
  createdAt: ISODate;
}

/** Examen d'un nouveau-né pris avec sa portée : valeurs par paramètre (clés de lib/young.ts). */
export interface YoungExam {
  id: ID;
  date: ISODate;
  litterId: ID;
  values: Record<string, number | string>;
  authorId: ID;
}

/** Chaleurs observées d'une femelle, avec saillies ou IA et diagnostic de gestation. */
export interface HeatRecord {
  id: ID;
  /** Premier jour des chaleurs. */
  date: ISODate;
  endDate?: ISODate;
  signs: string[];
  /** Comment les chaleurs ont été repérées ou confirmées. */
  method: "observation" | "frottis" | "progesterone" | "detecteur" | "autre";
  /** Résultat du frottis ou du dosage, texte libre. */
  result?: string;
  matings: { id: ID; date: ISODate; /** v122 : heure (HH:MM), si elle est connue. */ time?: string; /** v123 : nombre de saillies ce jour-là (1 par défaut). */ count?: number; kind: "saillie" | "ia"; male?: string; maleId?: ID }[];
  pregnancy?: { date: ISODate; result: "gestante" | "vide" | "douteux"; method?: string };
  note?: string;
  authorId: ID;
  createdAt: ISODate;
}

/** Relevé du jour d'un lot de jeunes volailles (couvée, bande de démarrage). */
export interface BroodRecord {
  id: ID;
  date: ISODate;
  /** Morts du jour. */
  dead: number;
  cause?: string;
  /** Pesée d'échantillon : poids individuels (g), moyenne et homogénéité calculées. */
  sampleG?: number[];
  waterL?: number;
  feedKg?: number;
  /** Température relevée sous la source de chaleur (°C). */
  tempC?: number;
  signs?: string;
  authorId: ID;
  /** Exploitation : lot concerné. */
  lotId?: ID;
}

/** Portée de chiots ou de chatons, rattachée à la mère ; chaque petit a son dossier (nom provisoire). */
export interface Litter {
  id: ID;
  code: string;
  motherId: ID;
  birthDate: ISODate;
  /** Petits morts-nés. */
  stillborn: number;
  father?: string;
  fatherId?: ID;
  note?: string;
  status: "en_cours" | "sevree" | "close";
  createdAt: ISODate;
  createdById: ID;
  /** Volailles : suivi par lot (nombre d'éclos, relevés du jour), sans dossier par petit. */
  mode?: "individuel" | "lot";
  hatched?: number;
  records?: BroodRecord[];
}

/** v120 : petit noté pendant la mise bas. */
export interface ReproBirth { id: ID; at: ISODate; sex: "male" | "femelle" | "inconnu"; state: "vivant" | "faible" | "mort"; mark?: string; weightG?: number }
/** v120 : dossier de reproduction, de l'accouplement prévu au sevrage. Saillies et diagnostic restent dans les chaleurs (heatId). */
export interface ReproCase {
  id: ID;
  code: string;
  femaleId: ID;
  /** Mâle suivi à la clinique, ou nom libre d'un mâle extérieur. */
  maleId?: ID;
  maleName?: string;
  plannedOn?: ISODate;
  agreement?: { kind: "aucun" | "prix" | "petit" | "autre"; amount?: number; note?: string };
  checks?: Record<string, boolean>;
  heatId?: ID;
  /** Dosages de progestérone (ng/mL) et premier jour de hausse retenu par le vétérinaire. */
  prog?: { id: ID; date: ISODate; value: number }[];
  dayZero?: ISODate;
  /** Étapes faites : clé et date. */
  steps?: Record<string, ISODate>;
  expected?: number;
  /** v122 : accouplements suivants prévus (date et heure), avec leur rappel à l'agenda. */
  planned?: { id: ID; at: ISODate; kind: "saillie" | "ia"; eventId?: ID }[];
  labour?: { startedAt: ISODate; strongAt?: ISODate; endedAt?: ISODate; placentaAt?: ISODate; births: ReproBirth[] };
  litterId?: ID;
  note?: string;
  closed?: { at: ISODate; byId: ID; result: "termine" | "annule"; reason?: string };
  createdAt: ISODate;
  createdById: ID;
}

/* ---------------- Exploitations ---------------- */

export type FarmType =
  | "avicole"
  | "bovin"
  | "porcin"
  | "ovin_caprin"
  | "piscicole"
  | "mixte";

export interface FarmBuilding {
  id: ID;
  name: string;
  kind: string;
  capacity: number;
  /** Superficie au sol (m²), si renseignée. */
  area?: number;
  length?: number;
  width?: number;
  height?: number;
  notes?: string;
}

export interface FarmLot {
  id: ID;
  name: string;
  species: string;
  /** Catégorie zootechnique libre (poulets de chair, pondeuses, truies, lapereaux…). */
  category?: string;
  /** Âge ou tranche d'âge des effectifs (texte libre, ex. « 3–8 semaines »). */
  ageRange?: string;
  buildingId?: ID;
  startDate: ISODate;
  status: "actif" | "cloture";
}

export interface Headcount {
  id: ID;
  lotId: ID;
  date: ISODate;
  count: number;
  authorId: ID;
  source: "visite" | "mission" | "declaration";
}

export interface AnimalMovement {
  id: ID;
  lotId: ID;
  date: ISODate;
  type: "entree" | "sortie" | "mortalite" | "vente" | "transfert";
  count: number;
  note: string;
}

/** Intervention du cabinet sur l'exploitation (vaccination, traitement, prélèvement…). */
export interface FarmIntervention {
  roundToken?:ID;caseId?:ID;male?:number;female?:number;age?:string;group?:string;animalId?:ID;
  id: ID;
  date: ISODate;
  kind: "vaccination" | "traitement" | "deparasitage" | "prelevement" | "analyse" | "autopsie" | "conseil" | "autre";
  species: string;
  lotId?: ID;
  count: number;
  /** Produit ou molécule utilisé (texte libre ou produit du stock). */
  product?: string;
  productId?: ID;
  /** Problème / motif observé (ex. « coccidiose », « boiterie »). */
  problem?: string;
  /** Analyse de laboratoire / autopsie : laboratoire, examen, résultat, lien du compte rendu. */
  lab?: { reviewer?:ID; reviewedAt?:string; name?: string; test?: string; result?: string; status?: "envoye" | "resultat"; reportUrl?: string };
  note: string;
  byId: ID;
  missionId?: ID;
  /** Séance de vaccination : flacons sortis du stock (par lot) et doses ouvertes non utilisées. */
  stockOut?: { lotId?: ID; lotRef: string; qty: number }[];
  wastedDoses?: number;
  /** v104 : traitement par groupe (catégorie, nombre d'animaux, quantité par animal) et unité de la dose. */
  groups?: { label: string; count: number; dose: number; lotId?: ID }[];
  doseUnit?: string;
}

export type FarmReview = {
  previousId:string;
  checks:{key:string;status:"todo"|"partial"|"done";note:string}[];
  cases:{caseId:string;state:CareFollowUp["state"];note:string;next:string}[];
};
export interface FarmVisit {
  /** v139 : visite express, facturée d'abord, compte rendu complété ensuite. */
  express?: import("./farmExpress").FarmVisitExpress;
  lotId?:ID;
  minutes?:number;
  review?:FarmReview;
  fieldVisit?: {
    clinic:string; farmName:string; location:string; client:string; vet:string; team:string[];
    sections:Record<string,string>; photos:AttachedPhoto[]; taskIds:string[]; appointmentId?:string;
    orders:{code:string;subject:string;body:string;review:string}[];
  };
  examined?: number;
  teamIds?: ID[];
  roundId?: ID;
  id: ID;
  date: ISODate;
  vetId: ID;
  purpose: string;
  report: string;
  missionId?: ID;
}

/** Animal identifié d'un élevage (boucle, tatouage, nom). */
export interface FarmAnimal {
  id: ID;
  tag: string;
  name?: string;
  species: string;
  /** v133 : race (facultative), pour choisir la formule de poids. */
  breed?: string;
  sex?: "male" | "femelle";
  ageText?: string;
  lotId?: ID;
  /** v104 : catégorie dans le troupeau (femelle reproductrice, mâle reproducteur, jeune, engraissement…). */
  category?: HerdCategory;
  /** v104 : mère (n° de la femelle) pour les petits. */
  motherId?: ID;
  /** v104 : notes libres sur l'animal. */
  notes?: string;
  status: "present" | "vendu" | "mort";
  addedAt: ISODate;
  /** v99 : photo de l'animal, tatouage (texte et photo), date de naissance, mensurations datées. */
  photo?: string;
  tattoo?: string;
  tattooPhoto?: string;
  birthDate?: ISODate;
  measures?: FarmAnimalMeasure[];
}

export type HerdCategory = "reproductrice" | "reproducteur" | "jeune" | "engraissement" | "autre";

/** v104 : note datée d'une exploitation (observation, consigne, rappel), liée si besoin à un lot ou un animal. */
export interface FarmNote {
  id: ID;
  date: ISODate;
  text: string;
  byId: ID;
  lotId?: ID;
  animalId?: ID;
}

export interface FarmAnimalMeasure {
  condition?:import("./condition").Condition;
  id: ID;
  date: ISODate;
  /** Poids pesé à la bascule, s'il y en a un. */
  weightKg?: number;
  /** Poids estimé par les mensurations (barymétrie). */
  estimatedKg?: number;
  /** v133 : formule retenue (avec la correction d'état, s'il y en a une) et état corporel choisi. */
  estimateMethod?: string;
  bodyState?: import("./breedWeight").BodyState;
  chestCm?: number;
  lengthCm?: number;
  /** Hauteur au garrot. */
  heightCm?: number;
  note?: string;
  byId: ID;
}

/** v100 : relevé périodique d'un lot ou d'un animal (aliment, eau, poids), saisi au cabinet ou transmis par l'éleveur. */
export interface FeedLog {
  recipient?:{species:string;lotId?:string;animalId?:string;category?:string;sex?:string};
  id: ID;
  farmId?: ID;
  lotId?: ID;
  patientId?: ID;
  /** Nom du lot ou de l'animal suivi (libre quand il n'est ni un lot ni un patient). */
  subject: string;
  species: string;
  date: ISODate;
  headcount?: number;
  /** Aliment distribué ce jour-là pour tout le lot, kg. */
  feedKg?: number;
  /** Eau bue ce jour-là pour tout le lot, litres. */
  waterL?: number;
  /** Poids moyen des animaux, kg. */
  avgWeightKg?: number;
  morts?: number;
  note?: string;
  byId: ID;
  at: string;
}

export interface HerdWeighingGroup {
  condition?:import("./condition").Condition;
  label: string;
  count: number;
  /** Poids pesés ou estimés d'un échantillon, kg. */
  sample: number[];
}

/** v100 : pesée du cheptel par catégorie (jeunes, croissance, femelles, mâles), extrapolée à l'effectif. */
export interface HerdWeighing {
  id: ID;
  farmId?: ID;
  species: string;
  date: ISODate;
  groups: HerdWeighingGroup[];
  note?: string;
  byId: ID;
  at: string;
}

export type ReproResult = "gestante" | "vide" | "avortement" | "non_controlee";

export interface ReproFemale {
  id: ID;
  label: string;
  animalId?: ID;
  /** Dates d'insémination ou de saillie. */
  services: ISODate[];
  /** v123 : nombre de saillies par date (1 par défaut). */
  serviceCounts?: Record<string, number>;
  /** Vue en chaleur (oui / non) au moment prévu. */
  heatSeen?: boolean;
  result?: ReproResult;
  resultDate?: ISODate;
  /** Mise bas : date, nés vivants, nés morts. */
  birthDate?: ISODate;
  bornAlive?: number;
  bornDead?: number;
  note?: string;
}

/** v100 : lot de femelles synchronisées ou mises à la reproduction ensemble. */
export interface ReproBatch {
  id: ID;
  farmId?: ID;
  species: string;
  protocol: string;
  startDate: ISODate;
  method: "ia" | "saillie";
  semen?: string;
  females: ReproFemale[];
  note?: string;
  closed?: boolean;
  byId: ID;
  at: string;
}

/** v99 : consentement signé sur papier, scanné ou photographié. */
export interface SignedConsent {
  id: ID;
  /** Modèle de consentement (chirurgie, anesthésie…) ou « autre ». */
  type: string;
  title: string;
  date: ISODate;
  signedBy: string;
  consultationId?: ID;
  /** Lien vers le scan (Google Drive…), ou photo du papier. */
  url?: string;
  photo?: string;
  note?: string;
  byId: ID;
  at: ISODate;
}

export type CareScope = "animal" | "lot" | "cheptel";
export type CareReason = "appel" | "visite_routine" | "traitement_routine" | "pathologie";
export type CareStatus = "en_cours" | "gueri" | "deces" | "cloture";

export interface CareTreatment {
  id: ID;
  product: string;
  productId?: ID;
  dose?: string;
  route?: string;
  duration?: string;
  count: number;
}

/** Nouvelles prises après l'intervention (appel, WhatsApp, passage). */
export interface CareFollowUp {
  id: ID;
  date: ISODate;
  byId: ID;
  channel: "appel" | "whatsapp" | "visite";
  state: "amelioration" | "stable" | "aggravation" | "gueri" | "deces";
  sick?: number;
  dead?: number;
  note: string;
}

/** Consultation et prise en charge en élevage : un animal, une bande ou tout le cheptel. */
export interface CareCase {
  roundId?: ID;
  fieldMark?: string;
  deferred?: {performedRoundId?:ID;kind:"vaccination"|"deparasitage"; status:"review"|"plan"|"done"|"cancel"; date:string; note?:string; byId?:ID}[];
  id: ID;
  code: string;
  farmId: ID;
  scope: CareScope;
  reason: CareReason;
  animalId?: ID;
  lotId?: ID;
  species: string;
  /** Nombre d'animaux concernés. */
  count: number;
  openedAt: ISODate;
  vetId: ID;
  missionId?: ID;
  complaint: string;
  exam: { temperature?: number; heartRate?: number; respRate?: number; findings: string };
  /** Photos des signes observés à l'examen. */
  photos?: AttachedPhoto[];
  diagnosis: string;
  treatments: CareTreatment[];
  advice: string;
  status: CareStatus;
  /** Prise en charge d'origine (ex. animal malade → tout le cheptel). */
  parentId?: ID;
  /** Prochaine prise de nouvelles. */
  nextCheck?: ISODate;
  followUps: CareFollowUp[];
  closedAt?: ISODate;
  outcome?: string;
  /** Facture créée depuis la prise en charge. */
  invoiceId?: ID;
}

/* ---------------- Index thérapeutique de la clinique ---------------- */

/** Ligne de l'index thérapeutique : référence de posologie saisie ou importée par la clinique. */
export interface DrugIndexEntry {
  id: ID;
  species: string;
  molecule: string;
  indication?: string;
  dosage?: string;
  route?: string;
  amm?: string;
  note?: string;
  sourceId?: ID;
  updatedAt: ISODate;
  updatedById: ID;
}

/** Tableau importé (ou saisie manuelle) dont viennent les lignes de l'index. */
export interface DrugIndexSource {
  id: ID;
  name: string;
  species: string;
  /** Référence de l'ouvrage ou du document (titre, auteur, édition). */
  reference?: string;
  fileName?: string;
  importedAt: ISODate;
  importedById: ID;
}

export interface DrugIndexState {
  entries: DrugIndexEntry[];
  sources: DrugIndexSource[];
}

/* ---------------- Prophylaxie ---------------- */

export type ProphyKind = "vaccination" | "deparasitage" | "vitamines" | "complement_alimentaire" | "anticoccidien" | "antibiotique" | "desinfection" | "pesee" | "autre";

/**
 * Comment se calcule la quantité d'un produit :
 * par_sujet = quantité × nombre d'animaux ; pour_n = quantité pour chaque groupe de n animaux (1 flacon pour 1 000 poussins) ;
 * forfait = quantité fixe, quel que soit l'effectif (désinfectant du bâtiment).
 */
export type ProphyQtyBasis = "par_sujet" | "pour_n" | "forfait";

/** Produit associé à une action de prophylaxie. */
export interface ProphyProduct {
  measure?:import("./bandDose").BandDose;
  id: ID;
  /** Article de la pharmacie (prix et stock) ; absent pour un produit hors catalogue. */
  productId?: ID;
  name: string;
  /** principal : montré au propriétaire et compté dans le coût ; equivalent : remplacement en cas de rupture, usage interne. */
  role: "principal" | "equivalent";
  basis: ProphyQtyBasis;
  /** En unités de vente de l'article. */
  qty: number;
  /** Nombre d'animaux couverts (calcul « pour_n »). */
  per?: number;
  unit?: string;
  /** Prix unitaire de vente. Dans un modèle : seulement pour un produit hors catalogue. Dans un programme appliqué : prix figé à l'application. */
  unitPrice?: number;
  note?: string;
}

/** Action d'un modèle de programme, placée en jours depuis le début (J0 ou J1 selon le modèle). */
export interface ProphyStepTemplate {
  id: ID;
  day: number;
  /** v134 : action placée en semaine ; `day` est alors calculé (voir weekDay). Absent : placée en jours. */
  week?: number;
  kind: ProphyKind;
  label: string;
  product?: string;
  productId?: ID;
  dose?: string;
  route?: string;
  note?: string;
  /** Produits proposés (principaux et équivalents) avec quantités, pour chiffrer le programme. */
  products?: ProphyProduct[];
}

/** Programme de prophylaxie pré-enregistré (modèle réutilisable). */
export interface ProphylaxisProgram {
  bird?:import("./bandDose").BirdProfile;
  id: ID;
  code: string;
  name: string;
  /** Espèce principale (« Autre » si le modèle vaut pour toutes). */
  species: string;
  /** v135 : toutes les espèces visées ; vide = toutes ; absent = `species` seule. */
  speciesList?: string[];
  /** Catégorie : poulets de chair, pondeuses, chiot… */
  category?: string;
  /** Ce que représente le jour 0 ou 1 (arrivée des poussins, naissance…). */
  startLabel: string;
  /** v134 : conseils imprimés pour le propriétaire. Absent : conseils de l'espèce. */
  advice?: string;
  description?: string;
  steps: ProphyStepTemplate[];
  active: boolean;
  createdAt: ISODate;
  updatedAt?: ISODate;
}

export type ProphyTarget = "cheptel" | "lot" | "animal" | "patient";

/** Action planifiée d'un programme appliqué, avec sa date prévue. */
export interface ProphyPlanStep extends ProphyStepTemplate {
  /** v129 : montant annoncé pour l'étape d'un protocole. */
  price?: number;
  /** v133 : étape du même suivi dont dépend celle-ci. */
  afterId?: ID;
  bandUses?:import("./bandDose").BandUse[];
  fieldCount?:number;fieldLogs?:ID[];
  dueDate: ISODate;
  status: "a_faire" | "fait" | "annule";
  doneDate?: ISODate;
  doneById?: ID;
  doneNote?: string;
  lotRef?: string;
  /** Trace créée dans l'historique (intervention d'élevage ou vaccination du patient). */
  logId?: ID;
  /** v125 : vaccin déjà présent au carnet, relié à cette action (non effacé si on annule la saisie). */
  linkedVaccinationId?: ID;
}

/** Programme appliqué à un cheptel, une bande, un animal identifié ou un animal de compagnie. */
export interface ProphylaxisPlan {
  bird?:import("./bandDose").BirdProfile;
  missionId?:ID;groupLabel?:string;
  id: ID;
  code: string;
  programId?: ID;
  name: string;
  species: string;
  target: ProphyTarget;
  farmId?: ID;
  lotId?: ID;
  animalId?: ID;
  patientId?: ID;
  count?: number;
  startDate: ISODate;
  startLabel: string;
  advice?: string;
  /** v134 : le premier jour compte comme J1 (sinon J0). Absent : programmes d'avant, déduit des actions. */
  fromOne?: boolean;
  steps: ProphyPlanStep[];
  status: "en_cours" | "termine" | "arrete";
  vetId: ID;
  note?: string;
  createdAt: ISODate;
  createdById: ID;
  closedAt?: ISODate;
  /** v129 : protocole par étapes (devis d'origine s'il y en a un). */
  protocol?: { packageId?: ID; quoteId?: ID };
}

export interface FarmScaleSettings {
  /** Effectif à partir duquel l'élevage est « moyen » puis « gros », par espèce. */
  herd: Record<string, [number, number]>;
  /** Chiffre d'affaires 12 mois (FCFA) : moyen puis gros. */
  revenue: [number, number];
  /** Prendre en compte le chiffre d'affaires dans le classement. */
  useRevenue: boolean;
  /** Libellés des catégories. */
  labels: { petit: string; moyen: string; gros: string };
}

export type HerdSlice={label:string;sex:"M"|"F"|"?";count:number;age:string;kg?:number};
export type CounterTarget={farmId:string;lotId?:string;animalId?:string;caseId?:string;species:string;group:string;problem:string;count:number;present:boolean;due?:string;owner?:string;taskId?:string;at?:string;by?:string};
export type FeedProgram={id:string;lotId?:string;name:string;target:string;count:number;start:string;end:string;stage:string;water?:number;note:string;rationId?:string;by?:string;foods:{name:string;qty:number;frequency:string;price?:number}[];checks:{date:string;state:string;note:string;by:string}[]};
export type DocumentLine={section:string;key:string;title:string;value:string;date?:string};
export type FarmDocument={id:string;kind:string;from:string;to:string;scope:string;lotId?:string;date:string;findings:string;conclusion:string;limits:string;lines:DocumentLine[];code?:string;by?:string;vetId?:string;signer?:string;validatedAt?:string;status?:"draft"|"valid"|"void";reason?:string;clinic?:string;owner?:string;farm?:string};
export interface Farm {
  dossier?:{programs:FeedProgram[];documents:FarmDocument[];templates:{name:string;by:string;fields:string[]}[];texts:{name:string;body:string}[]};
  composition?:{species:string;lotId:string;rows:HerdSlice[];at:string;byId:string}[];
  /** v101 : lien du dossier Drive de l'exploitation (20_ELEVAGES / EXP-xxxx_Nom). */
  driveUrl?: string;
  id: ID;
  code: string;
  name: string;
  clientId: ID;
  type: FarmType;
  location: string;
  region: string;
  gps: string;
  access: string;
  managerName: string;
  managerPhone: string;
  contacts: ClientContact[];
  status: "actif" | "inactif" | "suspendu";
  buildings: FarmBuilding[];
  /** v104 : notes libres prises à l'enregistrement, et notes datées au fil des visites. */
  notes?: string;
  journal?: FarmNote[];
  /** v103 : superficie totale du terrain, en m² (affichée aussi en hectares). */
  landArea?: number;
  lots: FarmLot[];
  headcounts: Headcount[];
  movements: AnimalMovement[];
  visits: FarmVisit[];
  interventions?: FarmIntervention[];
  /** Animaux identifiés (boucle, nom). */
  animals?: FarmAnimal[];
  /** Lien Google Maps de l'exploitation. */
  mapsUrl?: string;
  /** Photos de l'exploitation (bâtiments, accès, installations). */
  photos?: AttachedPhoto[];
  /** Suivi de démarrage des lots de jeunes volailles : relevés du jour. */
  broodRecords?: BroodRecord[];
  /** Catégorie fixée manuellement (prioritaire sur le calcul). */
  scaleOverride?: { scale: "petit" | "moyen" | "gros"; reason: string; byId: ID; at: ISODate };
  createdAt: ISODate;
}

/* ---------------- Agenda ---------------- */

export type AppointmentStatus = "demande" | "planifie" | "confirme" | "honore" | "annule" | "absent";
export type QueueStatus =
  | "attendu"
  | "arrive"
  | "regle"
  | "en_consultation"
  | "termine"
  | "annule";

export interface Reminder {
  enabled: boolean;
  channel: "sms" | "whatsapp" | "email" | "appel";
  offsetHours: number;
  simulatedAt?: ISODate;
}

export interface Appointment {
  teamIds?: ID[];
  id: ID;
  establishmentId: ID;
  clientId: ID;
  patientId?: ID;
  practitionerId: ID;
  start: ISODate; // ISO datetime
  durationMin: number;
  reason: string;
  resource: string;
  status: AppointmentStatus;
  queueStatus: QueueStatus;
  cancelReason?: string;
  reminder: Reminder;
  history: { date: ISODate; userId: ID; action: string }[];
  consultationId?: ID;
  /** Type d'activité (icône) ; déduit du motif s'il n'est pas renseigné. */
  kind?: import("./activityKinds").ActivityKind;
  /** Consultation à domicile (urgence ou à la demande du client). */
  home?: HomeVisit;
  /** Demande de RDV saisie par un collaborateur, en attente de l'accord du praticien. */
  request?: AppointmentRequest;
  /** Rendez-vous simple pour une personne sans fiche (prospect) : clientId vide jusqu'à la création de sa fiche. */
  visitor?: { name: string; phone?: string };
}

export interface AppointmentRequest {
  requestedById: ID;
  requestedAt: ISODate;
  note?: string;
  decidedById?: ID;
  decidedAt?: ISODate;
  decision?: "accepte" | "deplace" | "refuse";
  decisionNote?: string;
  /** Horaire demandé à l'origine (si le praticien a proposé un autre créneau). */
  originalStart?: ISODate;
}

/** Tutoriel vidéo du Centre d'aide. */
export interface Tutorial {
  id: ID;
  theme: string;
  title: string;
  minutes: number;
  /** Pages où le tutoriel est proposé dans l'aide. */
  routes: string[];
  audience: string;
  /** Lien YouTube ou Google Drive de la vidéo. */
  videoUrl?: string;
  /** Scénario : ce qu'on montre à l'écran et ce qu'on dit. */
  script: { show: string; say: string }[];
  /** Utilisateurs qui l'ont regardé. */
  seenBy?: ID[];
}

/** Famille de recettes : regroupe des sources (types d'actes, catégories de produits). */
export interface RevenueFamily {
  id: ID;
  name: string;
  /** Couleur (clé de palette) pour les graphiques. */
  color: string;
  /** Sources rattachées : « svc:vaccination », « prod:aliment »… */
  keys: string[];
  /** Objectif de chiffre d'affaires mensuel (facultatif). */
  monthlyTarget?: number;
}

/** Validation des RDV pris par les collaborateurs pour certains praticiens. */
export interface ApptApprovalSettings {
  enabled: boolean;
  /** Praticiens dont l'agenda est soumis à validation. */
  practitionerIds: ID[];
}

/** Taux des primes (en %) : sur le chiffre du week-end, des sorties, et sur tout le chiffre au-delà d'un seuil. */
export interface BonusRules {
  weekendPct: number;
  outingPct: number;
  overallPct: number;
  threshold: number;
  /** v103 : rubriques ajoutées par le DG (ordonnances délivrées en pharmacie, produits, actes, une catégorie…). */
  extras?: BonusExtra[];
}

export type BonusBasis = "ordonnances" | "produits" | "actes" | "hospitalisation" | "categorie";

export interface BonusExtra {
  id: ID;
  label: string;
  basis: BonusBasis;
  /** Catégorie de produit quand basis = "categorie". */
  category?: string;
  pct: number;
}

/** Proposition de primes d'un mois, préparée par Cliva, ajustée et validée par le DG. */
export interface BonusProposal {
  id: ID;
  month: string;
  rules: BonusRules;
  lines: { userId: ID; revenue: number; weekend: number; outings: number; extras?: Record<string, number>; proposed: number; final: number; note?: string }[];
  status: "brouillon" | "validee";
  createdAt: ISODate;
  createdById: ID;
  validatedAt?: ISODate;
}

/** v105 : appel ou demande noté par n'importe qui, envoyé (push) aux collègues choisis, suivi jusqu'à « traitée ». */
export type RequestKind = "produit_introuvable" | "proforma" | "besoin" | "rendez_vous" | "colis" | "message" | "reclamation" | "autre";

export interface ClientRequest {
  id: ID;
  code: string;
  at: ISODate;
  kind: RequestKind;
  /** Client connu, sinon la personne qui appelle. */
  clientId?: ID;
  caller?: { name?: string; phone?: string };
  patientId?: ID;
  /** Ordonnance concernée (n° d'ordonnance) et produits cités. */
  orderCode?: string;
  products?: string;
  subject: string;
  details?: string;
  /** Rendez-vous souhaité : quand, avec qui. */
  wanted?: { when?: string; withUserId?: ID };
  /** Colis reçu : expéditeur, transporteur, nombre de colis, pour qui. */
  parcel?: { from?: string; carrier?: string; count?: number; forUserId?: ID };
  urgent: boolean;
  dueDate?: ISODate;
  toUserIds: ID[];
  createdById: ID;
  status: "nouvelle" | "en_cours" | "traitee";
  takenById?: ID;
  outcome?: string;
  closedAt?: ISODate;
  closedById?: ID;
  replies: { id: ID; at: ISODate; byId: ID; text: string }[];
  /** Documents créés depuis la demande (pro forma, rendez-vous). */
  links?: { invoiceId?: ID; appointmentId?: ID };
  /** Lu par (pour la pastille). */
  seenBy?: ID[];
}

/** Frais de déplacement remis directement à l'intervenant : suivis à part, hors caisse et hors facture. */
export interface TravelFee {
  id: ID;
  date: ISODate;
  /** Intervenant qui a perçu les frais. */
  userId: ID;
  clientId: ID;
  patientId?: ID;
  appointmentId?: ID;
  /** v103 : d'où viennent les frais (consultation, exploitation, intervention en élevage, mission). */
  consultationId?: ID;
  farmId?: ID;
  interventionId?: ID;
  missionId?: ID;
  /** Qui a payé le transport : le client (remis à l'intervenant) ou la clinique/le DG pour l'intervenant. */
  paidBy?: "client" | "interne";
  amount: number;
  address?: string;
  status: "a_percevoir" | "percu";
  collectedAt?: ISODate;
  note?: string;
  createdById: ID;
}

export interface HomeVisit {
  reason: "urgence" | "demande";
  address: string;
  mapsUrl?: string;
  /** Frais de déplacement (FCFA), ajoutés à la consultation. */
  travelFee: number;
  /** « intervenant » : le client règle les frais directement à l'intervenant ; ils ne passent pas sur la facture. */
  travelFeeTo?: "clinique" | "intervenant";
  contactPhone?: string;
  departedAt?: ISODate;
  arrivedAt?: ISODate;
}

/** Qui voit un événement d'agenda personnel. */
export type AgendaVisibility = "prive" | "equipe" | "roles" | "personnes";
/** Journée ajoutée par la clinique (journée mondiale ou nationale, campagne, événement), avec sa récurrence. */
export interface ClinicDay {
  id: ID;
  title: string;
  kind: "mondiale" | "nationale" | "campagne" | "evenement";
  cat: import("./worldDays").WorldDayCat;
  /** annuelle : même date chaque année ; regle : « 2e samedi de mai » ; unique : une seule fois. */
  recurrence: "annuelle" | "regle" | "unique";
  md?: string;
  date?: ISODate;
  nth?: number;
  weekday?: number;
  month?: number;
  days?: number;
  idea?: string;
  /** Rappel N jours avant (alerte et tableau de bord). */
  remindDays?: number;
  createdById: ID;
  createdAt: ISODate;
}

export type AgendaEventKind = "perso" | "reunion" | "formation" | "tache" | "rappel" | "deplacement";

/**
 * Événement d'agenda créé par un membre de l'équipe (en plus des rendez-vous clients).
 * Le propriétaire et les participants voient tout ; les autres voient selon `visibility`,
 * et ceux qui n'y ont pas accès voient au plus un créneau « Occupé » (`othersSee`).
 */
export interface AgendaEvent {
  id: ID;
  ownerId: ID;
  kind: AgendaEventKind;
  title: string;
  start: ISODate;
  end: ISODate;
  location?: string;
  notes?: string;
  /** Collègues invités : ils voient l'événement en entier, quelle que soit la visibilité. */
  participantIds: ID[];
  visibility: AgendaVisibility;
  /** Rôles autorisés (visibilité « roles »). */
  roles?: RoleId[];
  /** Personnes autorisées (visibilité « personnes »). */
  userIds?: ID[];
  /** Ce que voient les autres : un créneau « Occupé » sans détail, ou rien du tout. */
  othersSee: "occupe" | "rien";
  /** Compte comme indisponibilité pour la prise de rendez-vous. */
  blocksAppointments: boolean;
  /** Rappel lié à un animal ou à un client (toilettage, rachat d'aliment, contrôle…). */
  patientId?: ID;
  clientId?: ID;
  createdAt: ISODate;
  updatedAt?: ISODate;
}

export interface Unavailability {
  id: ID;
  userId: ID;
  start: ISODate;
  end: ISODate;
  reason: string;
}

/* ---------------- Clinique ---------------- */

export type ClinicalStatus = "brouillon" | "a_valider" | "valide";
/** Un appareil de l'examen systématique : normal, ou anomalies cochées et note. */
export interface SystemExamEntry {
  key: string;
  normal?: boolean;
  chips: string[];
  note?: string;
  /** Photos de la lésion (autopsie). */
  photos?: AttachedPhoto[];
}

export type FinancialStatus =
  | "non_regle"
  | "regle_avance"
  | "exception_demandee"
  | "exception_approuvee"
  | "facture";

export interface BillableAct {
  id: ID;
  label: string;
  qty: number;
  unitPrice: number;
  /** Acte du tarif d'origine et son prix plancher unitaire (limite de négociation). */
  tariffId?: ID;
  floorUnit?: number;
}

/* ---------------- Trousses et caisses ---------------- */

/** Où un produit de trousse a servi (pour relier les sorties aux interventions). */
export interface KitUseLink {
  kind: "patient" | "client" | "exploitation" | "consultation" | "mission" | "autre";
  id?: ID;
  label: string;
}

export interface KitLine {
  id: ID;
  productId: ID;
  lotId: ID;
  lotRef: string;
  expiryDate: ISODate;
  qty: number;
  unitCost: number;
}

export type KitEventType = "dotation" | "utilisation" | "retour" | "perte" | "ecart";

export interface KitEvent {
  id: ID;
  date: ISODate;
  type: KitEventType;
  productId: ID;
  lotId?: ID;
  /** Toujours positif ; le type dit le sens. */
  qty: number;
  userId: ID;
  link?: KitUseLink;
  note?: string;
  /** Demande de réapprovisionnement servie par cette dotation. */
  requestId?: ID;
  /** Dotation issue du surplus d'un reconditionnement. */
  repackId?: ID;
}

export interface KitRefillRequest {
  id: ID;
  code: string;
  date: ISODate;
  requestedBy: ID;
  lines: { productId: ID; qty: number }[];
  note?: string;
  status: "en_attente" | "servie" | "refusee";
  decidedAt?: ISODate;
  decidedBy?: ID;
  decisionNote?: string;
}

/**
 * Trousse (confiée à une personne) ou caisse (boîte de soins, caisse terrain, caisse chirurgie).
 * Les produits qui y entrent sortent du stock de la clinique comme « sortie clinique » (ce n'est pas une vente).
 */
export interface Kit {
  id: ID;
  code: string;
  name: string;
  kind: "trousse" | "caisse";
  holderId?: ID;
  establishmentId: ID;
  /** Contenu type : quantités de référence pour proposer les réapprovisionnements. */
  standard: { productId: ID; qty: number }[];
  lines: KitLine[];
  events: KitEvent[];
  requests: KitRefillRequest[];
  status: "active" | "fermee";
  createdAt: ISODate;
  note?: string;
}

/* ---------------- Tarifs des actes et forfaits ---------------- */

/** Variante de prix d'un acte selon l'espèce et/ou le poids (castration chat, chien < 10 kg…). */
export interface TariffVariant {
  id: ID;
  label: string;
  /** Espèces concernées (vide = toutes). */
  species: string[];
  /** Poids maximal inclus, en kg (vide = sans limite). */
  maxKg?: number;
  price: number;
  floorPrice: number;
}

/** Acte médical ou prestation au tarif de la clinique, avec son prix plancher de négociation. */
export interface ActTariff {
  id: ID;
  code: string;
  name: string;
  category: string;
  /** Unité de facturation : acte, jour, examen, cliché, km… */
  unit: string;
  price: number;
  /** En dessous, seul le DG peut accorder le prix. Égal au prix = non négociable. */
  floorPrice: number;
  variants: TariffVariant[];
  /** Ce qui est compris (affiché sur le devis). */
  description?: string;
  status: "actif" | "inactif";
}

export type CarePhase = "avant" | "pendant" | "apres";

export interface CarePackageLine {
  id: ID;
  kind: "acte" | "produit";
  refId: ID;
  qty: number;
  phase: CarePhase;
  /** Proposé, à cocher au cas par cas (radio de contrôle, collerette…). */
  optional?: boolean;
  note?: string;
  /** v129 : étape du protocole. */
  stepId?: ID;
}

export type DelayUnit = "jour" | "semaine" | "mois";
/** v129 : étape d'un protocole, comptée depuis le jour 0. */
export interface ProtocolStep {
  id: ID;
  n: number;
  unit: DelayUnit;
  /** v133 : étape à partir de laquelle on compte le délai. Absent : depuis le jour 0. */
  after?: ID;
  title: string;
  /** Pourquoi on le fait, en quoi ça consiste (lu par le client). */
  why?: string;
  /** Nature de l'action une fois au dossier (un vaccin s'inscrit au carnet). */
  kind: ProphyKind;
  /** Montant fixe, si l'étape n'est pas chiffrée par des actes du tarif. */
  price?: number;
}

/** Forfait / protocole : tout ce qu'il faut avant, pendant et après un acte, pour un devis en un clic. */
export interface CarePackage {
  id: ID;
  code: string;
  name: string;
  category: string;
  /** v135 : espèces visées ; vide = toutes ; absent = pas encore précisé. */
  species?: string[];
  description?: string;
  /** v129 : présent = protocole par étapes (dates comptées depuis le jour 0). */
  steps?: ProtocolStep[];
  lines: CarePackageLine[];
  /** Texte remis au client avec le devis (préparation, jeûne, suites). */
  clientNote?: string;
  validDays: number;
  status: "actif" | "inactif";
}

/** Photo prise pendant la consultation (lésion, examen clinique…). Réduite sur l'appareil (≈ 100 Ko). */
export interface ConsultationPhoto {
  id: ID;
  dataUrl: string;
  caption: string;
  /** Partie de l'examen illustrée. */
  section?: "examen" | "lesion" | "imagerie" | "autre";
  takenAt: ISODate;
  byId: ID;
}

export type AdviceCategory = "consultation" | "pathologie" | "adoption" | "avant_chirurgie" | "apres_chirurgie" | "alimentation" | "prevention" | "elevage" | "naissance" | "biosecurite" | "reproduction" | "ration" | "autre";

/** Conseil prédéfini de la bibliothèque de la clinique, à rattacher à une consultation ou une ordonnance. */
export interface AdviceTemplate {
  id: ID;
  title: string;
  category: AdviceCategory;
  /** Espèces concernées ; vide = toutes. */
  species?: string[];
  body: string;
  active: boolean;
  authorId: ID;
  updatedAt: ISODate;
  /** Texte d'exemple fourni avec Cliva, à relire et adapter. */
  example?: boolean;
  /** Mots-clés (signes, examens, problèmes) qui font proposer ce conseil. */
  keywords?: string[];
}

/** Conseil rattaché (copie modifiable du modèle). */
export interface AdviceNote {
  id: ID;
  templateId?: ID;
  title: string;
  body: string;
}

/* ---------------- Alimentation du chien et du chat ---------------- */

/** Constituants analytiques d'un aliment, en % du produit tel quel (comme sur l'emballage). */
export type PetFoodNutrient = "proteines" | "matieres_grasses" | "cellulose" | "cendres" | "humidite" | "calcium" | "phosphore" | "sodium" | "omega3" | "omega6" | "epa_dha" | "magnesium" | "potassium";
export type PetFoodStage = "croissance" | "adulte" | "senior" | "sterilise" | "light" | "reproduction" | "dietetique";

/** Aliment industriel (ou ration ménagère type) de la base de la clinique. */
export interface PetFood {
  id: ID;
  name: string;
  brand: string;
  species: "chien" | "chat";
  form: "sec" | "humide" | "menager";
  stages: PetFoodStage[];
  /** Gabarit visé (mini, medium, maxi…), texte libre. */
  sizes?: string;
  values: Partial<Record<PetFoodNutrient, number>>;
  /** Énergie métabolisable annoncée par le fabricant (kcal/kg), si connue. */
  knownMe?: number;
  /** Contenance d'un sac ou d'une boîte (kg) et son prix, pour le coût par jour. */
  packKg?: number;
  packPrice?: number;
  /** Article du stock correspondant (vente, disponibilité). */
  productId?: ID;
  note?: string;
  /** D'où viennent les valeurs (emballage, site du fabricant…). */
  source?: string;
  example?: boolean;
  active: boolean;
  authorId: ID;
  updatedAt: ISODate;
}

/** Matière première pour l'alimentation du bétail (valeurs moyennes indicatives, modifiables). */
export interface FeedIngredient {
  id: ID;
  name: string;
  group: "cereale" | "son" | "tourteau" | "animal" | "fourrage" | "mineral" | "autre";
  /** Matière sèche (% du brut). */
  dm: number;
  /** Ruminants : unités fourragères et matières azotées digestibles, par kg de matière sèche. */
  uf?: number;
  mad?: number;
  /** % du brut. */
  pb?: number;
  cb?: number;
  ca?: number;
  p?: number;
  /** Énergie métabolisable, kcal par kg brut. */
  emVol?: number;
  emPorc?: number;
  /** v100 : énergie digestible pour le lapin (kcal/kg brut), matières grasses, lysine et méthionine (% du brut). */
  edLapin?: number;
  fat?: number;
  lys?: number;
  met?: number;
  /** Table d'où viennent les valeurs (Feedipedia…), et son adresse. */
  source?: string;
  sourceUrl?: string;
  /** Prix au kg (FCFA), saisi par la clinique. */
  price?: number;
  /** Taux maximal conseillé dans un aliment (%). */
  maxVol?: number;
  maxPorc?: number;
  /** Ne pas donner aux monogastriques (volailles, porcs, lapins). */
  ruminantOnly?: boolean;
  note?: string;
  example?: boolean;
  active: boolean;
  updatedAt: ISODate;
}

/** Ration ou formule d'aliment conseillée à un éleveur. */
export interface FarmRation {
  recipient?:{species:string;lotId?:string;animalId?:string;category?:string;sex?:string};
  groupLabel?:string;
  id: ID;
  kind: "ruminant" | "melange" | "cheval" | "journaliere";
  title: string;
  farmId?: ID;
  /** Profil (espèce, poids, production) ou type d'aliment visé. */
  target: string;
  items: { ingredientId?: ID; name: string; qty: number }[];
  /** Unité des quantités : kg brut par animal et par jour, ou % du mélange. */
  unit: "kg/j" | "%";
  summary: string;
  note?: string;
  date: ISODate;
  byId: ID;
}

export type NutritionStage = "croissance" | "adulte" | "senior" | "gestation" | "lactation";

/** Profil de l'animal pour le calcul du besoin énergétique. */
export interface NutritionProfile {
  species: "chien" | "chat";
  stage: NutritionStage;
  sterilised: boolean;
  breed: string;
  activity: string;
  /** Note d'état corporel (1 à 9). */
  bcs: number;
  /** Poids actuel (kg). */
  weight: number;
  /** Poids optimal visé (kg) : par défaut, le poids maigre estimé d'après la note d'état corporel. */
  targetWeight?: number;
  /** Croissance : poids adulte attendu (kg) et âge (mois). */
  adultWeight?: number;
  ageMonths?: number;
  /** Reproduction : semaine de gestation ou de lactation, taille de la portée. */
  week?: number;
  litter?: number;
  /** Programme d'amaigrissement (k = 0,8). */
  weightLoss?: boolean;
  /** Prédisposé au surpoids (choix d'un aliment moins dense). */
  overweightRisk?: boolean;
}

/** Ration enregistrée dans le dossier d'un animal. */
/** v118 : posologies d'antidotes validées par un vétérinaire de la clinique (contenu dans lib/tox). */
export interface ToxValidation {
  /** Empreinte du contenu relu : s'il change, la validation tombe. */
  hash: string;
  byId: ID;
  at: ISODate;
  doses: Record<string, { off?: boolean; min?: number; max?: number }>;
  /** Concentration des flacons du cabinet, par produit. */
  conc?: Record<string, number>;
}

/** v116 : une ligne de ration ménagère : aliment Ciqual (code) ou complément saisi d'après son étiquette (values). */
export interface HomeItem {
  id: ID;
  code?: string;
  name: string;
  grams: number;
  /** Complément : % (calcium, phosphore…), mg/kg ou UI/kg, voir SUPPLEMENT_FIELDS. */
  values?: Record<string, number>;
}

export interface NutritionPlan {
  id: ID;
  patientId: ID;
  consultationId?: ID;
  date: ISODate;
  byId: ID;
  profile: NutritionProfile;
  /** Besoin énergétique retenu (kcal EM par jour). */
  energy: number;
  method: string;
  foods: { foodId?: ID; name: string; me: number; grams: number }[];
  meals: number;
  /** v116 : ration ménagère détaillée, pour la reprendre et l'ajuster. */
  home?: HomeItem[];
  note?: string;
  /** Conditionnement choisi par le propriétaire (pour estimer le rachat). */
  pack?: { kg: number; productId?: ID };
  /** Tâche de rappel de rachat créée dans la relation client. */
  reminderTaskId?: ID;
}

export interface Consultation {
  checklistDone?: string[];
  signReview?: Record<string,string>;
  visitKind?: string;
  interview?: Record<string,string>;
  progressNotes?: Record<string,string>;
  examLimits?: Record<string,string>;
  clinicalHeight?: number;
  clinicalPrivate?: string;
  prognosis?: string;
  pendingTests?: {label:string;key?:string;type:ExamType;decision:string}[];

  condition?:import("./condition").Condition;
  groupIds?: string[];
  visitGroup?: string;
  teamIds?: ID[];
  /** v103 : mensurations prises (tour de poitrine, longueurs, poids en grammes des NAC…) et origine du poids. */
  measures?: Record<string, number>;
  /** Poids estimé (méthode) plutôt que pesé. */
  weightMethod?: string;
  /** v133 : formule de race et état corporel choisis pour l'estimation. */
  weightBasis?: import("./breedWeight").WeightBasis;
  /** v101 : lien Drive de la fiche de consultation papier scannée. */
  paperScanUrl?: string;
  id: ID;
  code: string;
  establishmentId: ID;
  clientId: ID;
  patientId: ID;
  appointmentId?: ID;
  date: ISODate;
  reason: string;
  anamnesis: string;
  exam: string;
  weightKg?: number;
  temperature?: number;
  heartRate?: number;
  respRate?: number;
  /** Muqueuses : roses, pâles, congestionnées, ictériques, cyanosées. */
  mucous?: string;
  /** Temps de recoloration capillaire (secondes). */
  crtSec?: number;
  /** Déshydratation estimée (%). */
  dehydrationPct?: number;
  /** Note d'état corporel (1 à 9). */
  bodyCondition?: number;
  /** Douleur (0 à 10). */
  painScore?: number;
  /** Pouls : fort, faible, filant, irrégulier. */
  pulse?: string;
  /** Glycémie (g/L). */
  glycemia?: number;
  hypotheses: string;
  diagnosis: string;
  /** Diagnostic proposé par un assistant, tel qu'il l'a écrit (le validateur peut le corriger). */
  diagnosisProposed?: string;
  diagnosisProposedById?: ID;
  /** Corrections du diagnostic après validation (DG ou vétérinaire responsable). */
  diagnosisAmends?: { at: ISODate; byId: ID; from: string; to: string; reason: string }[];
  complementaryExams: string;
  carePlan: string;
  observations: string;
  followUpDate?: ISODate;
  vetId: ID; // vétérinaire responsable
  /** Membre de l'équipe qui a reçu et examiné l'animal (souvent un assistant), sous la responsabilité de vetId. Absent : le responsable. */
  seenById?: ID;
  authorId: ID; // auteur de la saisie
  status: ClinicalStatus;
  validatedById?: ID;
  validatedAt?: ISODate;
  financialStatus: FinancialStatus;
  paymentException?: {
    requestedById: ID;
    reason: string;
    decidedById?: ID;
    decision?: "approuvee" | "refusee";
    date: ISODate;
  };
  acts: BillableAct[];
  /** v137 : premiers soins passés au compte du séjour d'hospitalisation. */
  movedToStay?: { stayId: ID; code: string; at: string; acts: BillableAct[] };
  /** Soins administrés au cabinet (injections…) : sortis des flacons entamés, facturés, absents de l'ordonnance. */
  administered?: AdministeredItem[];
  vaccines?: VaccineGiven[];
  invoiceId?: ID;
  euthanasiaRecorded?: boolean;
  syncStatus?: SyncStatus;
  /** Photos de l'examen (5 au plus). */
  photos?: ConsultationPhoto[];
  /** Conseils donnés au propriétaire. */
  advice?: AdviceNote[];
  /** Cadre de la consultation : au cabinet, urgence, à domicile ou à distance. */
  context?: ConsultationContext;
  /** Volets d'examen ajoutés à l'examen général (peau, nutrition, digestif…). */
  examModules?: ExamModuleEntry[];
  /** Examen systématique appareil par appareil (grille selon l'espèce). */
  systemExam?: SystemExamEntry[];
  /** Consultation reprise d'un dossier papier (avant l'usage de Cliva) : hors comptabilité. */
  /** Visite facturée avant Cliva (hors comptabilité). `date` : date réelle de la facture, pour les analyses par année. */
  legacy?: { amount?: number; source?: string; date?: ISODate; invoiceId?: ID; /** v132 : reliquat encore dû, suivi dans les anciennes dettes. */ receivableId?: ID };
  /** v132 : vraie date de la visite posée ou confirmée après coup ; « from » : date écrite à la saisie. */
  realDate?: { from: ISODate; at: ISODate; byId: ID };
  /** Statut financier avant le marquage « facturée avant Cliva » (pour pouvoir l'annuler). */
  legacyPrevStatus?: FinancialStatus;
  /** Examens complémentaires demandés, avec leur résultat quand il arrive. */
  examRequests?: ExamRequest[];
  /** Mise en observation (en attendant des résultats, par exemple). */
  watchNote?: string;
  /** Traitement proposé par un assistant : le vétérinaire rédige l'ordonnance en relisant. */
  rxProposal?: string;
  /** Ouverte depuis une ordonnance rapide (appel, vidéo) : fiche et examen à compléter. */
  fromQuickRx?: boolean;
  /** Saisie faite pendant une campagne. */
  campaignId?: ID;
  /** Campagne : comment le propriétaire a entendu parler de la campagne. */
  heardVia?: string;
  /** Suite d'une consultation précédente (même problème) : continuité du dossier. */
  followsId?: ID;
  /** Plan de consignes datées (repérées dans les consignes, relues par le vétérinaire). */
  careSteps?: CareStep[];
  /** Mode de vie, hygiène, alimentation et comportement rapportés à cette consultation. */
  lifestyle?: Lifestyle;
  /** v128 : envoyée au comptoir pour règlement ; « closedAt » : le client paiera plus tard. */
  counter?: { sentAt: ISODate; byId: ID; note?: string; closedAt?: ISODate; closedById?: ID; /** v130 : évite un double encaissement. */ payKey?: string };
}

/** Ce que le propriétaire rapporte de la vie de l'animal : bains, produits, alimentation, comportement, avec photos. */
export interface Lifestyle {
  meals?:{food:string;amount:string;frequency:string}[];
  waterIntake?:string;
  /** Bains : fréquence et produits utilisés (shampooing, savon, antiparasitaire…). */
  bathFrequency?: string;
  bathProducts?: string;
  /** Autres produits appliqués ou donnés à la maison (antiparasitaires, compléments, remèdes…). */
  homeProducts?: string;
  /** Alimentation : aliment ou ration, marque, quantité, nombre de repas, friandises, eau. */
  foodName?: string;
  /** Article du catalogue (aliment vendu par la clinique) ou aliment de la base nutritionnelle. */
  foodProductId?: ID;
  petFoodId?: ID;
  foodQuantity?: string;
  mealsPerDay?: number;
  foodNotes?: string;
  /** Milieu de vie. */
  housing?: string[];
  /** Comportement à la maison. */
  behaviorHome?: string[];
  behaviorIssues?: string[];
  behaviorNotes?: string;
  /** Éducation ou dressage : souhaité, en cours, déjà fait, non. */
  training?: "non" | "souhaite" | "en_cours" | "fait";
  /** Photos : produits, étiquette et composition de l'aliment, milieu de vie… */
  photos?: LifestylePhoto[];
}

export interface LifestylePhoto {
  id: ID;
  kind: "produit" | "aliment" | "composition" | "milieu" | "autre";
  caption?: string;
  dataUrl: string;
  addedAt: ISODate;
}

export interface CareStep {
  id: ID;
  /** Jour après la consultation (0 : le jour même). */
  day: number;
  /** Nombre de jours de l'étape. */
  days: number;
  text: string;
  kind: "consigne" | "controle";
  /** Ligne créée dans le suivi des traitements à domicile. */
  treatmentId?: ID;
}

export type ConsultationContext = "clinique" | "urgence" | "domicile" | "teleconsultation" | "campagne";

/** Campagne (vaccination, déparasitage…) : saisie rapide sur le terrain, bilan par campagne. */
export interface Campaign {
  id: ID;
  code: string;
  name: string;
  kind: "vaccination" | "deparasitage" | "sterilisation" | "identification" | "mixte" | "action";
  place: string;
  startDate: ISODate;
  endDate?: ISODate;
  status: "en_cours" | "terminee";
  /** Actes proposés pendant la campagne, avec leur prix. */
  acts: CampaignAct[];
  /** Vétérinaire responsable des actes de la campagne. */
  vetId: ID;
  note?: string;
  createdAt: ISODate;
  createdById: ID;
}

export interface CampaignAct {
  id: ID;
  label: string;
  price: number;
  /** Vaccin : inscrit au carnet de l'animal, avec le rappel. */
  vaccine?: boolean;
  /** Rappel dans N jours (vaccin, déparasitage). */
  nextDueDays?: number;
}

export interface ExamModuleEntry {
  key: string;
  values: Record<string, string>;
}

export interface ExamRequest {
  id: ID;
  /** Clé du catalogue d'examens (absente pour un examen saisi librement). */
  key?: string;
  label: string;
  type: ExamType;
  requestedAt: ISODate;
  status: "demande" | "resultat";
  result?: string;
  resultAt?: ISODate;
  resultById?: ID;
  /** Examen reporté dans le dossier du patient. */
  patientExamId?: ID;
  /** Résultat en image, en PDF, ou lien vers le document ou le dossier (Drive, laboratoire…). */
  files?: ExamFile[];
}

export interface ExamFile {
  id: ID;
  kind: "image" | "pdf" | "lien";
  name: string;
  /** Image ou PDF joint (data URL, taille limitée en démonstration). */
  dataUrl?: string;
  /** Lien https vers l'image, le PDF ou le dossier. */
  url?: string;
  addedAt: ISODate;
  addedById: ID;
}

export type PrescriptionStatus =
  | "brouillon"
  | "a_valider"
  | "validee"
  | "partiellement_delivree"
  | "delivree"
  | "annulee";

export interface LotAllocation {
  lotId: ID;
  qty: number;
}

export interface Delivery {
  id: ID;
  date: ISODate;
  qty: number;
  allocations: LotAllocation[];
  userId: ID;
  movementIds: ID[];
  opKey: string;
  kind: "delivrance" | "administration";
}

export interface Prescription {
  rural?:import("./ruralOrder").RuralOrder;
  id: ID;
  code: string;
  patientId: ID;
  clientId: ID;
  consultationId?: ID;
  hospitalizationId?: ID;
  productId: ID;
  form: string;
  route: string;
  quantity: number; // en unité de vente/stock
  dose: string; // saisie libre par un professionnel
  /** v131 : dose préventive ou curative. */
  purpose?: DosePurpose;
  frequency: string;
  duration: string;
  instructions: string;
  authorId: ID;
  vetId: ID;
  date: ISODate;
  status: PrescriptionStatus;
  validatedById?: ID;
  deliveries: Delivery[];
  /** Ordonnance regroupant plusieurs médicaments : même identifiant et même numéro pour toutes ses lignes. */
  orderId?: ID;
  orderCode?: string;
  lineNo?: number;
  /** Consigne générale de l'ordonnance (reprise sur chaque ligne). */
  orderNote?: string;
  /** Médicaments déjà remis lors d'une vente au comptoir (pas de nouveau mouvement de stock). */
  saleInvoiceId?: ID;
  /** Prix unitaire convenu à la consultation (produit fourni par la clinique) ; sinon le prix de vente du produit. */
  unitPrice?: number;
  /** Facture de la consultation qui a déjà facturé ce produit (fourni par la clinique). */
  billedInvoiceId?: ID;
  /** Conseils imprimés avec l'ordonnance (repris sur chaque ligne, comme la consigne générale). */
  orderAdvice?: AdviceNote[];
  /** Ordonnance de portée : faite au nom de la mère pour elle et ses petits. */
  litterId?: ID;
  /** Où le traitement est fait : à domicile par le propriétaire, ou en clinique (soins sur place, passages). */
  care?: "domicile" | "clinique";
  /** À reprendre plus tard (ex. ivermectine à J14, antiparasitaire mensuel) : intervalle en jours et nombre de reprises. */
  repeat?: { afterDays: number; times: number };
  /** À acheter en pharmacie (hors clinique) : ni délivré, ni facturé, ni sorti du stock ici. */
  external?: boolean;
  /** Servie au comptoir avant la validation du vétérinaire (il a été prévenu et la confirme ou corrige ensuite). */
  servedUnvalidated?: { at: ISODate; byId: ID; checkedAt?: ISODate; checkedById?: ID };
  /** Prescription par molécule (DCI) ou effet recherché, sans produit du catalogue. */
  molecule?: string;
  /** Imprimer la molécule et le dosage, sans le nom commercial. */
  genericOnly?: boolean;
  /** Non pris au comptoir : à rappeler au client (effacé dès qu'il est servi). */
  counterSkippedAt?: ISODate;
  counterSkippedById?: ID;
  /** Suivi du « non pris » : relancé, pris ailleurs, abandonné… */
  skipFollowUp?: { at: ISODate; byId: ID; outcome: "relance" | "pris_ailleurs" | "abandon" | "autre"; note?: string }[];
  /** Rappel clos (pris ailleurs, abandonné). */
  skipClosedAt?: ISODate;
}

export interface CareAct {
  id: ID;
  date: ISODate;
  authorId: ID;
  label: string;
  productId?: ID;
  qty?: number;
  movementId?: ID;
  /** v137 : dose tirée d'un flacon entamé (unité d'utilisation, ex. ml) et posologie notée. */
  clinic?: { productId: ID; qty: number; unit: string; draws: AdministeredItem["draws"] };
  dose?: string;
  billingLine?: { label: string; qty: number; unitPrice: number; status: "provisoire" | "facturee"; /** v137 : facture du séjour qui porte ce soin. */ invoiceId?: ID };
  opKey: string;
}

export interface Hospitalization {
  /** v101 : lien du dossier Drive du séjour (fiches, photos, feuilles de soins scannées). */
  driveUrl?: string;
  id: ID;
  code: string;
  /** Consultation qui a conduit à l'hospitalisation. */
  consultationId?: ID;
  patientId: ID;
  clientId: ID;
  establishmentId: ID;
  admittedAt: ISODate;
  reason: string;
  consent: { signed: boolean; signedBy: string; date?: ISODate };
  cage: string;
  quoteId?: ID;
  vetId: ID;
  carePlan: { id: ID; label: string; schedule: string; done: boolean }[];
  observations: { id: ID; date: ISODate; authorId: ID; text: string }[];
  transmissions: { id: ID; date: ISODate; authorId: ID; text: string; shift: string }[];
  careActs: CareAct[];
  status: "en_cours" | "sortie_medicale" | "cloture";
  dischargedAt?: ISODate;
  dischargeNotes?: string;
  followUp?: { date: ISODate; notes: string; done: boolean };
  /** Dernière facture du séjour (il peut y en avoir une par jour de paiement : voir lib/stay). */
  invoiceId?: ID;
  dailyRate: number;
  /** v137 : soins prévus par journée, avec leur prix. */
  dayItems?: import("./stay").StayItem[];
  /** v137 : encaissements déjà enregistrés (un double clic ne compte qu'une fois). */
  payKeys?: string[];
}

/* ---------------- Missions terrain ---------------- */

export type MissionStatus = "brouillon" | "planifiee" | "en_cours" | "terminee" | "annulee";

export interface MissionStockLine {
  id: ID;
  productId: ID;
  lotId: ID;
  transferred: number;
  consumed: number;
  delivered: number;
  lost: number;
  returned: number;
  transferMovementId?: ID;
  reconciled: boolean;
  /** Unités déjà portées sur une facture (vente faite depuis la facturation de la mission). */
  billed?: number;
  /**
   * Produit liquide suivi au volume (mL) : flacon entamé emporté, ou flacons pleins dont on n'utilise qu'une partie.
   * volOut = volume emporté ; au retour : volUsed (utilisé, non facturé), volBilled (facturé), volLost, volBack (rapporté).
   */
  vol?: { unit: string; capacity: number; out: number; used: number; billed: number; lost: number; back: number };
  /** Flacon entamé de la clinique emporté en mission (il revient avec ce qu'il reste). */
  containerId?: ID;
}

export type MissionCategory = "exploitation" | "domicile" | "interne" | "urgence" | "hors_horaires";

export type ServiceType = "intervention" | "consultance" | "formation_fdfp" | "insemination" | "autre";

/** Action à mener issue d'une mission/visite (responsable + échéance). */
export interface MissionAction {
  id: ID;
  label: string;
  assigneeId?: ID;
  dueDate?: ISODate;
  done: boolean;
  note?: string;
}

export interface Mission {
  validation?:"pending"|"changes"|"approved";reviewNote?:string;fieldWorkflow?:boolean;
  id: ID;
  code: string;
  objective: string;
  category: MissionCategory;
  serviceType: ServiceType;
  /** Libellé libre lorsque serviceType = "autre". */
  serviceLabel?: string;
  date: ISODate;
  endDate: ISODate;
  location: string;
  establishmentId: ID;
  leaderId: ID;
  teamIds: ID[];
  farmIds: ID[];
  clientIds: ID[];
  plannedInterventions: string[];
  interventionsDone: string[];
  actionItems: MissionAction[];
  stock: MissionStockLine[];
  observedHeadcounts: { farmId: ID; lotLabel: string; count: number }[];
  report: string;
  reportSyncStatus?: SyncStatus;
  /** Dernière mise à jour du rapport et son auteur. */
  reportUpdatedAt?: ISODate;
  reportById?: ID;
  status: MissionStatus;
  reconciledAt?: ISODate;
  /** Type rural : visite de ferme, urgence, ou mission générale. */
  ruralType?: RuralType;
  /** Rapport structuré par rubriques (le champ report en est la version texte). */
  reportSections?: Record<string, string>;
  /** Photos illustrant le rapport (compressées dans le navigateur). */
  photos?: { id: ID; dataUrl: string; caption: string; section?: string; takenAt: ISODate; byId: ID; /** Exclue du rapport imprimé. */ hidden?: boolean }[];
  /** Appel d'urgence : qui, quand, pourquoi, gravité. */
  emergency?: EmergencyCall;
  /** Départ et retour prévus (date et heure), point de rendez-vous. */
  departAt?: string;
  returnAt?: string;
  meetingPoint?: string;
  /** Consignes remises à l'éleveur avant la visite (contention, jeûne, registre…). */
  farmerDirectives?: string;
  /** Consignes à l'équipe (tenue, biosécurité, ordre des visites…). */
  teamDirectives?: string;
  /** Matériel à emporter (hors stock de produits). */
  equipment?: string[];
  /** Estimation chiffrée communiquée au client avant la mission ; reprise à la facturation. */
  estimate?: MissionEstimate;
}

export interface MissionEstimateLine {
  id: ID;
  kind: "transport" | "consultation" | "acte" | "produit";
  label: string;
  qty: number;
  unitPrice: number;
  tariffId?: ID;
  productId?: ID;
}

export interface MissionEstimate {
  lines: MissionEstimateLine[];
  note?: string;
  /** Envoyée ou remise au client. */
  sentAt?: ISODate;
}

export type RuralType = "visite" | "urgence" | "mission";

export interface EmergencyCall {
  calledAt: ISODate;
  caller: string;
  callerPhone: string;
  reason: string;
  animals: string;
  severity: "vitale" | "grave" | "moderee";
  arrivedAt?: ISODate;
}

/* ---------------- Stock ---------------- */

/** Code de catégorie de produit : catégories d'origine (medicament, vaccin…) ou créées par le DG. */
export type ProductCategory = string;

export type NutrientKey =
  | "proteines" | "matieres_grasses" | "cellulose" | "cendres" | "humidite" | "energie"
  | "calcium" | "phosphore" | "sodium" | "lysine" | "methionine"
  | "vit_a" | "vit_d3" | "vit_e" | "vit_k3" | "vit_b1" | "vit_b2" | "vit_b6" | "vit_b12" | "vit_c"
  | "magnesium" | "potassium" | "chlore" | "omega3" | "omega6"
  | "fer" | "zinc" | "cuivre" | "manganese" | "iode" | "selenium" | "cobalt"
  | "vit_b3" | "vit_b5" | "biotine" | "acide_folique" | "choline" | "taurine" | "carnitine";

/** Composition analytique (étiquette du fabricant), pour 1 kg ou 1 L de produit. */
export interface ProductNutrition {
  per: "kg" | "L";
  values: Partial<Record<NutrientKey, number>>;
  /** Contenu d'une unité de vente, en kg ou en L (sac de 15 kg → 15) : sert au prix au kilo. */
  packSize?: number;
}

/** Usage en clinique (injections) : contenance d'un flacon et tarif de l'injection selon l'espèce. */
export interface ClinicUse {
  /** Unité d'utilisation : « ml », « dose », « comprimé »… */
  unit: string;
  /** Nombre d'unités d'utilisation dans une unité de stock (flacon de 100 ml → 100). */
  perStockUnit: number;
  /** Tarif : prix fixe par injection, ou prix par unité utilisée (par ml). */
  pricing: "injection" | "unite";
  defaultPrice: number;
  /** Tarifs par espèce (Chien 5 000, Volaille 2 000…). */
  speciesPrices: { species: string; price: number }[];
  /** Quantité habituelle par injection (pré-remplie). */
  defaultQty?: number;
  /** Jours d'utilisation après ouverture du flacon (facultatif). */
  inUseDays?: number;
  /** Prévenir quand il reste moins de … jours de consommation. */
  alertDays?: number;
}

/** Flacon entamé pour l'usage en clinique : ce qu'il reste dedans. */
export interface OpenContainer {
  id: ID;
  productId: ID;
  lotId: ID;
  lotRef: string;
  establishmentId: ID;
  /** Flacon plein mis en clinique depuis la pharmacie, pas encore entamé. */
  sealed?: boolean;
  /** Emporté en mission : indisponible en clinique jusqu'au rapprochement. */
  missionId?: ID;
  /** Première utilisation (pour un flacon mis en clinique à l'avance). */
  firstUseAt?: ISODate;
  openedAt: ISODate;
  openedById: ID;
  capacity: number;
  remaining: number;
  /** Fin d'utilisation après ouverture. */
  useBy?: ISODate;
  closedAt?: ISODate;
  /** Quantité jetée à la fermeture (fin de flacon, péremption après ouverture). */
  wasted?: number;
  closeReason?: string;
}

/** Produit administré au cabinet pendant une consultation : facturé comme acte, jamais sur l'ordonnance. */
export interface AdministeredItem {
  id: ID;
  productId: ID;
  /** Quantité en unité d'utilisation (ml…). */
  qty: number;
  route: string;
  /** Prix facturé (lié à la ligne d'acte du même id). */
  price: number;
  /** Prélèvements effectués sur les flacons entamés (une fois l'enregistrement fait). */
  draws?: { containerId: ID; qty: number; lotRef: string }[];
}

export interface Product {
  reportFamily?:string;
  id: ID;
  code: string;
  name: string;
  /** Photo du produit (carré réduit, data URL) affichée en miniature. */
  photo?: string;
  /** Composition analytique : aliments, prémix, vitamines, minéraux. */
  nutrition?: ProductNutrition;
  /** Usage en clinique (injections) et tarif par espèce. */
  clinicUse?: ClinicUse;
  category: ProductCategory;
  description: string;
  purchaseUnit: string;
  stockUnit: string;
  saleUnit: string;
  conversion: number; // unités de stock par unité d'achat
  alertThreshold: number;
  purchasePrice: number;
  salePrice: number;
  /** Prix forfaitaires (traitement complet, cure) : « 3 unités pour 1 500 F ». */
  packPrices?: { qty: number; price: number; label?: string }[];
  supplierId: ID;
  /** Précision de la catégorie (ex. vaccins → volaille). */
  subCategory?: string;
  status: "actif" | "inactif";
  form: string;
  /** Principe actif / DCI (notice). */
  activeIngredient?: string;
  /** Espèces ciblées (texte libre issu de la notice). */
  targetSpecies?: string;
  /** Posologie documentée (notice du fabricant). */
  posologie?: string;
  contraIndications?: string;
  conservation?: string;
  /** Fiche harmonisée : effets indésirables, précautions, présentations, conservation. */
  sideEffects?: string;
  precautions?: string;
  presentations?: string;
  storageTemp?: "ambiante" | "moins25" | "refrigere" | "congele";
  lightSensitive?: boolean;
  /** Posologie du fabricant par tranche de poids (ex. 1 comprimé pour 5 kg), utilisée pour proposer la dose. */
  labelDoses?: LabelDose[];
  /** Produit à usage humain — jamais d'extrapolation automatique de posologie. */
  humanUse?: boolean;
  /** Dosage structuré validé pour le calculateur (issu de la notice, pas inventé). */
  dosage?: { perKg: number; unit: string; species?: string; note?: string };
  /** Nom déposé / commercial (si différent du libellé de l'article). */
  brandName?: string;
  laboratory?: string;
  excipients?: string;
  indications?: string;
  /** Concentration réelle du produit : remplace la valeur par défaut de la molécule dans le calculateur. */
  concentration?: { value: number; unit: "mg/mL" | "µg/mL" | "%" | "mg/comprimé" | "UI/mL" | "mg/g" | "g/kg" };
  /** Composition : un ou plusieurs principes actifs de l'Index des molécules. */
  composition?: { moleculeId: string; amount?: number; unit?: string }[];
  /** Voies d'administration autorisées pour ce produit (ex. ["IV"] pour une forme IV uniquement). */
  routes?: string[];
  /** Poudre à reconstituer (flacon) : contenu en principes actifs et volume final après reconstitution. */
  vial?: {
    /** Quantité finale, dans l'unité « unit » (mL par défaut ; g pour une poudre pesée ; kg pour un sac d'aliment ou un prémélange). */
    volumeMl: number;
    unit?: "mL" | "g" | "kg";
    components: { name: string; mg: number }[];
    note?: string;
  };
  /** Délais d'attente de l'étiquette (animaux de rente), en jours. */
  withdrawalMeatDays?: number;
  withdrawalMilkDays?: number;
  /** Rayon de la vue générale (vaccins par espèce, antiparasitaires canins…). */
  shelf?: string;
  /** Autres rayons où le produit apparaît aussi (ex. antiparasitaire canin et félin). */
  shelves?: string[];
  /** Posologies par espèce (notice) pour le calculateur de dose. */
  speciesDoses?: ProductDose[];
  /** Traçabilité : qui a enregistré l'article, qui l'a modifié en dernier. */
  createdById?: ID;
  createdAt?: ISODate;
  updatedById?: ID;
  updatedAt?: ISODate;
  /** Article supprimé du catalogue (masqué partout, historique conservé). */
  deleted?: { at: ISODate; byId: ID; reason: string };
  /**
   * Article vendu au détail, tiré d'un conditionnement d'origine (ex. flacon de 100 ml → 10 × 10 ml).
   * Sur les factures, il porte le nom du produit d'origine et sa contenance, sans mention « reconditionné ».
   */
  repack?: { parentId: ID; perParent: number; sizeLabel: string; /** Durée d'utilisation après ouverture, en jours. */ inUseDays?: number };
}

/** Opération de reconditionnement : un ou plusieurs conditionnements d'origine ouverts et répartis au détail. */
export interface Repackaging {
  bons?:{code:string;clientId:ID;payerId?:ID;bottle?:number;customer:string;date:string;qty:number;unitPrice:number;move:ID;key:string;invoiceId?:ID;billKey?:string;paymentId?:ID}[];
  id: ID;
  code: string;
  date: ISODate;
  establishmentId: ID;
  parentProductId: ID;
  parentLotId: ID;
  parentQty: number;
  childProductId: ID;
  childLotId: ID;
  units: number;
  /** Instantanés au moment de l'ouverture : coût d'achat et prix de vente du conditionnement entier. */
  parentUnitCost: number;
  parentSalePrice: number;
  childSalePrice: number;
  expiryDate: ISODate;
  userId: ID;
  note?: string;
  /** Prix du conditionnement entier atteint par les ventes au détail : constaté par le DG. */
  equivalence?: {qty:number;target:number;parts:{bl:string;invoiceId:ID;qty:number;amount:number}[]};
  thresholdValidatedAt?: ISODate;
  thresholdValidatedById?: ID;
  /** Surplus (au-delà du prix du conditionnement entier) déjà mis de côté dans la caisse de reconditionnement. */
  surplusSetAside?: number;
}

/* ---------------- Index des molécules ---------------- */

export type MoleculeStatus = "brouillon" | "a_valider" | "valide" | "retire";

export interface MoleculeState {
  status: MoleculeStatus;
  version: number;
  validatedById?: ID;
  validatedAt?: ISODate;
  history: { date: ISODate; userId: ID; action: string; note?: string }[];
}

/** Fiche molécule créée dans la clinique (absente de la base fournie). */
export interface DraftMolecule {
  id: ID;
  name: string;
  synonyms: string[];
  family: string;
  indications: string;
  contraindications: string;
  createdById: ID;
  createdAt: ISODate;
  posologies: {
    id: ID;
    species: string;
    scheme: string;
    min: number;
    max: number;
    unit: string;
    bound: "fourchette" | "plafond" | "minimum";
    route: string;
    frequency: string;
    perDay: number | null;
    concValue?: number;
    concUnit?: string;
    alertText?: string;
  }[];
}

export interface CalcLogEntry {
  id: ID;
  date: ISODate;
  userId: ID;
  patientId?: ID;
  productId?: ID;
  moleculeId: string;
  posologyId: string;
  species: string;
  kg: number;
  dose: number;
  result: string;
  copied: string;
}

export interface PharmaState {
  states: Record<string, MoleculeState>;
  drafts: DraftMolecule[];
  calcLog: CalcLogEntry[];
  /** Comptes autorisés à valider une fiche (vétérinaires référents). */
  referentIds: ID[];
  /** v131 : usage (préventif, curatif) classé par un vétérinaire référent, pour la dose relue. */
  purposes?: Record<string, { purpose: DosePurpose; sig: string; byId: ID; at: ISODate }>;
}

export type LotStatus = "disponible" | "reserve" | "quarantaine" | "perime";

export interface StockLot {
  id: ID;
  ref: string;
  productId: ID;
  supplierId: ID;
  establishmentId: ID;
  location: string;
  receivedAt: ISODate;
  expiryDate: ISODate;
  qtyReceived: number;
  qtyAvailable: number;
  unitCost: number;
  status: LotStatus;
  receptionId?: ID;
}

export type MovementType =
  | "reception"
  | "delivrance"
  | "administration"
  | "transfert_sortie"
  | "transfert_entree"
  | "mission_sortie"
  | "mission_retour"
  | "perte"
  | "retour_fournisseur"
  | "correction"
  | "inventaire"
  | "reconditionnement_sortie"
  | "reconditionnement_entree"
  | "stock_initial"
  | "trousse_sortie"
  | "trousse_retour";

export interface StockMovement {
  id: ID;
  date: ISODate;
  productId: ID;
  lotId: ID;
  establishmentId: ID;
  type: MovementType;
  qty: number; // signé : + entrée / - sortie
  userId: ID;
  ref?: EntityRef;
  note: string;
  opKey: string;
}

export interface StockCorrection {
  id: ID;
  date: ISODate;
  lotId: ID;
  productId: ID;
  qtyDelta: number;
  reason: string;
  kind: "correction" | "inventaire" | "perte" | "retour_fournisseur";
  requestedById: ID;
  status: "proposee" | "validee" | "rejetee";
  decidedById?: ID;
  decidedAt?: ISODate;
  inventoryId?: ID;
}

export interface Inventory {
  id: ID;
  code: string;
  date: ISODate;
  establishmentId: ID;
  authorId: ID;
  status: "en_cours" | "propose" | "valide";
  lines: { lotId: ID; expected: number; counted: number | null }[];
  /** Périmètre : inventaire complet, par catégorie ou par nom d'article. */
  scope?: { category?: string; search?: string; label: string };
}

export interface StockTransfer {
  id: ID;
  code: string;
  date: ISODate;
  fromEstablishmentId: ID;
  toEstablishmentId: ID;
  lotId: ID;
  qty: number;
  userId: ID;
  /** effectue = transfert historique direct ; en_transit → recu / recu_ecart = flux avec réception par l'annexe. */
  status: "effectue" | "en_transit" | "recu" | "recu_ecart" | "annule";
  /** Emplacement prévu chez le destinataire. */
  location?: string;
  note?: string;
  receivedQty?: number;
  receivedById?: ID;
  receivedAt?: ISODate;
  receptionNote?: string;
}

/* ---------------- Achats ---------------- */

export interface Supplier {
  id: ID;
  code: string;
  name: string;
  contactName: string;
  phone: string;
  email: string;
  address: string;
  category: string;
  paymentTerms: string;
  status: "actif" | "inactif";
  /** Numéro de compte contribuable (DGI Côte d'Ivoire). */
  ncc?: string;
  rccm?: string;
  /** Commune / quartier et repère. */
  location?: string;
  gps?: string;
  website?: string;
  /** Fournisseur de stock ou prestataire de services (électricité, maintenance, labo…). */
  kind?: "fournisseur" | "prestataire";
  /** Délégués, commerciaux, transitaires… et leurs contacts. */
  intermediaries?: { id: ID; name: string; role: string; company?: string; phone: string; email?: string }[];
}

export type POStatus =
  | "brouillon"
  | "envoyee"
  | "partiellement_recue"
  | "recue"
  | "cloturee"
  | "annulee";

export interface PurchaseOrderLine {
  id: ID;
  /** Produit du catalogue ; vide pour une molécule demandée en cotation (« label »). */
  productId: ID;
  /** Molécule ou produit hors catalogue (demande de cotation). */
  label?: string;
  qtyOrdered: number; // en unité de stock
  unitPrice: number;
  /** Réponse du fournisseur à son devis. */
  quote?: { status: "meme_prix" | "nouveau_prix" | "indisponible"; previousPrice: number; at: ISODate };
}

export interface PurchaseOrder {
  id: ID;
  code: string;
  supplierId: ID;
  establishmentId: ID;
  date: ISODate;
  expectedDate: ISODate;
  lines: PurchaseOrderLine[];
  status: POStatus;
  authorId: ID;
  notes: string;
  /** Ligne de budget imputée. */
  budgetLineId?: ID;
  /** Présentée au DG pour validation ; validée (montant approuvé). */
  submittedAt?: ISODate;
  approval?: { byId: ID; at: ISODate; amount: number; note?: string };
  /** Devis du fournisseur reçu (référence, date). */
  supplierQuote?: { ref: string; at: ISODate; byId: ID };
  /** Commande créée pour remplacer des lignes indisponibles chez un autre fournisseur. */
  fromPoId?: ID;
}

export interface ReceptionLine {
  id: ID;
  poLineId?: ID;
  productId: ID;
  qtyOrdered: number;
  qtyReceived: number;
  lotRef: string;
  expiryDate: ISODate;
  unitCost: number;
  /** Contrôle ligne à ligne avant entrée en stock. */
  check?: { status: "conforme" | "ecart" | "refuse"; note?: string; byId: ID; at: ISODate };
}

export interface Reception {
  id: ID;
  code: string;
  poId?: ID;
  supplierId: ID;
  establishmentId: ID;
  date: ISODate;
  source: "manuel" | "bli_edi";
  deliveryNoteRef: string;
  status: "proposee" | "validee" | "rejetee";
  lines: ReceptionLine[];
  authorId: ID;
  validatedById?: ID;
  validatedAt?: ISODate;
}

/* ---------------- Facturation ---------------- */

export type SourceKind = "consultation" | "hospitalisation" | "formation" | "mission" | "vente";

export interface InvoiceLine {
  id: ID;
  label: string;
  kind: "service" | "produit";
  productId?: ID;
  qty: number;
  unitPrice: number;
  discountPct: number;
  source?: { kind: SourceKind; id: ID; label: string };
  /** Ligne issue du tarif des actes : prix plancher unitaire (limite de négociation, hors DG). */
  tariffId?: ID;
  floorUnit?: number;
  /** v140 : produit donné par la clinique, compris dans le prix de l'acte (pour le délai d'attente). */
  givenProductId?: ID;
  /** v141 : dernier jour du traitement, quand il dure (eau de boisson). Le délai d'attente part de là. */
  givenUntil?: ISODate;
  /** Étape du forfait (avant, pendant, après l'intervention). */
  phase?: CarePhase;
  /** v129 : étape du protocole. */
  stepId?: ID;
}

/** Taxe appliquée à une facture (TVA ou autre), en % du total hors taxes après remises. */
export interface InvoiceTax {
  id: ID;
  label: string;
  ratePct: number;
  /**
   * Droit fixe par tranche de montant (ex. timbre fiscal) au lieu d'un pourcentage :
   * la première tranche dont le plafond couvre le total hors taxes donne le montant ; plafond vide = au-delà.
   */
  brackets?: { upTo: number | null; amount: number }[];
}

/** Régime fiscal de la clinique : taxes disponibles et celles appliquées par défaut aux nouvelles factures. */
export interface TaxSettings {
  /** Libellé du régime (ex. « Réel normal », « Synthétique » ; à confirmer avec le comptable). */
  regime: string;
  taxes: InvoiceTax[];
  /** Taxes cochées par défaut sur une nouvelle facture. */
  defaultIds: ID[];
}

export type QuoteStatus = "brouillon" | "envoye" | "accepte" | "refuse" | "converti";

export interface Quote {
  id: ID;
  code: string;
  clientId: ID;
  patientId?: ID;
  establishmentId: ID;
  date: ISODate;
  validUntil: ISODate;
  lines: InvoiceLine[];
  status: QuoteStatus;
  authorId: ID;
  notes: string;
  /** v133 : intitulé (imprimé, « Objet ») et commentaire interne : pourquoi ce devis. */
  title?: string;
  comment?: string;
  invoiceId?: ID;
  /** Forfait d'origine (devis rapide). */
  packageId?: ID;
  /** v129 : étapes figées au moment du devis. */
  protocol?: { name: string; startDate?: ISODate; steps: ProtocolStep[] };
  /** Devis pour une personne sans fiche (nom libre) : la fiche client est créée quand le devis est accepté et facturé. */
  prospect?: { name: string; phone?: string; animal?: string; species?: string };
}

export type InvoiceStatus =
  | "brouillon"
  | "a_valider"
  | "validee"
  | "partiellement_payee"
  | "payee"
  | "en_retard"
  | "annulee"
  /** v99 : facturée et encaissée avant Cliva (ancien dossier) : hors comptabilité, garde ses lignes pour l'historique et le panier moyen. */
  | "ancien";

export interface Invoice {
  counterTarget?:CounterTarget;
  ruralMission?:ID;ruralFarm?:ID;ruralVisit?:ID;terrainDraws?:{lineId:ID;lotId:ID;qty:number;unit:string}[];
  dispatchRefs?:string[];
  dispatchPayers?:{bl:string;clientId:ID;amount:number}[];
  removedAt?:string;
  linkedRecords?:string[];
  herdRoundId?: ID;
  herdUsage?: {
    productId: ID; name: string; unit: string; capacity: number; qty: number;
    groups: {label:string; count:number; dose:number}[];
    remainder:"keep"|"discard";
    draws?: AdministeredItem["draws"];
    left?: number; wasted?: number;
  }[];
  /** Vente faite sans attendre un accord (remise hors délégation…) : à vérifier par le DG. */
  review?: { reasons: string[]; at: ISODate; byId: ID; doneAt?: ISODate; doneById?: ID };
  id: ID;
  code: string;
  /** Facture d'une saisie de campagne. */
  campaignId?: ID;
  /** "proforma" : document commercial non engageant, hors balance et sans règlement. */
  kind: "facture" | "avoir" | "proforma";
  clientId: ID;
  payerName: string;
  establishmentId: ID;
  date: ISODate;
  dueDate: ISODate;
  lines: InvoiceLine[];
  /** Taxes appliquées à cette vente (copiées du régime au moment de la facture, modifiables tant qu'elle est en brouillon). */
  taxes?: InvoiceTax[];
  status: InvoiceStatus;
  authorId: ID;
  validatedById?: ID;
  validatedAt?: ISODate;
  originalInvoiceId?: ID; // pour un avoir ou une facture issue d'un pro forma
  /** Facture créée à partir de ce document (pro forma converti). */
  convertedToInvoiceId?: ID;
  /** Vente séparée en deux documents : l'autre document et la partie que porte celui-ci. */
  pairId?: ID;
  part?: "actes" | "produits";
  creditNoteIds: ID[];
  /**
   * Distinction FNE / hors FNE (champ informatif de démonstration).
   * La conformité FNE réelle nécessite l'intégration du système officiel —
   * non simulée dans cet environnement.
   */
  fneStatus?: "fne" | "hors_fne" | "non_renseigne";
  /** Numéro de la Facture Normalisée Électronique (FNE) délivré par la plateforme DGI. */
  fneNumber?: string;
  correctionReason?: string;
  /** v99 : classée dans l'ancien dossier (facturée et encaissée avant Cliva). v102 : aussi une vente déjà validée et
   * encaissée dans Cliva, avec ce qu'il faut pour revenir en arrière (statut, encaissements retirés, stock remis). */
  legacy?: { at: ISODate; byId: ID; note?: string; prevStatus?: InvoiceStatus; payments?: Payment[]; restocked?: { lotId: ID; qty: number }[] };
  quoteId?: ID;
  fiscalStatus: "non_concerne_demo" | "a_transmettre_backend";
  notes: string;
  /** v133 : intitulé (imprimé, « Objet ») et commentaire interne : pourquoi cette facture. */
  title?: string;
  comment?: string;
  /** v136 : vente express, faite à partir d'une fiche papier et reliée au dossier ensuite. */
  express?: import("./express").ExpressInfo;
  /** Vente directe au comptoir de la pharmacie. */
  channel?: "comptoir";
  saleInfo?: { species?: string; purpose?: string; sellerId?: ID; /** Client de passage : nom et téléphone notés pour le suivi. */ contact?: { name?: string; phone?: string } };
  discountApprovedById?: ID;
}

/* ---------------- Finances ---------------- */

export type PaymentMethod = "especes" | "mobile_money" | "carte" | "virement" | "cheque";
/** Opérateur Mobile Money (Côte d'Ivoire). */
export type MobileOperator = "orange" | "mtn" | "moov" | "wave";

export type AccountType = "caisse" | "banque" | "mobile_money" | "avance";

export interface Account {
  id: ID;
  name: string;
  /** « avance » : caisse de dépenses confiée à un employé (jamais utilisée pour encaisser les ventes). */
  type: AccountType;
  establishmentId: ID;
  openingBalance: number;
  openingDate: ISODate;
  provider: string;
  /** Caisse de dépenses : employé qui la tient, objet, plafond d'approvisionnement et seuil d'alerte. */
  holderId?: ID;
  purpose?: string;
  ceiling?: number;
  alertAt?: number;
  /** Date jusqu'à laquelle la caisse sert (événement), et clôture. */
  endsOn?: ISODate;
  closedAt?: ISODate;
  /** Dernière alerte de seuil envoyée (évite de répéter la même alerte). */
  alertedAt?: ISODate;
}

/** Caisse de suivi : regroupe des encaissements, des prestations ou des entrées pour suivre une activité. */
export interface CashBox {
  id: ID;
  code: string;
  name: string;
  description?: string;
  color: string;
  /** Objectif à atteindre (facultatif). */
  target?: number;
  /** Compte où se trouve l'argent (facultatif). */
  accountId?: ID;
  active: boolean;
  createdAt: ISODate;
  entries: CashBoxEntry[];
}

export interface CashBoxEntry {
  id: ID;
  kind: "encaissement" | "prestation" | "entree";
  paymentId?: ID;
  invoiceId?: ID;
  lineId?: ID;
  label: string;
  amount: number;
  date: ISODate;
  byId: ID;
}

export interface Payment {
  id: ID;
  code: string;
  date: ISODate;
  /** Encaissement fait pendant une campagne. */
  campaignId?: ID;
  clientId: ID;
  amount: number;
  method: PaymentMethod;
  /** Opérateur, pour un paiement Mobile Money. */
  operator?: MobileOperator;
  accountId: ID;
  kind: "reglement" | "acompte" | "ancienne_creance";
  allocations: { dispatchRef?:string; invoiceId?: ID; receivableId?: ID; amount: number }[];
  reference: string;
  userId: ID;
  opKey: string;
  note: string;
  /** Paiement d'une formation : session et participant concernés. */
  training?: { sessionId: ID; participantId: ID };
}

export interface Expense {
  voidReason?:string;
  id: ID;
  code: string;
  date: ISODate;
  accountId: ID;
  category: string;
  /** Précision de la catégorie de dépense. */
  detail?: string;
  /** Ligne de budget imputée. */
  budgetLineId?: ID;
  label: string;
  amount: number;
  /** « ancien » (v102) : dépense notée dans le cahier avant Cliva, gardée pour l'historique, hors caisse et hors résultat. */
  status: "en_attente" | "approuvee" | "rejetee" | "ancien";
  legacy?: { at: ISODate; byId: ID; prevStatus: "en_attente" | "approuvee"; prevDate: ISODate; note?: string };
  requestedById: ID;
  decidedById?: ID;
  decidedAt?: ISODate;
  withinDelegation: boolean;
  confidential?: boolean;
  /** Justificatif joint (image/scan/PDF — nom + data URL en démo). */
  attachmentName?: string;
  attachmentDataUrl?: string;
  /** Projet auquel la dépense est rattachée. */
  projectId?: ID;
  /** Campagne ou action particulière à laquelle la dépense est rattachée (bilan économique). */
  campaignId?: ID;
  /** Preuves en ligne (Google Drive…). */
  proofLinks?: ProofLink[];
  /** Photos de factures / reçus prises avec le téléphone. */
  photos?: ProofPhoto[];
  /** Mode de paiement (chèque, virement…) et n° de chèque. */
  method?: PaymentMethod;
  reference?: string;
  /** Chèque ou virement passé sur le relevé bancaire. */
  cleared?: boolean;
  /** Charge fixe (loyer, salaires, abonnements…) ou variable (achats, déplacements…). Déduite de la catégorie si absente. */
  nature?: "fixe" | "variable";
  /** Échéance de charge fixe réglée par cette dépense, et sa période (AAAA-MM). */
  fixedChargeId?: ID;
  fixedPeriod?: string;
}

/** Charge fixe à payer à date régulière : rappelée à la direction avant l'échéance. */
export interface FixedCharge {
  id: ID;
  label: string;
  category: string;
  /** Montant habituel (modifiable au paiement). */
  amount: number;
  frequency: "mensuel" | "trimestriel" | "semestriel" | "annuel";
  /** Jour du mois de l'échéance (1 à 28). */
  dueDay: number;
  /** Premier mois concerné (AAAA-MM). */
  startMonth: string;
  /** Rappel autant de jours avant. */
  remindDays: number;
  accountId?: ID;
  active: boolean;
  note?: string;
  createdAt: ISODate;
}

export interface ProofLink {
  id: ID;
  label: string;
  url: string;
  addedById: ID;
  addedAt: ISODate;
}

export interface ProofPhoto {
  id: ID;
  name: string;
  dataUrl: string;
  addedById: ID;
  addedAt: ISODate;
}

export type ProjectStatus = "en_cours" | "suspendu" | "termine";

/** Projet (travaux, campagne, équipement…) auquel on rattache des dépenses. */
export interface Project {
  id: ID;
  code: string;
  name: string;
  description?: string;
  /** Enveloppe prévue (FCFA), facultative. */
  budget?: number;
  startDate?: ISODate;
  endDate?: ISODate;
  status: ProjectStatus;
  ownerId?: ID;
  /** Dossier Drive du projet. */
  driveUrl?: string;
  establishmentId: ID;
  createdAt: ISODate;
}

export type TransferKind = "virement" | "versement" | "retrait" | "approvisionnement" | "restitution";

export interface AccountTransfer {
  id: ID;
  code: string;
  date: ISODate;
  fromAccountId: ID;
  toAccountId: ID;
  amount: number;
  fees: number;
  userId: ID;
  note: string;
  /** Nature : versement d'espèces en banque, retrait, approvisionnement d'une caisse de dépenses… */
  kind?: TransferKind;
  /** N° de bordereau de versement, de chèque ou de reçu. */
  reference?: string;
  photos?: ProofPhoto[];
}

/** Nature d'un financement : compte courant d'associé (remboursable), apport au capital (non remboursable), prêt. */
export type FundingKind = "compte_courant" | "capital" | "pret";

export interface FundingRepayment {
  id: ID;
  date: ISODate;
  amount: number;
  accountId: ID;
  reference?: string;
  byId: ID;
  /** v99 : remboursement fait avant Cliva : déjà sorti, n'enlève rien aux caisses d'aujourd'hui. */
  historical?: boolean;
}

/** Apport d'un associé ou prêt : augmente la trésorerie sans être une recette (hors chiffre d'affaires et résultat). */
export interface Funding {
  id: ID;
  code: string;
  kind: FundingKind;
  /** Associé ou organisme prêteur. */
  lender: string;
  date: ISODate;
  amount: number;
  /** Compte qui reçoit l'argent. */
  accountId: ID;
  reference?: string;
  note?: string;
  /** Date de remboursement prévue (compte courant, prêt). */
  dueDate?: ISODate;
  /** Taux d'intérêt annuel convenu, en % (0 si aucun). */
  interestRate?: number;
  photos?: ProofPhoto[];
  repayments: FundingRepayment[];
  /** v99 : apport fait avant Cliva, déjà consommé : il n'ajoute rien aux caisses d'aujourd'hui, mais reste dû s'il est remboursable. */
  historical?: boolean;
  status: "en_cours" | "rembourse" | "annule";
  cancelReason?: string;
  createdById: ID;
  createdAt: ISODate;
}

export interface CashClosing {
  id: ID;
  date: ISODate;
  accountId: ID;
  expected: number;
  counted: number;
  userId: ID;
  note: string;
  /** L'écart corrige le solde : la caisse repart du montant compté. */
  adjusted?: boolean;
}

/** Clôture d'un mois : contrôles faits, chiffres figés pour le comptable, période verrouillée. */
export interface MonthClosing {
  id: ID;
  /** AAAA-MM */
  month: string;
  closedAt: ISODate;
  byId: ID;
  checks: Record<string, boolean>;
  note?: string;
  snapshot: {
    accounts: { id: ID; name: string; balance: number }[];
    revenueHT: number;
    taxes: number;
    collected: number;
    expenses: number;
    stockValue: number;
    receivables: number;
    payables: number;
    invoices: number;
  };
  reopenedAt?: ISODate;
  reopenReason?: string;
}

export interface CreditRequest {
  id: ID;
  code: string;
  clientId: ID;
  ceiling: number;
  dueDate: ISODate;
  reason: string;
  requestedById: ID;
  date: ISODate;
  status: "en_attente" | "approuve" | "refuse";
  decidedById?: ID;
  decidedAt?: ISODate;
  decisionNote?: string;
  history: { date: ISODate; userId: ID; action: string; note?: string }[];
}

export interface OpeningReceivable {
  id: ID;
  code: string;
  clientId: ID;
  label: string;
  amount: number;
  originDate: ISODate;
}

export interface Salary {
  id: ID;
  userId: ID;
  month: string;
  gross: number;
  net: number;
}

/* ---------------- Relation client ---------------- */

export type TaskStatus = "a_faire" | "en_cours" | "en_attente" | "termine";
export type TaskCategory =
  | "rappel"
  | "impaye"
  | "suivi_consultation"
  | "suivi_hospitalisation"
  | "relance_inactif"
  | "suivi_client"
  | "prospect"
  | "administratif"
  | "equipe"
  | "document";

export interface Task {
  spotlight?:boolean;
  recordKey?:string;
  id: ID;
  title: string;
  description: string;
  assigneeId: ID;
  priority: "basse" | "normale" | "haute" | "urgente";
  dueDate: ISODate;
  status: TaskStatus;
  category: TaskCategory;
  clientId?: ID;
  patientId?: ID;
  result: string;
  history: { date: ISODate; userId: ID; action: string; note?: string }[];
  /** Tâche confiée à un membre de l'équipe (et par qui). */
  assignedById?: ID;
  /** Lien Drive du document produit. */
  driveUrl?: string;
  /** Contrôle par la personne qui a confié la tâche. */
  review?: { status: "a_verifier" | "valide" | "a_reprendre"; byId?: ID; at?: ISODate; note?: string };
}

export interface MessageTemplate {
  id: ID;
  name: string;
  channel: "sms" | "whatsapp" | "email";
  body: string;
  /** Étape de suivi (J0, J3… ou « periodique ») pour les modèles de relance. */
  stage?: string;
  /** Contexte d'usage : clinique compagnie, animaux de rente, prospects, ou général. */
  context?: FollowUpContext | "prospect" | "general";
}

/* ---------------- Suivi client (relances) ---------------- */

export type FollowUpContext = "compagnie" | "rente";
export type FollowUpSource = "consultation" | "hospitalisation" | "mission" | "prospect" | "manuel" | "prise_en_charge" | "prophylaxie" | "vente";
export type TouchOutcome = "rassure" | "a_revoir" | "besoin" | "injoignable" | "rdv_pris";

export interface FollowUpStep {
  /** Jour après l'événement (0, 3, 7…). */
  day: number;
  stage: string;
  label: string;
}

export interface FollowUpSettings {
  steps: FollowUpStep[];
  /** Intervalle des prises de nouvelles périodiques après la dernière étape (jours, 120 à 180). */
  recurringDays: number;
  autoStart: { consultation: boolean; hospitalisation: boolean; mission: boolean };
}

export interface FollowUpTouch {
  id: ID;
  stage: string;
  label: string;
  day: number;
  dueDate: ISODate;
  status: "a_faire" | "fait" | "ignore";
  attempts: number;
  doneAt?: ISODate;
  doneById?: ID;
  channel?: Interaction["channel"];
  outcome?: TouchOutcome;
  note?: string;
}

export interface FollowUpPlan {
  id: ID;
  clientId: ID;
  patientId?: ID;
  farmId?: ID;
  context: FollowUpContext;
  source: FollowUpSource;
  sourceId?: ID;
  /** Libellé lisible : « Consultation CONS-0012 — Rex (otite) ». */
  label: string;
  motif: string;
  startDate: ISODate;
  ownerId: ID;
  establishmentId: ID;
  status: "actif" | "termine" | "arrete";
  stopReason?: string;
  touches: FollowUpTouch[];
  /** Calendrier propre à ce suivi (jours après le départ), quand il diffère du modèle. */
  customDays?: number[];
  /** Prises de nouvelles périodiques propres à ce suivi (jours ; 0 : aucune). */
  recurringDays?: number;
}

/* ---------------- Prospects (entonnoir) ---------------- */

export type ProspectStage = "nouveau" | "contacte" | "besoin_identifie" | "proposition" | "gagne" | "perdu";
export type ProspectSource = "appel" | "whatsapp" | "recommandation" | "reseaux" | "passage" | "terrain";

export interface PreRegistration {
  verifiedAt?:string;
  id: ID;
  request: import("./preRegistration").PreRegRequest;
  receivedAt: ISODate;
  status: "a_traiter" | "client" | "prospect" | "refuse";
  /** Client déjà connu avec ce numéro (signalé à l'arrivée). */
  knownClientId?: ID;
  clientId?: ID;
  patientIds?: ID[];
  /** Exploitation créée ou complétée pour les animaux d'élevage. */
  farmId?: ID;
  prospectId?: ID;
  decidedById?: ID;
  decidedAt?: ISODate;
  note?: string;
}

export interface Prospect {
  id: ID;
  code: string;
  name: string;
  phone: string;
  location: string;
  source: ProspectSource;
  activity: FollowUpContext | "mixte";
  /** Animaux / élevage concernés (texte libre). */
  animals: string;
  need: string;
  difficulties: string;
  stage: ProspectStage;
  nextAction: string;
  nextActionDate?: ISODate;
  estimatedValue: number;
  ownerId: ID;
  establishmentId: ID;
  createdAt: ISODate;
  updatedAt: ISODate;
  lostReason?: string;
  convertedClientId?: ID;
  history: { date: ISODate; userId: ID; action: string; note?: string; channel?: Interaction["channel"] }[];
}

export interface Interaction {
  farmId?:ID;missionId?:ID;urgent?:boolean;quoteId?:ID;
  id: ID;
  clientId: ID;
  /** Relance de suivi à l'origine du contact, le cas échéant. */
  touchId?: ID;
  date: ISODate;
  channel: "sms" | "whatsapp" | "email" | "appel" | "visite";
  summary: string;
  userId: ID;
  simulated: boolean;
}

/* ---------------- Formations ---------------- */

export interface Training {
  id: ID;
  code: string;
  title: string;
  description: string;
  category: string;
  durationDays: number;
  defaultPrice: number;
}

export interface Participant {
  id: ID;
  name: string;
  phone: string;
  /** Client qui paie. Vide : le participant paie lui-même (sa fiche client est créée au premier paiement). */
  payerClientId: ID;
  registeredAt: ISODate;
  attendance: Record<string, boolean>;
  invoiceId?: ID;
  email?: string;
  /** Structure, clinique, ferme ou école. */
  organization?: string;
  profession?: string;
  city?: string;
  /** D'où vient l'inscription. */
  source?: "saisie" | "formulaire";
  /** Pré-inscrit (formulaire reçu), confirmé, ou désisté. */
  status?: "preinscrit" | "confirme" | "desiste";
  /** Montant dû par ce participant (tarif de la session par défaut : remise, bourse, prix early bird…). */
  amountDue?: number;
  /** Accepte de recevoir les messages de la clinique (ressources, prochaines formations). */
  consent?: boolean;
  contacts?: TrainingContact[];
  note?: string;
}

/** Prise de contact avec un participant (appel, WhatsApp, e-mail, message groupé). */
export interface TrainingContact {
  id: ID;
  date: ISODate;
  channel: "appel" | "whatsapp" | "sms" | "email" | "visite";
  note: string;
  byId: ID;
  /** Message groupé dont ce contact fait partie. */
  campaignId?: ID;
}

/** Ressource partagée aux participants (support, enregistrement, dossier Drive, attestation…). */
export interface TrainingResource {
  id: ID;
  title: string;
  url: string;
  /** Quand la partager. */
  when: "avant" | "pendant" | "apres";
  note?: string;
}

/** Dépense prévue ou engagée pour la session (salle, pauses, formateur, supports…). */
export interface TrainingCost {
  id: ID;
  label: string;
  amount: number;
}

/** Message groupé envoyé aux participants (trace). */
export interface TrainingCampaign {
  id: ID;
  date: ISODate;
  byId: ID;
  audience: string;
  template: string;
  recipients: ID[];
}

export interface TrainingSession {
  id: ID;
  code: string;
  trainingId: ID;
  title: string;
  description: string;
  startDate: ISODate;
  endDate: ISODate;
  location: string;
  modality: "presentiel" | "distanciel" | "terrain";
  capacity: number;
  trainers: string[];
  participants: Participant[];
  status: "planifiee" | "ouverte" | "complete" | "terminee" | "annulee";
  price: number;
  history: { date: ISODate; userId: ID; action: string }[];
  /** Lien du formulaire d'inscription (Google Forms ou autre) à diffuser. */
  formUrl?: string;
  /** Lien de la feuille de réponses (Google Sheets), pour l'ouvrir en un clic. */
  sheetUrl?: string;
  resources?: TrainingResource[];
  costs?: TrainingCost[];
  campaigns?: TrainingCampaign[];
}

/* ---------------- Documents ---------------- */

export type DocCategory =
  | "rapport"
  | "analyse"
  | "radiographie"
  | "compte_rendu"
  | "consentement"
  | "ordonnance"
  | "administratif";

export interface DocumentItem {
  id: ID;
  title: string;
  category: DocCategory;
  linked: EntityRef;
  authorId: ID;
  date: ISODate;
  version: number;
  status: "actif" | "archive";
  fileName: string;
  mimeType: string;
  size: number;
  contentText?: string; // contenu fictif pour prévisualisation
  localOnly?: boolean; // fichier sélectionné dans ce navigateur (URL temporaire non persistée)
}

/* ---------------- Dépôt-vente ---------------- */

export type ConsignmentStatus = "en_depot" | "en_tresorerie" | "a_credit" | "solde" | "retourne";

/** Produit confié en dépôt-vente — jamais assimilé automatiquement à une vente encaissée. */
export interface Consignment {
  id: ID;
  code: string;
  clientId: ID;
  productId: ID;
  qty: number;
  unitPrice: number;
  date: ISODate;
  status: ConsignmentStatus;
  note: string;
  history: { date: ISODate; userId: ID; action: string; note?: string }[];
}

/* ---------------- Espace équipe & réunions ---------------- */

export interface StaffPost {
  id: ID;
  authorId: ID;
  date: ISODate;
  text: string;
  /** Information importante épinglée en tête. */
  pinned: boolean;
  missionId?: ID;
  comments: { id: ID; authorId: ID; date: ISODate; text: string }[];
}

export interface Meeting {
  id: ID;
  code: string;
  title: string;
  date: ISODate;
  attendeeIds: ID[];
  /** Compte rendu (rédigé ou généré — toujours modifiable et validé avant diffusion). */
  report: string;
  reportValidated: boolean;
  actionItems: MissionAction[];
}

/* ---------------- Licences (suivi commercial, pas de paiement réel) ---------------- */

export interface LicenceRecord {
  id: ID;
  orgName: string;
  period: string;
  dueDate: ISODate;
  amount: number;
  status: "payee" | "en_attente" | "en_retard";
  history: { date: ISODate; userId?: ID; action: string; amount?: number; note?: string }[];
}

/* ---------------- Veille (hors ligne en démo) ---------------- */

export interface NewsItem {
  id: ID;
  title: string;
  source: string;
  date: ISODate;
  summary: string;
  topic: "sante_animale" | "pharmacie_vet" | "elevage" | "reglementation";
}

/* ---------------- Revue mensuelle des commandes ---------------- */

export interface OrderReview {
  id: ID;
  /** Mois au format YYYY-MM. */
  month: string;
  comment: string;
  userId: ID;
  date: ISODate;
}

/* ---------------- Annonce configurable du tableau de bord ---------------- */

/** Annonce en rotation : publicité d'un partenaire (laboratoire) ou actualité de la clinique. */
export interface Announcement {
  id: ID;
  kind: "pub" | "actualite";
  /** Laboratoire ou partenaire (affiché « Sponsorisé · … »). */
  sponsor?: string;
  title: string;
  text: string;
  /** Image ou GIF animé (data URL). */
  imageDataUrl?: string;
  /** Route interne (/stock) ou adresse web (https://…). */
  link?: string;
  placements: ("dashboard" | "connexion" | "pharmacie" | "bandeau")[];
  from?: ISODate;
  to?: ISODate;
  active: boolean;
  order: number;
  createdAt: ISODate;
  views: number;
  clicks: number;
  /** Campagne diffusée par l'éditeur Cliva (non désactivable par la clinique). */
  platform?: boolean;
  /** Reçue de la console de l'éditeur (serveur ou code de diffusion) : remplacée à chaque réception. */
  fromEditor?: boolean;
}

/* ---------------- Plateforme (éditeur Cliva) ---------------- */

export type ClinicLanguage = "fr" | "en";
export type Clientele3 = "compagnie" | "rente" | "mixte";

/** Indicateurs d'usage d'un mois, anonymisés (aucun nom, aucun dossier, aucun montant). */
export interface UsageMonth {
  month: string;
  activeUsers: number;
  actions: number;
  consultations: number;
  appointments: number;
  sales: number;
  invoices: number;
  /** Nombre d'actions par module (agenda, stock…). */
  modules: Record<string, number>;
}

export interface LicencePayment {
  id: ID;
  date: ISODate;
  amount: number;
  kind: "licence" | "maintenance";
  note?: string;
  /** Pour la maintenance : nouvelle date de fin de couverture. */
  coversUntil?: ISODate;
  /** Mode d'encaissement (en ligne = via l'intégrateur de paiement). */
  method?: "especes" | "virement" | "cheque" | "mobile_money" | "en_ligne";
  /** Frais retenus par l'intégrateur (à passer en dépense). */
  fee?: number;
  reference?: string;
}

/** Lien de paiement en ligne envoyé à un cabinet (licence ou maintenance). */
export interface LicencePaymentLink {
  id: ID;
  kind: "licence" | "maintenance";
  periods: number;
  amount: number;
  reference: string;
  url: string;
  status: "en_attente" | "paye" | "annule";
  createdAt: ISODate;
  /** Créé par l'éditeur, ou demandé par le DG du cabinet. */
  createdBy: "editeur" | "clinique";
  paidAt?: ISODate;
  fee?: number;
}

export type PayProvider = "simule" | "cinetpay" | "paydunya" | "paystack" | "wave";

/** Clinique cliente de la plateforme. */
export interface PlatformClinic {
  id: ID;
  name: string;
  country: string;
  city: string;
  language: ClinicLanguage;
  clientele: Clientele3;
  contactName: string;
  phone: string;
  email: string;
  status: "actif" | "suspendu" | "prospect";
  /** Vente directe de la licence (montant convenu). */
  licencePrice: number;
  soldAt?: ISODate;
  /** Maintenance (petit abonnement). */
  maintenanceAmount: number;
  maintenancePeriod: "mensuel" | "annuel";
  paidUntil?: ISODate;
  payments: LicencePayment[];
  /** Liens de paiement en ligne. */
  links?: LicencePaymentLink[];
  users: number;
  sites: number;
  version: string;
  /** Usage mensuel remonté (démo : chiffres fictifs ; la clinique de la démo est calculée en direct). */
  usage: UsageMonth[];
  /** Clinique de cette démonstration (BIRCOVET). */
  isSelf?: boolean;
  notes?: string;
  createdAt: ISODate;
}

/** Campagne publicitaire poussée par l'éditeur vers les cliniques. */
export interface AdCampaign {
  id: ID;
  title: string;
  sponsor: string;
  text: string;
  imageDataUrl?: string;
  link?: string;
  placements: Announcement["placements"];
  from?: ISODate;
  to?: ISODate;
  active: boolean;
  /** Ciblage : vide = toutes. */
  target: { countries: string[]; languages: ClinicLanguage[]; clienteles: Clientele3[]; clinicIds: ID[] };
  /** Vues et clics par clinique. */
  stats: Record<ID, { views: number; clicks: number }>;
  /** Montant facturé à l'annonceur (facultatif). */
  price?: number;
  createdAt: ISODate;
}

export interface PlatformOffer {
  licencePrice: number;
  maintenanceAmount: number;
  maintenancePeriod: "mensuel" | "annuel";
  /** Jours de tolérance après l'échéance de maintenance. */
  graceDays: number;
  notes: string;
  /** Paiement en ligne des licences et de la maintenance (compte marchand de l'éditeur). */
  online?: { enabled: boolean; provider: PayProvider; feeRate: number };
}

export interface PlatformState {
  editor: User;
  clinics: PlatformClinic[];
  campaigns: AdCampaign[];
  offer: PlatformOffer;
}

export interface Promo {
  active: boolean;
  title: string;
  text: string;
  imageDataUrl?: string;
  link?: string;
  from?: ISODate;
  to?: ISODate;
}

/* ---------------- Transverse ---------------- */

export interface AuditEntry {
  id: ID;
  date: ISODate;
  userId: ID;
  module: string;
  action: string;
  target: string;
  oldValue?: string;
  newValue?: string;
  reason?: string;
  decision?: string;
  /** Fonction de l'auteur au moment de l'action (Vétérinaire, Assistant…). */
  role?: string;
}

/** Élément supprimé : qui, quand, pourquoi, et une copie pour pouvoir le rétablir. */
export interface TrashItem {
  id: ID;
  kind: "produit" | "consultation";
  refId: ID;
  /** Libellé lisible (code et nom). */
  label: string;
  deletedAt: ISODate;
  deletedById: ID;
  deletedByRole: string;
  reason: string;
  /** Qui avait enregistré l'élément, et quand. */
  createdById?: ID;
  createdAt?: ISODate;
  /** Copie complète (JSON) quand l'élément est retiré de la base ; absente quand il est seulement masqué. */
  snapshot?: string;
  /** Ce qui a été fait en même temps (stock remis à zéro, ordonnances non délivrées retirées…). */
  effects?: string;
  restoredAt?: ISODate;
  restoredById?: ID;
}

/** Disposition de l'accueil propre à chaque personne. */
export type DashboardSpan = 4 | 6 | 8 | 12;
export interface DashboardPrefs {
  userId: ID;
  views: Partial<Record<"clinique" | "rural" | "gestion", { id: string; span: DashboardSpan; hidden?: boolean }[]>>;
  /** Graphiques épinglés depuis le module Graphiques. */
  charts: string[];
  /** Blocs masqués dans Rapports et statistiques (rapports à la carte). */
  reportHidden?: string[];
  updatedAt: ISODate;
}

/** Posologie d'un produit pour une espèce (notice), utilisée par le calculateur de dose. */
/** v131 : usage d'une posologie. */
export type DosePurpose = "traitement" | "prevention" | "les_deux";

export interface LabelDose {
  purpose?: DosePurpose;
  /** Espèce visée (vide : toutes celles du produit). */
  species?: string;
  qty: number;
  /** comprimé, mL, pipette, sachet, g, goutte… */
  unit: string;
  /** Kilos (0 quand la dose va dans l'eau). */
  perKg: number;
  /** v141 : dose pour ce nombre de litres d'eau de boisson, au lieu des kilos. */
  perWater?: number;
  frequency?: string;
  duration?: string;
  /** Poids minimal et maximal couverts par la notice (kg). */
  minKg?: number;
  maxKg?: number;
  note?: string;
}

export interface ProductDose {
  species: import("./pharma/model").SpeciesCode;
  purpose?: DosePurpose;
  min: number;
  max?: number;
  /** mg/kg, µg/kg, g/kg, mL/kg, UI/kg, mg/L, g/L */
  unit: string;
  route?: string;
  frequency?: string;
  duration?: string;
  note?: string;
}

export interface AppNotification {
  id: ID;
  date: ISODate;
  title: string;
  body: string;
  level: "info" | "succes" | "alerte" | "critique";
  read: boolean;
  link?: string;
  /** Destinataires ciblés (sinon : visible par tous). */
  toUserIds?: ID[];
  toRoles?: RoleId[];
  /** Lu par (lecture individuelle). */
  readBy?: ID[];
  /** Afficher aussi en notification push du navigateur. */
  push?: boolean;
  /** Règle d'alerte à l'origine. */
  rule?: string;
}

export interface SyncOp {
  id: ID;
  opKey: string;
  date: ISODate;
  label: string;
  kind: "note_patient" | "rapport_mission" | "note_client";
  entity: EntityRef;
  payload: { text: string };
  status: "en_attente" | "synchronise" | "conflit";
  conflict?: { remoteText: string; remoteAuthor: string };
  syncedAt?: ISODate;
  userId: ID;
}

export interface AIMessage {
  id: ID;
  role: "user" | "assistant";
  content: string;
  date: ISODate;
  scenario?: string;
  draftStatus?: "brouillon" | "accepte" | "rejete" | "modifie";
  references?: { label: string; href?: string }[];
}

export interface AIConversation {
  id: ID;
  title: string;
  date: ISODate;
  messages: AIMessage[];
}

/** Personnalisation visuelle de la plateforme (par organisation). */
export interface Branding {
  /** Nom de la plateforme affiché (ex. « Cliva »). */
  platformName: string;
  /** Signature / slogan affiché dans l'interface. */
  slogan: string;
  /** Logo personnalisé (data URL, conservé dans les paramètres de l'organisation). */
  logoDataUrl: string;
  colors: { primary: string; secondary: string; tertiary: string };
  font: "outfit" | "inter" | "dm-sans" | "system";
  /** Choix explicite de l'ancien vert Cliva (sinon ces couleurs passent à la palette « Nuit & lime »). */
  classic?: boolean;
}

export type EquipmentCondition = "neuf" | "bon" | "use" | "panne" | "reforme";

/** Matériel de la clinique (immobilisation) : ce qui est là et ce qu'il a coûté. */
export interface Equipment {
  id: ID;
  code: string;
  establishmentId: ID;
  name: string;
  category: string;
  brand?: string;
  serial?: string;
  location?: string;
  quantity: number;
  /** Montant d'achat unitaire (FCFA). */
  unitCost: number;
  purchaseDate?: ISODate;
  supplier?: string;
  condition: EquipmentCondition;
  warrantyUntil?: ISODate;
  nextMaintenance?: ISODate;
  invoiceUrl?: string;
  notes?: string;
  createdAt: ISODate;
  updatedAt: ISODate;
}

/** Filigrane imprimé en travers des documents (factures, ordonnances, rapports…). */
export interface Watermark {
  enabled: boolean;
  text: string;
  /** Opacité en % (3 à 40). */
  opacity: number;
  withLogo: boolean;
  /** v96 : ce qui est imprimé. Absent = ancien réglage (texte, plus le logo si `withLogo`). */
  mode?: "texte" | "logo" | "les_deux";
}

export type InternalDuty = "positions"|"processes"|"leaves"|"tasks"|"announcements";
export interface Settings {
  /** v133 : correction du poids estimé selon l'état corporel (%), choisie par un vétérinaire de la clinique. Vide : aucune correction. */
  weightStates?: { veryThin?: number; thin?: number; fat?: number; byId: ID; at: ISODate };
  /** v110 : symbole et noms des niveaux de clients. */
  clientStars?: import("./clientStars").StarSettings;
  removalRules?:Record<string,Partial<Record<import("./removal").RemovalKind,import("./removal").RemovalMode>>>;
  internalDuties?:Record<string,{role:RoleId;duties:InternalDuty[]}>;
  /** v101 : liens des dossiers du Google Drive de la clinique (un par type de document), pour ouvrir le bon dossier en un clic. */
  driveFolders?: Partial<Record<string, string>>;
  /** v106 : rayons de la pharmacie propres à la clinique (ajoutés, renommés, masqués). */
  shelves?: import("./pharma/shelves").ShelfSettings;
  /** v104 : doses par groupe saisies par l'équipe pour un produit (ex. 4 ml adultes, 2 ml jeunes), reprises la fois suivante. */
  groupDoses?: Record<string, { label: string; dose: number }[]>;
  /** Licence installée (clé signée par l'éditeur). Sans licence : toutes les fonctions (usage propre, démonstration). */
  licence?: { key: string; payload: import("./licence").LicencePayload; installedAt: ISODate; byId: ID };
  /** v121 : pages et fonctions ouvertes, fermées ou à l'essai, réglées par l'éditeur (contenu signé). */
  opening?: { policy: import("./opening").OpeningPolicy; installedAt: ISODate };
  /** Dernier envoi des compteurs d'usage à l'éditeur. */
  usageSentAt?: ISODate;
  /** Clés révoquées par l'éditeur (apprises du serveur). */
  revokedLicenceIds?: string[];
  /** Dernier jour d'une période clôturée : rien ne s'y ajoute ni ne s'y modifie, sauf par le DG (tracé). */
  lockedUntil?: ISODate;
  /** Modules coupés temporairement par la direction (bug en attente de correction). */
  disabledModules?: { module: string; reason: string; at: ISODate; byId: ID }[];
  /**
   * Mode maintenance de toute l'application (mise à jour, bug grave) : « lecture » = tout le monde consulte, personne
   * n'enregistre sauf le DG ; « fermee » = seul le DG accède à Cliva. Appliqué aussi par le serveur.
   */
  /** Dernière réception des publicités de l'éditeur. */
  adsReceivedAt?: ISODate;
  /** La clinique accepte d'envoyer à l'éditeur la liste des maladies comptées (sans aucun nom de client ou d'animal). */
  shareHealthStats?: boolean;
  /** v124 : pages utilisées comptées et envoyées à l'éditeur (des nombres). Coupé seulement si « false ». */
  sharePageUse?: boolean;
  /** v133 : minutes d'inactivité avant la déconnexion automatique (5 à 60, 15 par défaut). Appliqué aussi par le serveur. */
  sessionIdleMin?: number;
  /** Repères de reproduction par espèce (durée du cycle, de la gestation), saisis par la clinique. */
  reproRefs?: Record<string, { cycleDays?: number; gestationDays?: number }>;
  /** Bornes des constantes des nouveau-nés par espèce, saisies par la clinique (à valider). */
  youngBounds?: Record<string, Record<string, { min?: number; max?: number }>>;
  maintenance?: { active: boolean; mode: "lecture" | "fermee"; message: string; until?: string; at: ISODate; byId: ID };
  /** Filigrane des documents imprimables. */
  watermark?: Watermark;
  /** RDV soumis à l'accord du praticien. */
  apptApproval?: ApptApprovalSettings;
  /** Familles de recettes (regroupements d'actes et de catégories de produits) pour l'analyse. */
  revenueFamilies?: RevenueFamily[];
  clinicName: string;
  legalName: string;
  address: string;
  phone: string;
  email: string;
  currency: "XOF";
  dateFormat: "dd/MM/yyyy" | "dd MMM yyyy";
  compactTables: boolean;
  productCategories: string[];
  expenseCategories: string[];
  expiryAlertDays: number;
  discountDelegationPct: number;
  expenseDelegationAmount: number;
  reminderDefaultHours: number;
  reminderDefaultChannel: Reminder["channel"];
  vaccineReminderNote: string;
  notifyLowStock: boolean;
  notifyExpiry: boolean;
  notifyOverdueInvoices: boolean;
  notifyTasks: boolean;
  documentFooter: string;
  /** Identité légale et pied de page des documents (factures, ordonnances, comptes rendus, PDF). */
  docTemplate?: DocTemplate;
  /** Pages et réseaux sociaux du cabinet, rappelés au pied des documents imprimés. */
  social?: SocialLinks;
  /** Phrases préenregistrées ajoutées par la clinique pour la saisie rapide (motif, constat, échange). */
  quickPresets?: Partial<Record<"motif" | "constat" | "discussion", string[]>>;
  /** Normes des constantes ajustées par la clinique (par espèce). */
  vitalNorms?: Record<string, Partial<{ tMin: number; tMax: number; hrMin: number; hrMax: number; rrMin: number; rrMax: number }>>;
  /** Anniversaires des animaux : délai, offre et message. */
  birthday?: BirthdaySettings;
  invoicePrefix: string;
  /** Lien d'inscription envoyé aux propriétaires : numéro WhatsApp qui reçoit les demandes. */
  registration?: { whatsapp: string; welcome?: string };
  /** Par défaut, deux documents de vente : consultation et actes d'un côté, pharmacie et produits de l'autre. */
  splitSales?: boolean;
  /** Facture : les produits injectés ou administrés au cabinet sont-ils détaillés ? Par défaut, une seule ligne « Soins » ; le détail reste dans le dossier médical. */
  careInvoiceDetail?: boolean;
  /** Régime fiscal et taxes (TVA ou autres) ; absent : factures sans taxe. */
  tax?: TaxSettings;
  quotePrefix: string;
  branding: Branding;
  /** Encart publicitaire optionnel du tableau de bord. */
  promo: Promo;
  /** Cadence et déclenchement des relances de suivi client. */
  followUp?: FollowUpSettings;
  /** Règles d'alerte paramétrables. */
  alertRules?: AlertRule[];
  /** v114 : alertes de l'agenda (veille, jour même, à l'approche). */
  agendaAlerts?: Partial<import("./agendaAlerts").AgendaAlertSettings>;
  /** Seuils de catégorie d'éleveur (effectif par espèce, chiffre d'affaires). */
  farmScale?: FarmScaleSettings;
  /** Libellés personnalisés des catégories de produits. */
  categoryLabels?: Record<string, string>;
  /** Précisions (sous-catégories) par catégorie : produits et dépenses. */
  categoryDetails?: Record<string, string[]>;
  expenseDetails?: Record<string, string[]>;
  /** Sous-rôles créés par le DG à partir d'un rôle de base. */
  subRoles?: SubRole[];
  /**
   * Double authentification obligatoire (réglage du DG) : rôles concernés et date de début.
   * Absent = désactivée (par défaut). Avant la date : simple bandeau d'information ; après : activation demandée à la connexion.
   */
  twoFactorPolicy?: { roles: CoreRoleId[]; from?: ISODate };
  /** Matrice des droits modifiée par le DG (lettres r f c u v d e a par module ; f = voir les chiffres). */
  permissions?: Partial<Record<RoleId, Partial<Record<string, string>>>>;
  /** Sous-modules (pages du menu) masqués pour un rôle, même s'il a le droit sur le module : chemins des pages. */
  hiddenPages?: Partial<Record<RoleId, string[]>>;
  /** Libellés et descriptions des rôles modifiés. */
  roleLabels?: Partial<Record<RoleId, { label?: string; description?: string }>>;
}

export interface HerdTemplate {
  id:string;
  label:string;
  unitPrice:number;
  categories:string[];
  items:{productId:string;name:string;unit:string;capacity:number;doses:number[]}[];
  archived:boolean;
}

export interface DemoDB {
  voidReceipts?:{id:string;payment:Payment;at:string;by:string;reason:string}[];
  staffBriefs?:{day:string;at:string;rows:ReturnType<typeof import("./dailyOps").clStaffDay>}[];
  herdTemplates?:HerdTemplate[];
  /** Frais de déplacement remis aux intervenants (hors comptabilité). */
  travelFees?: TravelFee[];
  /** v105 : appels et demandes reçus (client ou interne), envoyés aux collègues choisis. */
  clientRequests?: ClientRequest[];
  bonusProposals?: BonusProposal[];
  bonusRules?: BonusRules;
  litters?: Litter[];
  /** v121 : avis donnés sur les fonctions à l'essai. */
  /** v124 : pages ouvertes par mois (13 mois gardés). */
  pageUse?: import("./pageUse").PageUseMonth[];
  pilotFeedback?: (import("./opening").PilotFeedback & { sentAt?: ISODate })[];
  /** v120 : dossiers de reproduction et repères relus par la clinique, par espèce. */
  reproCases?: ReproCase[];
  reproValidation?: Partial<Record<string, { hash: string; byId: ID; at: ISODate; hours: Partial<Record<string, number>> }>>;
  examReports?: ExamReport[];
  /** Analyses de sang (hématologie, biochimie). */
  labResults?: LabResult[];
  clinicDays?: ClinicDay[];
  /** Termes ajoutés par la clinique au lexique vétérinaire. */
  lexiconTerms?: { id: ID; term: string; cat: import("./lexicon").LexiconCat; def: string; syn?: string; authorId: ID; updatedAt: ISODate }[];
  schemaVersion: number;
  seededAt: ISODate;
  users: User[];
  establishments: Establishment[];
  clients: Client[];
  patients: Patient[];
  farms: Farm[];
  appointments: Appointment[];
  unavailabilities: Unavailability[];
  consultations: Consultation[];
  prescriptions: Prescription[];
  hospitalizations: Hospitalization[];
  missions: Mission[];
  products: Product[];
  lots: StockLot[];
  movements: StockMovement[];
  corrections: StockCorrection[];
  inventories: Inventory[];
  stockTransfers: StockTransfer[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  receptions: Reception[];
  quotes: Quote[];
  /** Trousses et caisses (schéma v31). */
  kits?: Kit[];
  /** Tarifs des actes et forfaits (schéma v30). */
  tariffs?: ActTariff[];
  carePackages?: CarePackage[];
  invoices: Invoice[];
  payments: Payment[];
  accounts: Account[];
  expenses: Expense[];
  accountTransfers: AccountTransfer[];
  /** Flacons entamés pour l'usage en clinique. */
  openContainers?: OpenContainer[];
  /** Apports des associés et prêts (financement de la trésorerie). */
  fundings?: Funding[];
  closings: CashClosing[];
  /** Clôtures mensuelles. */
  monthClosings?: MonthClosing[];
  credits: CreditRequest[];
  openingReceivables: OpeningReceivable[];
  salaries: Salary[];
  tasks: Task[];
  templates: MessageTemplate[];
  interactions: Interaction[];
  followUps: FollowUpPlan[];
  pharma?: PharmaState;
  announcements?: Announcement[];
  /** Factures fournisseurs et prestataires (dettes) et leurs règlements. */
  bills?: SupplierBill[];
  /** Demandes d'aval adressées au directeur. */
  approvals?: ApprovalRequest[];
  /** Protocoles et fiches internes. */
  protocols?: Protocol[];
  /** Liens externes (Google Drive, Docs, Sheets, Maps…) rattachés aux dossiers. */
  links?: ExternalLink[];
  /** Fiches d'autopsie (toutes espèces, animal seul ou lot). */
  necropsies?: Necropsy[];
  campaigns?: Campaign[];
  /** Pré-inscriptions reçues par lien (propriétaire ou éleveur), à valider. */
  preRegistrations?: PreRegistration[];
  /** Bibliothèque : documents de référence rangés ailleurs (Drive…), internes ou à partager aux clients. */
  library?: LibraryItem[];
  /** Charges fixes et leurs échéances. */
  fixedCharges?: FixedCharge[];
  /** Actions d'anniversaire déjà faites (vœux, offre, publication). */
  birthdayActions?: BirthdayAction[];
  /** Registre des comptes rendus (réunions, visites, missions, rendez-vous extérieurs…). */
  writtenReports?: WrittenReport[];
  /** Alertes déjà envoyées (clé de déduplication → date). */
  alertLog?: Record<string, string>;
  /** Éléments déjà signalés, par règle et destinataires : une alerte ne revient que pour du nouveau. */
  /** v114 : alertes d'agenda déjà envoyées (identifiant → jour), pour ne jamais les répéter. */
  agendaAlertLog?: Record<string, ISODate>;
  alertSeen?: Record<string, { labels: string[]; at: ISODate; v?: 2 }>;
  /** Traitements suivis (hospitalisation ou domicile). */
  treatments?: TreatmentCourse[];
  /** Congés, permissions et absences du personnel. */
  leaves?: LeaveRequest[];
  /** Liaison Google Agenda par utilisateur et événements envoyés (simulés dans la démo). */
  gcal?: GcalState;
  /** Reconditionnements (conditionnement d'origine réparti en unités de détail). */
  repackagings?: Repackaging[];
  /** Événements d'agenda personnels ou partagés (réunions, tâches, rappels…), avec leur visibilité. */
  agendaEvents?: AgendaEvent[];
  /** Organigramme : postes, fiches de poste et interactions. */
  orgPositions?: OrgPosition[];
  /** Fiches de process internes et externes (procédures de travail). */
  processes?: ProcessSheet[];
  /** Objectifs individuels du personnel. */
  objectives?: StaffObjective[];
  /** Évaluations (notes) du personnel. */
  evaluations?: StaffEvaluation[];
  /** Budgets préparés par l'équipe et validés par le DG. */
  budgets?: Budget[];
  /** Caisses de suivi. */
  cashBoxes?: CashBox[];
  /** Consultations et prises en charge en élevage. */
  careCases?: CareCase[];
  /** Index thérapeutique propre à la clinique (posologies de référence importées ou saisies). */
  drugIndex?: DrugIndexState;
  /** Modèles de programmes de prophylaxie. */
  prophylaxisPrograms?: ProphylaxisProgram[];
  /** Programmes de prophylaxie appliqués (élevages et animaux de compagnie). */
  prophylaxisPlans?: ProphylaxisPlan[];
  /** Bibliothèque de conseils aux propriétaires (consultations, ordonnances). */
  adviceTemplates?: AdviceTemplate[];
  petFoods?: PetFood[];
  nutritionPlans?: NutritionPlan[];
  toxValidation?: ToxValidation;
  /** v119 : animaux d'élevage, validé à part. */
  toxFarmValidation?: ToxValidation;
  feedIngredients?: FeedIngredient[];
  farmRations?: FarmRation[];
  /** v100 : relevés d'aliment, d'eau et de poids, suivis à distance. */
  feedLogs?: FeedLog[];
  /** v100 : pesées du cheptel par catégorie, extrapolées à l'effectif. */
  herdWeighings?: HerdWeighing[];
  /** v100 : lots de synchronisation des chaleurs et d'insémination. */
  reproBatches?: ReproBatch[];
  trash?: TrashItem[];
  dashboardPrefs?: DashboardPrefs[];
  /** Espace éditeur Cliva (en production : base séparée, hors des données des cliniques). */
  platform?: PlatformState;
  /** Tutoriels vidéo du Centre d'aide. */
  tutorials?: Tutorial[];
  /** Projets auxquels on rattache des dépenses. */
  projects?: Project[];
  /** Inventaire du matériel (équipements, mobilier, informatique…) avec montant d'achat. */
  equipment?: Equipment[];
  /** Dossiers administratifs (registre, répertoire Drive, obligations). */
  adminFiles?: AdminFile[];
  adminDirectory?: AdminDirectoryEntry[];
  adminObligations?: AdminObligation[];
  prospects: Prospect[];
  trainings: Training[];
  sessions: TrainingSession[];
  documents: DocumentItem[];
  audit: AuditEntry[];
  notifications: AppNotification[];
  syncQueue: SyncOp[];
  aiConversations: AIConversation[];
  consignments: Consignment[];
  staffPosts: StaffPost[];
  meetings: Meeting[];
  licences: LicenceRecord[];
  news: NewsItem[];
  orderReviews: OrderReview[];
  settings: Settings;
  counters: Record<string, number>;
}

export interface SessionState {
  userId: ID | null;
  establishmentId: ID | null;
  offline: boolean;
}

/** Contexte d'exécution d'une action simulée. */
export interface ActionCtx {
  user: User;
  establishmentId: ID;
  offline: boolean;
  now: ISODate;
  /** Clé unique de l'opération : idempotence + identifiants déterministes (mêmes ids côté client et serveur). */
  opKey: string;
}

export type ServiceResult<T = undefined> =
  | { ok: true; db: DemoDB; message?: string; data?: T }
  | { ok: false; error: string };

/* ---------------- Suivi des traitements ---------------- */

export type TreatmentSetting = "hospitalisation" | "domicile";

/** Une prise prévue (jour + créneau) et ce qui a été fait. */
export interface DoseLog {
  id: ID;
  day: ISODate; // AAAA-MM-JJ
  slot: string; // HH:MM prévu
  status: "donne" | "manque" | "refuse";
  /** Membre de l'équipe (clinique) ou propriétaire (domicile). */
  by: "equipe" | "proprietaire";
  userId: ID; // saisi par
  at: ISODate;
  channel?: "sur_place" | "appel" | "whatsapp" | "sms" | "visite";
  note?: string;
}

export interface EvolutionNote {
  id: ID;
  date: ISODate;
  trend: "amelioration" | "stable" | "aggravation" | "gueri";
  text: string;
  source: "clinique" | "proprietaire";
  userId: ID;
}

export interface TreatmentCourse {
  id: ID;
  code: string;
  patientId: ID;
  clientId: ID;
  setting: TreatmentSetting;
  hospitalizationId?: ID;
  consultationId?: ID;
  label: string; // médicament ou soin
  productId?: ID;
  dose: string;
  route: string;
  slots: string[]; // horaires des prises, ex. ["08:00","20:00"]
  startDate: ISODate;
  days: number;
  vetId: ID;
  /** Assistant responsable (clinique) ou contact du propriétaire (domicile). */
  responsibleId?: ID;
  instructions?: string;
  /** « prevu » : prescrit à la consultation, à démarrer (le propriétaire n'a pas encore les produits). */
  status: "prevu" | "actif" | "termine" | "arrete";
  stopReason?: string;
  doses: DoseLog[];
  evolution: EvolutionNote[];
  createdAt: ISODate;
  /** Plan de traitement : les molécules prescrites ensemble pour le même animal partagent cet identifiant. */
  planId?: ID;
  /** Ligne d'ordonnance d'origine (traitement créé depuis la prescription). */
  prescriptionId?: ID;
  /** Reprise programmée (1, 2…) d'un médicament de l'ordonnance : date fixée, à faire ce jour-là. */
  repeatIndex?: number;
}

/* ---------------- Personnel ---------------- */

export type LeaveKind = "conge" | "permission" | "maladie" | "formation" | "autre";

export interface LeaveRequest {
  id: ID;
  userId: ID;
  kind: LeaveKind;
  start: ISODate; // AAAA-MM-JJ
  end: ISODate;
  /** Permission de quelques heures (heures de début/fin). */
  hours?: { from: string; to: string };
  reason: string;
  status: "en_attente" | "approuvee" | "refusee" | "annulee";
  requestedAt: ISODate;
  decidedById?: ID;
  decidedAt?: ISODate;
  decisionNote?: string;
  unavailabilityId?: ID;
}

/* ---------------- Google Agenda ---------------- */

export interface GcalReminder {
  amount: number;
  unit: "minutes" | "heures" | "jours" | "semaines";
  /** popup = notification sur le téléphone ou l'ordinateur ; email = e-mail de Google. */
  method: "popup" | "email";
}

export interface GcalRecurrence {
  freq: "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";
  interval: number;
  /** Nombre total d'occurrences. */
  count: number;
}

export interface GcalSettings {
  connected: boolean;
  account?: string;
  calendar: string;
  /** Rappels proposés par défaut pour chaque événement envoyé. */
  defaults: GcalReminder[];
  syncAppointments: boolean;
  /** Mes événements d'agenda individuels (créés par moi). */
  syncEvents?: boolean;
  syncProphylaxis: boolean;
  syncVaccines: boolean;
  /** minimal : ni nom de client, ni note clinique dans Google. */
  privacy: "minimal" | "detaille";
  connectedAt?: ISODate;
}

export interface GcalSentEvent {
  id: ID;
  /** Élément de Cliva : rdv:<id>, prophylaxie:<plan>:<étape>, vaccin:<patient>:<vaccin>. */
  ref: string;
  userId: ID;
  title: string;
  start: string;
  end: string;
  reminders: GcalReminder[];
  recurrence?: GcalRecurrence;
  /** Identifiant que Google renverrait (simulé dans la démo). */
  googleId: string;
  sentAt: ISODate;
  updatedAt?: ISODate;
}

export interface GcalState {
  settings: Record<ID, GcalSettings>;
  sent: GcalSentEvent[];
}

/* ---------------- Organisation : organigramme et fiches de process ---------------- */

export type TaskFrequency = "quotidien" | "hebdomadaire" | "mensuel" | "ponctuel";

export interface OrgInteraction {
  id: ID;
  kind: "interne" | "externe";
  /** Poste avec qui ce poste travaille (interne). */
  withPositionId?: ID;
  /** Partenaire extérieur (externe) : clients, fournisseurs, laboratoires, services vétérinaires… */
  partner?: string;
  subject: string;
  frequency?: string;
}

/** Un poste de l'organigramme, avec sa fiche de poste. */
export interface OrgPosition {
  id: ID;
  title: string;
  department: string;
  /** Poste supérieur (rattachement hiérarchique) ; absent pour la direction. */
  parentId?: ID;
  /** Membres de l'équipe qui occupent ce poste. */
  holderIds: ID[];
  /** Poste qui assure le remplacement pendant les congés. */
  backupId?: ID;
  mission: string;
  tasks: { id: ID; text: string; frequency: TaskFrequency }[];
  responsibilities: string[];
  skills: string[];
  interactions: OrgInteraction[];
  /** Règle de congés du poste (ex. « jamais en même temps que l'autre assistant »). */
  leaveRule?: string;
  order: number;
  updatedAt: ISODate;
}

export type ProcessScope = "interne" | "externe";

export interface ProcessStep {
  id: ID;
  text: string;
  /** Poste qui réalise l'étape. */
  positionId?: ID;
  /** Délai ou moment (« le jour même », « sous 48 h »). */
  delay?: string;
  /** Écran de Cliva ou outil utilisé. */
  tool?: string;
}

/** Fiche de process : qui fait quoi, dans quel ordre, avec quels documents. */
export interface ProcessSheet {
  id: ID;
  code: string;
  title: string;
  scope: ProcessScope;
  domain: string;
  objective: string;
  /** Ce qui déclenche le process. */
  trigger: string;
  ownerPositionId?: ID;
  steps: ProcessStep[];
  documents: string[];
  indicators: string[];
  /** Questions fréquentes : l'assistant s'en sert pour répondre aux utilisateurs. */
  faq: { q: string; a: string }[];
  keywords: string[];
  status: "brouillon" | "valide" | "archive";
  version: number;
  authorId: ID;
  validatedById?: ID;
  updatedAt: ISODate;
}

export interface StaffObjective {
  id: ID;
  userId: ID;
  title: string;
  /** Indicateur mesurable (ex. « relances effectuées », « ventes comptoir »). */
  metric: string;
  target: number;
  current: number;
  unit: string;
  period: string; // ex. « T4 2026 »
  dueDate: ISODate;
  status: "en_cours" | "atteint" | "non_atteint" | "abandonne";
  reviews: { id: ID; date: ISODate; byId: ID; text: string; value?: number }[];
  createdById: ID;
  createdAt: ISODate;
  /** Début de la période mesurée (par défaut : la date de création). */
  startDate?: ISODate;
  /** Mesure automatique à partir de l'activité dans Cliva (sinon : saisie aux points d'étape). */
  auto?: string;
  /** Importance dans le score global du collaborateur (1 = normale, 2 = forte, 3 = prioritaire). */
  weight?: number;
  /** Objectifs fixés ensemble (même lot). */
  batchId?: ID;
}

/* ---------------- Alertes, avals, protocoles, liens ---------------- */

export interface AlertRule {
  key: string;
  enabled: boolean;
  /** Paramètre chiffré de la règle (jours, heures…). */
  threshold: number;
  /** Rôles destinataires. */
  roles: RoleId[];
  /** Prévenir aussi la personne concernée (responsable, assigné…). */
  owner: boolean;
  push: boolean;
}

export interface ApprovalRequest {
  removal?:{kind:import("./removal").RemovalKind;reason:string;version:string};
  id: ID;
  code: string;
  refKind: "mission" | "rapport" | "action" | "facture" | "commande" | "traitement" | "exploitation" | "depense" | "autre";
  refId?: ID;
  link?: string;
  title: string;
  detail: string;
  amount?: number;
  urgency: "normale" | "urgente";
  requestedById: ID;
  requestedAt: ISODate;
  toUserId: ID;
  status: "en_attente" | "approuvee" | "refusee" | "info_demandee";
  decisionNote?: string;
  decidedAt?: ISODate;
  history: { date: ISODate; userId: ID; text: string }[];
}

export type ProtocolCategory = "prise_en_charge" | "parcours_client" | "accueil" | "avant_visite" | "avant_chirurgie" | "soins" | "hygiene" | "autre";

export interface Protocol {
  id: ID;
  code: string;
  title: string;
  category: ProtocolCategory;
  /** Pathologie ou situation visée. */
  subject: string;
  species: string[];
  summary: string;
  steps: { id: ID; text: string; critical?: boolean }[];
  materials: string[];
  warnings: string;
  links: { label: string; url: string }[];
  status: "brouillon" | "valide" | "archive";
  version: number;
  authorId: ID;
  validatedById?: ID;
  updatedAt: ISODate;
  /** Importée depuis une fiche modèle de Cliva. */
  modelKey?: string;
}

export interface BirthdaySettings {
  /** Afficher l'anniversaire autant de jours avant. */
  daysBefore: number;
  /** Remise offerte (0 : aucune). */
  discountPct: number;
  /** Offre en clair (ex. « contrôle de santé offert »). */
  offer: string;
  /** Validité de l'offre après l'anniversaire, en jours. */
  validDays: number;
  /** Message : {client}, {animal}, {age}, {offre}, {jusquau}, {clinique}. */
  message: string;
  /** Proposer la publication de la photo (si le propriétaire l'a accepté). */
  postPhoto: boolean;
}

export interface BirthdayAction {
  id: ID;
  patientId: ID;
  /** Année de l'anniversaire concerné. */
  year: number;
  kind: "voeux" | "offre" | "publication" | "appel";
  at: ISODate;
  byId: ID;
  note?: string;
  /** Offre : valable jusqu'au. */
  until?: ISODate;
}

export type WrittenReportType = "interne" | "externe" | "mission" | "reunion" | "visite" | "formation" | "autre";

export interface WrittenReport {
  id: ID;
  code: string;
  type: WrittenReportType;
  title: string;
  date: ISODate;
  authorId: ID;
  /** Participants (noms libres, membres de l'équipe ou extérieurs). */
  participants: string;
  /** Texte du compte rendu, ou lien vers le document (Google Doc, Drive…), ou les deux. */
  body?: string;
  url?: string;
  /** Décisions et suites à donner. */
  decisions?: string;
  tags: string[];
  clientId?: ID;
  farmId?: ID;
  missionId?: ID;
  createdAt: ISODate;
  updatedAt?: ISODate;
}

/** Modèle des documents imprimés : identifiants de l'entreprise et pied de page personnalisé. */
export interface DocTemplate {
  /** Registre du commerce (RCCM). */
  rccm?: string;
  /** Numéro de compte contribuable (NCC). */
  ncc?: string;
  /** Inscription à l'Ordre des vétérinaires / autorisation d'exercer. */
  ordre?: string;
  /** Autre mention (agrément, n° de TVA, capital…). */
  extraLegal?: string;
  /** Moyens de paiement imprimés sur les factures et devis (Mobile Money, banque). */
  paymentInfo?: string;
  /** Horaires d'ouverture et urgences. */
  hours?: string;
  /** Imprimer les identifiants sous l'en-tête (par défaut : oui). */
  showLegalInHeader?: boolean;
  /** Afficher qui a édité les documents internes (par défaut : oui). */
  showEditor?: boolean;
  /** Mention « Document édité avec Cliva » (retirable selon l'abonnement, voir lib/docMention). */
  clivaMention?: boolean;
  /** Messages types sous les devis et estimations (ce que comprend la consultation…). */
  priceNotes?: { id: string; title: string; text: string }[];
}

export interface SocialLinks {
  facebook?: string;
  instagram?: string;
  tiktok?: string;
  youtube?: string;
  linkedin?: string;
  whatsapp?: string;
  website?: string;
  /** Phrase d'invitation imprimée (ex. « Suivez-nous pour les conseils et les campagnes »). */
  invite?: string;
  /** Imprimer l'invitation et les réseaux au pied des documents. */
  onDocuments?: boolean;
}

export interface LibraryItem {
  id: ID;
  title: string;
  url: string;
  category: string;
  /** « interne » : formation et documents techniques de l'équipe ; « client » : peut être envoyé aux clients. */
  audience: "interne" | "client";
  description?: string;
  tags?: string[];
  createdAt: ISODate;
  createdById: ID;
  updatedAt?: ISODate;
}

export interface ExternalLink {
  id: ID;
  ref: { kind: EntityRef["kind"] | "protocole"; id: ID };
  label: string;
  url: string;
  addedById: ID;
  addedAt: ISODate;
}

/* ---------------- Dettes fournisseurs et prestataires ---------------- */

export interface SupplierBillPayment {
  id: ID;
  date: ISODate;
  amount: number;
  accountId: ID;
  method: PaymentMethod;
  reference: string;
  byId: ID;
  /** Chèque ou virement passé sur le relevé bancaire. */
  cleared?: boolean;
}

export interface SupplierBill {
  id: ID;
  code: string;
  supplierId: ID;
  /** Achat de stock (réception), prestation de service, ou dépôt-vente (payé au fur et à mesure des ventes). */
  kind: "achat_stock" | "prestation" | "depot_vente";
  /** N° de la facture du fournisseur. */
  ref: string;
  label: string;
  date: ISODate;
  dueDate: ISODate;
  amount: number;
  receptionId?: ID;
  lines: { productId: ID; qty: number; unitCost: number }[];
  /** Rembourser au rythme des ventes des articles achetés. */
  payAsSold: boolean;
  payments: SupplierBillPayment[];
  status: "ouverte" | "soldee" | "annulee";
  notes?: string;
  createdAt: ISODate;
  createdById: ID;
}

export interface StaffEvaluation {
  id: ID;
  userId: ID;
  period: string; // ex. « Octobre 2026 », « T4 2026 »
  date: ISODate;
  byId: ID;
  /** Note de 1 à 5 par critère. */
  scores: Record<string, number>;
  strengths: string;
  improvements: string;
  comment: string;
}

/* ---------------- Budgets ---------------- */

export interface BudgetLine {
  id: ID;
  /** Catégorie de dépense ou « Achats de stock ». */
  category: string;
  label: string;
  amount: number;
  note?: string;
}

export interface Budget {
  id: ID;
  code: string;
  title: string;
  /** Mois concerné (AAAA-MM). */
  period: string;
  establishmentId: ID;
  preparedById: ID;
  lines: BudgetLine[];
  justification: string;
  status: "brouillon" | "soumis" | "valide" | "refuse";
  submittedAt?: ISODate;
  decidedById?: ID;
  decidedAt?: ISODate;
  decisionNote?: string;
  history: { date: ISODate; userId: ID; text: string }[];
}

/* ---------------- Dossiers administratifs ---------------- */

export interface AdminFile {
  id: ID;
  number: string;
  name: string;
  category: string;
  subCategory?: string;
  description?: string;
  year: string;
  openedAt: ISODate;
  dueDate?: ISODate;
  periodicity: string;
  responsible: string;
  status: "en_cours" | "complet" | "en_retard" | "a_faire";
  driveUrl?: string;
  notes?: string;
  updatedAt: ISODate;
}

export interface AdminDirectoryEntry {
  id: ID;
  section: string;
  name: string;
  category: string;
  classement: string;
  content: string;
  location: string;
  url?: string;
}

export interface AdminObligation {
  id: ID;
  month: string;
  label: string;
  category: string;
  periodicity: string;
  legalDeadline: string;
  responsible: string;
  /** Mois (1-12) et jour de l'échéance légale, pour les rappels. */
  dueMonth?: number;
  dueDay?: number;
  done?: Record<string, boolean>; // par année
}

/* ---------------- Autopsies ---------------- */

export interface Necropsy {
  id: ID;
  code: string;
  establishmentId: ID;
  date: ISODate;
  species: string;
  /** Animal suivi par la clinique (facultatif). */
  patientId?: ID;
  clientId?: ID;
  /** Exploitation et lot (volailles, porcs, petits ruminants…). */
  farmId?: ID;
  lotLabel?: string;
  /** Nombre de sujets autopsiés. */
  subjects: number;
  /** Animal ou cadavre sans fiche : description libre. */
  subjectLabel?: string;
  requestedBy: "proprietaire" | "veterinaire" | "eleveur" | "autre";
  /** Date de la mort et état de conservation. */
  deathDate?: ISODate;
  conservation?: "frais" | "refrigere" | "debut_putrefaction" | "putrefie" | "congele";
  /** Commémoratifs : contexte, symptômes, traitements, mortalité dans le lot. */
  history: string;
  /** Constats organe par organe (même forme que l'examen par appareil). */
  findings: SystemExamEntry[];
  /** Prélèvements envoyés au laboratoire. */
  samples: string;
  hypotheses: string;
  conclusion: string;
  /** Mesures conseillées (lot, élevage, entourage). */
  advice: string;
  /** Photos des lésions (légende : organe et constat). */
  photos?: AttachedPhoto[];
  vetId: ID;
  authorId: ID;
  status: "brouillon" | "valide";
  validatedAt?: ISODate;
}
