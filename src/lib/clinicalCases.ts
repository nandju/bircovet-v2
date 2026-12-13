import { normalize } from "./format";
import { systemExamSummary } from "./systemExam";
import type { Consultation, DemoDB, Prescription } from "./types";

/**
 * Recherche par cas clinique : « hygroma », « leptospirose », « cardiaque »…
 * Retrouve les consultations où le problème apparaît (diagnostic d'abord, puis hypothèses, motif, examen),
 * avec tout l'épisode (consultations de suivi), les traitements prescrits, les actes, les produits administrés
 * et l'évolution, pour reprendre et adapter l'approche sur un nouveau patient.
 */

export interface ClinicalCase {
  root: Consultation;
  episode: Consultation[];
  score: number;
  /** Où le terme a été trouvé (diagnostic, hypothèses…). */
  matchedIn: string[];
  prescriptions: Prescription[];
  hospitalizationIds: string[];
  outcome: "deces" | "suivi" | "sans_suivi";
}

const FIELDS: { key: keyof Consultation; label: string; w: number }[] = [
  { key: "diagnosis", label: "diagnostic", w: 6 },
  { key: "diagnosisProposed", label: "diagnostic proposé", w: 4 },
  { key: "hypotheses", label: "hypothèses", w: 3 },
  { key: "reason", label: "motif", w: 3 },
  { key: "exam", label: "examen", w: 1 },
  { key: "anamnesis", label: "anamnèse", w: 1 },
  { key: "complementaryExams", label: "examens", w: 1 },
  { key: "observations", label: "observations", w: 1 },
  { key: "carePlan", label: "consignes", w: 1 },
];

/** Racines tolérantes : « cardiaque » trouve aussi « cardiopathie », « leptospirose » trouve « lepto ». */
export function caseTokens(q: string): string[] {
  return normalize(q)
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3 && !["les", "des", "une", "avec", "pour", "chez", "sur"].includes(t))
    .map((t) => (t.length > 6 ? t.slice(0, 5) : t));
}

/** Premier maillon de l'épisode (consultation d'origine) et toutes ses suites. */
function episodeOf(db: DemoDB, c: Consultation): Consultation[] {
  let root = c;
  const seen = new Set<string>();
  while (root.followsId && !seen.has(root.id)) {
    seen.add(root.id);
    const prev = db.consultations.find((x) => x.id === root.followsId);
    if (!prev) break;
    root = prev;
  }
  const out = [root];
  for (let i = 0; i < out.length; i++) for (const x of db.consultations) if (x.followsId === out[i].id && !out.includes(x)) out.push(x);
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export function searchClinicalCases(db: DemoDB, q: string, opts: { species?: string; limit?: number } = {}): ClinicalCase[] {
  const tokens = caseTokens(q);
  if (!tokens.length) return [];
  const byRoot = new Map<string, ClinicalCase>();
  for (const c of db.consultations) {
    if (opts.species && db.patients.find((p) => p.id === c.patientId)?.species !== opts.species) continue;
    let score = 0;
    const matchedIn: string[] = [];
    const sysText = systemExamSummary(c.systemExam, db.patients.find((p) => p.id === c.patientId)?.species);
    const all = normalize(FIELDS.map((f) => String(c[f.key] ?? "")).join(" ") + " " + sysText);
    if (!tokens.every((t) => all.includes(t))) continue;
    for (const f of FIELDS) {
      const v = normalize(String(c[f.key] ?? ""));
      const hits = tokens.filter((t) => v.includes(t)).length;
      if (hits) {
        score += hits * f.w;
        matchedIn.push(f.label);
      }
    }
    if (tokens.some((t) => normalize(sysText).includes(t))) {
      score += 1;
      matchedIn.push("examen par appareil");
    }
    const episode = episodeOf(db, c);
    const root = episode[0];
    const prev = byRoot.get(root.id);
    if (prev) {
      prev.score = Math.max(prev.score, score);
      prev.matchedIn = [...new Set([...prev.matchedIn, ...matchedIn])];
      continue;
    }
    const ids = new Set(episode.map((e) => e.id));
    const patient = db.patients.find((p) => p.id === root.patientId);
    byRoot.set(root.id, {
      root,
      episode,
      score,
      matchedIn,
      prescriptions: db.prescriptions.filter((r) => r.consultationId && ids.has(r.consultationId) && r.status !== "annulee").sort((a, b) => a.date.localeCompare(b.date) || (a.lineNo ?? 0) - (b.lineNo ?? 0)),
      hospitalizationIds: db.hospitalizations.filter((h) => h.consultationId && ids.has(h.consultationId)).map((h) => h.id),
      outcome: patient?.vitalStatus === "decede" ? "deces" : episode.length > 1 ? "suivi" : "sans_suivi",
    });
  }
  return [...byRoot.values()].sort((a, b) => b.score - a.score || b.root.date.localeCompare(a.root.date)).slice(0, opts.limit ?? 60);
}
