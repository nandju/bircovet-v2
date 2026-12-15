import type { FeatureKey, LicencePayload, UsageCounters } from "../../src/lib/licence";

export type MemberRole = "proprietaire" | "developpeur" | "assistant_paiements" | "lecture";
export interface Member {
  id: string;
  name: string;
  email: string;
  role: MemberRole;
  active: boolean;
  createdAt: string;
}

export interface Plan {
  id: string;
  name: string;
  /** Prix de la licence (une fois) et de l'abonnement (par période). Montants d'exemple à remplacer. */
  licencePrice: number;
  subscription: number;
  period: "mensuel" | "annuel";
  features: FeatureKey[];
  maxUsers: number;
  maxSites: number;
  /** Prix d'un utilisateur au-delà de ceux inclus, par mois (F). Sans objet si les utilisateurs sont illimités. */
  extraUserPrice?: number;
}

export type ClinicStatus = "prospect" | "actif" | "suspendu" | "resilie" | "interne";
export interface Clinic {
  id: string;
  code: string;
  name: string;
  city: string;
  contactName: string;
  phone: string;
  email: string;
  planId: string;
  status: ClinicStatus;
  /** Fin de la période payée (AAAA-MM-JJ). */
  paidUntil?: string;
  /** Montants convenus (par défaut ceux de la formule). */
  licencePrice: number;
  subscription: number;
  period: "mensuel" | "annuel";
  /** Ajustements de la formule pour cette clinique. */
  featuresOn: FeatureKey[];
  featuresOff: FeatureKey[];
  maxUsers?: number;
  maxSites?: number;
  /** Utilisateurs ajoutés au-delà de la formule, facturés chacun au prix de la formule (par mois). */
  extraUsers?: number;
  notes: string;
  createdAt: string;
}

export type PayMethod = "especes" | "virement" | "cheque" | "mobile_money" | "en_ligne";
export interface Payment {
  id: string;
  clinicId: string;
  kind: "licence" | "abonnement";
  amount: number;
  method: PayMethod;
  reference: string;
  periods: number;
  date: string;
  byId: string;
}

export interface IssuedKey {
  id: string;
  clinicId: string;
  payload: LicencePayload;
  key: string;
  issuedAt: string;
  byId: string;
  revokedAt?: string;
  revokeReason?: string;
}

export interface UsageRow extends UsageCounters {
  clinicId: string;
  receivedAt: string;
}

/** Publicité diffusée par l'éditeur dans les applications des cliniques (les cliniques ne peuvent pas en créer). */
export interface Ad {
  id: string;
  title: string;
  /** Laboratoire ou partenaire, affiché « Sponsorisé · … ». */
  sponsor: string;
  text: string;
  /** Image ou bannière (data URL, 1200 × 675 conseillé). */
  image?: string;
  /** Adresse https:// ouverte au clic. */
  link?: string;
  placements: ("dashboard" | "connexion" | "pharmacie")[];
  from?: string;
  to?: string;
  active: boolean;
  /** Ciblage : vide = toutes les cliniques actives. */
  clinicIds: string[];
  cities: string[];
  /** Montant facturé à l'annonceur (facultatif). */
  price?: number;
  createdAt: string;
}

export interface AuditRow {
  id: string;
  at: string;
  byId: string;
  action: string;
  target: string;
}

export interface ConsoleDB {
  version: 1;
  editorName: string;
  graceDays: number;
  members: Member[];
  plans: Plan[];
  clinics: Clinic[];
  payments: Payment[];
  keys: IssuedKey[];
  usage: UsageRow[];
  audit: AuditRow[];
  ads?: Ad[];
  /** Demandes d'essai de la démonstration (prospects) et accès délivrés. */
  trials?: Trial[];
}

export interface Trial {
  request: import("../../src/lib/demoAccess").TrialRequest;
  status: "en_attente" | "valide" | "refuse";
  receivedAt: string;
  decidedAt?: string;
  byId?: string;
  /** Accès délivrés (le dernier fait foi ; une prolongation en ajoute un). */
  accesses: { key: string; from: string; until: string; days: number; issuedAt: string }[];
  note?: string;
}
