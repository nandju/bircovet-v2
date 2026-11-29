/**
 * Organisation de la clinique : organigramme, fiches de poste, planning des congés, interactions
 * et fiches de process. Fonctions pures, testées dans scripts/test-business-rules.ts.
 */
import { isoDay, normalize } from "./format";
import type { DemoDB, LeaveRequest, OrgPosition, ProcessSheet, TaskFrequency } from "./types";

export const FREQ_LABEL: Record<TaskFrequency, string> = { quotidien: "Chaque jour", hebdomadaire: "Chaque semaine", mensuel: "Chaque mois", ponctuel: "Au besoin" };

/** Couleur de chaque service dans l'organigramme. */
export const DEPARTMENTS: { key: string; chip: string; bar: string }[] = [
  { key: "Direction", chip: "bg-gray-900 text-white dark:bg-white dark:text-gray-900", bar: "bg-gray-900 dark:bg-white" },
  { key: "Clinique", chip: "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300", bar: "bg-brand-500" },
  { key: "Rural et élevages", chip: "bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300", bar: "bg-orange-500" },
  { key: "Accueil et pharmacie", chip: "bg-blue-light-50 text-blue-light-700 dark:bg-blue-light-500/15 dark:text-blue-light-300", bar: "bg-blue-light-500" },
  { key: "Administration et finances", chip: "bg-theme-purple-500/10 text-theme-purple-500", bar: "bg-theme-purple-500" },
  { key: "Prestataires externes", chip: "bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-300", bar: "bg-gray-400" },
];
export const deptOf = (key: string) => DEPARTMENTS.find((d) => d.key === key) ?? DEPARTMENTS[DEPARTMENTS.length - 1];

export const PROCESS_DOMAINS = ["Accueil et rendez-vous", "Consultation et soins", "Pharmacie et stock", "Caisse et facturation", "Élevages et visites", "Personnel", "Qualité et hygiène", "Clients et réclamations", "Fournisseurs et partenaires"];

export const positionsOf = (db: DemoDB): OrgPosition[] => [...(db.orgPositions ?? [])].sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, "fr"));

export const childrenOf = (db: DemoDB, id: string): OrgPosition[] => positionsOf(db).filter((p) => p.parentId === id);

export const rootsOf = (db: DemoDB): OrgPosition[] => positionsOf(db).filter((p) => !p.parentId || !db.orgPositions?.some((x) => x.id === p.parentId));

/** Postes occupés par un membre. */
export const positionsOfUser = (db: DemoDB, userId: string): OrgPosition[] => positionsOf(db).filter((p) => p.holderIds.includes(userId));

/** Chaîne hiérarchique d'un poste, du poste lui-même jusqu'à la direction. */
export function chainOf(db: DemoDB, id: string): OrgPosition[] {
  const out: OrgPosition[] = [];
  let cur = db.orgPositions?.find((p) => p.id === id);
  const seen = new Set<string>();
  while (cur && !seen.has(cur.id)) {
    out.push(cur);
    seen.add(cur.id);
    cur = cur.parentId ? db.orgPositions?.find((p) => p.id === cur!.parentId) : undefined;
  }
  return out;
}

/** Vrai si rattacher `id` sous `parentId` créerait une boucle. */
export const wouldLoop = (db: DemoDB, id: string, parentId?: string) => !!parentId && chainOf(db, parentId).some((p) => p.id === id);

const activeLeaves = (db: DemoDB) => (db.leaves ?? []).filter((l) => l.status === "approuvee" || l.status === "en_attente");
const absentUsersOn = (db: DemoDB, day: string) => new Set(activeLeaves(db).filter((l) => !l.hours && l.start <= day && l.end >= day).map((l) => l.userId));

export interface LeaveConflict {
  day: string;
  positionId: string;
  kind: "poste_vide" | "remplacant_absent";
  text: string;
  leaveIds: string[];
}

/**
 * Conflits de congés sur une période : un poste dont tous les titulaires sont absents
 * sans remplaçant présent. Les demandes en attente comptent : on les voit avant de les approuver.
 */
