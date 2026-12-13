/**
 * Objectifs du personnel : mesures automatiques (tirées de l'activité dans Cliva), modèles prêts à l'emploi,
 * score global pondéré par collaborateur.
 */
import { docTotal, isActiveInvoice } from "./calc";
import type { DemoDB, StaffObjective } from "./types";

export interface AutoMetric {
  key: string;
  label: string;
  unit: string;
  /** Rôles pour lesquels la mesure a du sens (indicatif). */
  hint: string;
  compute: (db: DemoDB, userId: string, from: string, to: string) => number;
}

const inRange = (d: string | undefined, from: string, to: string) => !!d && d.slice(0, 10) >= from && d.slice(0, 10) <= to;

export const AUTO_METRICS: AutoMetric[] = [
  { key: "consultations", label: "Consultations validées", unit: "consultations", hint: "Vétérinaires", compute: (db, u, f, t) => db.consultations.filter((c) => !c.legacy && c.vetId === u && c.status === "valide" && inRange(c.date, f, t)).length },
  { key: "rdv_honores", label: "Rendez-vous honorés", unit: "rendez-vous", hint: "Vétérinaires", compute: (db, u, f, t) => db.appointments.filter((a) => a.practitionerId === u && a.status === "honore" && inRange(a.start, f, t)).length },
  { key: "factures", label: "Factures établies", unit: "factures", hint: "Accueil", compute: (db, u, f, t) => db.invoices.filter((i) => i.kind === "facture" && i.authorId === u && isActiveInvoice(i) && inRange(i.date, f, t)).length },
  { key: "ca", label: "Chiffre d'affaires facturé", unit: "FCFA", hint: "Accueil, vétérinaires", compute: (db, u, f, t) => db.invoices.filter((i) => i.kind === "facture" && i.authorId === u && isActiveInvoice(i) && inRange(i.date, f, t)).reduce((s, i) => s + docTotal(i.lines), 0) },
  { key: "ventes_comptoir", label: "Ventes au comptoir", unit: "ventes", hint: "Accueil", compute: (db, u, f, t) => db.invoices.filter((i) => i.channel === "comptoir" && i.authorId === u && isActiveInvoice(i) && inRange(i.date, f, t)).length },
  { key: "relances", label: "Relances clients faites", unit: "relances", hint: "Accueil, assistants", compute: (db, u, f, t) => db.followUps.reduce((s, p) => s + p.touches.filter((x) => x.status === "fait" && x.doneById === u && inRange(x.doneAt, f, t)).length, 0) },
  { key: "prises", label: "Prises de traitement cochées", unit: "prises", hint: "Assistants", compute: (db, u, f, t) => (db.treatments ?? []).reduce((s, c) => s + c.doses.filter((d) => d.userId === u && d.status === "donne" && inRange(d.day, f, t)).length, 0) },
  { key: "missions", label: "Missions terrain terminées", unit: "missions", hint: "Vétérinaires, assistants", compute: (db, u, f, t) => db.missions.filter((m) => m.status === "terminee" && (m.leaderId === u || m.teamIds.includes(u)) && inRange(m.date, f, t)).length },
  { key: "trousse_declarations", label: "Utilisations de trousse déclarées", unit: "déclarations", hint: "Assistants", compute: (db, u, f, t) => (db.kits ?? []).reduce((s, k) => s + k.events.filter((e) => e.type === "utilisation" && e.userId === u && inRange(e.date, f, t)).length, 0) },
];
export const autoMetric = (key?: string) => AUTO_METRICS.find((m) => m.key === key);

export const objectiveFrom = (o: StaffObjective) => (o.startDate ?? o.createdAt).slice(0, 10);

/** Valeur à jour d'un objectif mesuré automatiquement (sinon la valeur saisie). */
export function liveValue(db: DemoDB, o: StaffObjective) {
  const m = autoMetric(o.auto);
  return m ? m.compute(db, o.userId, objectiveFrom(o), o.dueDate) : o.current;
}

/** Met à jour la valeur des objectifs automatiques en cours (appelé à chaque changement). */
export function refreshObjectives(db: DemoDB): DemoDB {
  if (!db.objectives?.some((o) => o.auto && o.status === "en_cours")) return db;
  let changed = false;
  const objectives = db.objectives.map((o) => {
    if (!o.auto || o.status !== "en_cours") return o;
    const v = liveValue(db, o);
    if (v === o.current) return o;
    changed = true;
    return { ...o, current: v };
  });
  return changed ? { ...db, objectives } : db;
}

/** Score global d'un collaborateur : moyenne des avancements (plafonnés à 100 %), pondérée par l'importance. */
export function objectiveScore(list: StaffObjective[]) {
  const open = list.filter((o) => o.status !== "abandonne");
  const w = open.reduce((s, o) => s + (o.weight ?? 1), 0);
  if (!w) return null;
  return Math.round(open.reduce((s, o) => s + Math.min(1, o.target > 0 ? o.current / o.target : 0) * (o.weight ?? 1), 0) / w * 100);
}

export const WEIGHT_LABEL: Record<number, string> = { 1: "Normale", 2: "Forte", 3: "Prioritaire" };

/** Modèles d'objectifs courants, à ajuster. */
export const OBJECTIVE_TEMPLATES: { title: string; metric: string; unit: string; target: number; auto?: string }[] = [
  { title: "Relancer les clients à temps", metric: "Relances faites dans le parcours de suivi", unit: "relances", target: 60, auto: "relances" },
  { title: "Développer les ventes au comptoir", metric: "Ventes au comptoir enregistrées", unit: "ventes", target: 80, auto: "ventes_comptoir" },
  { title: "Atteindre un chiffre d'affaires", metric: "Chiffre d'affaires facturé", unit: "FCFA", target: 2_000_000, auto: "ca" },
  { title: "Assurer les consultations", metric: "Consultations validées", unit: "consultations", target: 100, auto: "consultations" },
  { title: "Cocher toutes les prises en hospitalisation", metric: "Prises de traitement cochées", unit: "prises", target: 120, auto: "prises" },
  { title: "Déclarer chaque utilisation de trousse", metric: "Utilisations de trousse déclarées", unit: "déclarations", target: 30, auto: "trousse_declarations" },
  { title: "Réaliser les missions terrain", metric: "Missions terminées", unit: "missions", target: 8, auto: "missions" },
  { title: "Zéro écart de caisse", metric: "Jours de caisse sans écart", unit: "jours", target: 20 },
  { title: "Suivre une formation", metric: "Formation suivie et restituée à l'équipe", unit: "formation", target: 1 },
  { title: "Rédiger une fiche de process", metric: "Fiches de process rédigées et validées", unit: "fiches", target: 2 },
];