export function leaveConflicts(db: DemoDB, from: string, to: string): LeaveConflict[] {
  const out: LeaveConflict[] = [];
  const pos = positionsOf(db).filter((p) => p.holderIds.length > 0);
  const d = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  const seen = new Set<string>();
  while (d <= end) {
    const day = isoDay(d);
    if (d.getDay() !== 0) {
      const absent = absentUsersOn(db, day);
      for (const p of pos) {
        if (!p.holderIds.every((u) => absent.has(u))) continue;
        const backup = p.backupId ? db.orgPositions?.find((x) => x.id === p.backupId) : undefined;
        const backupHere = backup ? backup.holderIds.some((u) => !absent.has(u)) : false;
        if (backupHere) continue;
        const key = `${p.id}|${backup ? "r" : "v"}`;
        const leaveIds = activeLeaves(db).filter((l) => !l.hours && l.start <= day && l.end >= day && (p.holderIds.includes(l.userId) || backup?.holderIds.includes(l.userId))).map((l) => l.id);
        // Une seule alerte par poste et par série de jours consécutifs : on garde le premier jour.
        if (seen.has(`${key}|${addDay(day, -1)}`) || seen.has(`${key}|${addDay(day, -2)}`)) {
          seen.add(`${key}|${day}`);
          continue;
        }
        seen.add(`${key}|${day}`);
        out.push({
          day,
          positionId: p.id,
          kind: backup ? "remplacant_absent" : "poste_vide",
          text: backup ? `${p.title} : titulaire(s) et remplaçant (${backup.title}) absents` : `${p.title} : aucun titulaire présent et pas de remplaçant désigné`,
          leaveIds,
        });
      }
    }
    d.setDate(d.getDate() + 1);
  }
  return out;
}

function addDay(day: string, n: number) {
  const d = new Date(`${day}T00:00:00`);
  d.setDate(d.getDate() + n);
  return isoDay(d);
}

/** Absences d'une personne sur une année, découpées par mois (pour le planning annuel). */
export function leavesInYear(db: DemoDB, userId: string, year: string): LeaveRequest[] {
  return (db.leaves ?? []).filter((l) => l.userId === userId && (l.status === "approuvee" || l.status === "en_attente") && l.start <= `${year}-12-31` && l.end >= `${year}-01-01`);
}

/** Matrice des interactions internes : pour chaque paire de postes, les sujets d'échange (dans les deux sens). */
export function interactionMatrix(db: DemoDB): Map<string, string[]> {
  const m = new Map<string, string[]>();
  for (const p of positionsOf(db))
    for (const i of p.interactions)
      if (i.kind === "interne" && i.withPositionId) {
        const k = [p.id, i.withPositionId].sort().join("|");
        m.set(k, [...(m.get(k) ?? []), i.subject]);
      }
  return m;
}

/** Partenaires extérieurs, avec les postes qui les côtoient. */
export function externalPartners(db: DemoDB): { partner: string; items: { positionId: string; subject: string; frequency?: string }[] }[] {
  const m = new Map<string, { positionId: string; subject: string; frequency?: string }[]>();
  for (const p of positionsOf(db)) for (const i of p.interactions) if (i.kind === "externe" && i.partner) m.set(i.partner, [...(m.get(i.partner) ?? []), { positionId: p.id, subject: i.subject, frequency: i.frequency }]);
  return [...m.entries()].map(([partner, items]) => ({ partner, items })).sort((a, b) => a.partner.localeCompare(b.partner, "fr"));
}

const STOP = new Set(["comment", "faire", "pour", "dans", "avec", "quoi", "quel", "quelle", "quels", "quelles", "est", "les", "des", "une", "un", "le", "la", "de", "du", "je", "on", "qui", "que", "doit", "dois", "faut", "il", "mon", "ma", "mes", "process", "procedure", "fiche", "etapes", "etape", "prendre", "demander"]);

/** Mots utiles d'une question, sans accents ; « congés » et « conge » se rejoignent. */
export const keywordsOf = (q: string) =>
  normalize(q)
    .replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map((w) => w.replace(/s$/, ""));

/**
 * Fiches de process qui répondent le mieux à une question. Les fiches validées passent devant ;
 * les brouillons ne sont proposés que s'il n'y a rien de validé. Les archives sont ignorées.
 */
export function searchProcesses(db: DemoDB, question: string): { sheet: ProcessSheet; score: number; faq?: { q: string; a: string } }[] {
  const words = keywordsOf(question);
  if (!words.length) return [];
  const scored = (db.processes ?? [])
    .filter((p) => p.status !== "archive")
    .map((p) => {
      const title = normalize(`${p.title} ${p.keywords.join(" ")}`);
      const body = normalize(`${p.objective} ${p.trigger} ${p.domain} ${p.steps.map((s) => s.text).join(" ")}`);
      let score = 0;
      for (const w of words) {
        if (title.includes(w)) score += 3;
        else if (body.includes(w)) score += 1;
      }
      let faq: { q: string; a: string } | undefined;
      let best = 0;
      for (const f of p.faq) {
        const t = normalize(f.q);
        const n = words.filter((w) => t.includes(w)).length;
        if (n > best) {
          best = n;
          faq = f;
        }
      }
      score += best * 2;
      return { sheet: p, score: score + (p.status === "valide" ? 0.5 : 0), faq };
    })
    .filter((x) => x.score >= 3)
    .sort((a, b) => b.score - a.score);
  const valid = scored.filter((x) => x.sheet.status === "valide");
  return valid.length ? valid : scored;
}

