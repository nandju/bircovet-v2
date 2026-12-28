/** v120 : lecture du dossier de reproduction (étape en cours, calendrier, attentes de la mise bas, parenté, bilans). */
import { lastVaccines } from "./preventionStatus";
import { addDays, ageFrom } from "./format";
import { guideHash, isReproKey, LIMIT_LABEL, REPRO_GUIDE, type LimitKey, type ReproGuide, type ReproKey, type ReproStep } from "./reproGuide";
import type { DemoDB, HeatRecord, Litter, Patient, ReproCase } from "./types";
import { matingTotal } from "./repro";
import { reproRefs, youngKey } from "./young";

export type ReproStage = "prevu" | "saillie" | "vide" | "gestation" | "mise_bas" | "suites" | "termine" | "annule";
export const STAGE_LABEL: Record<ReproStage, string> = { prevu: "Prévu", saillie: "Accouplée, à contrôler", vide: "Non gestante", gestation: "Gestation", mise_bas: "Mise bas en cours", suites: "Suivi des petits", termine: "Terminé", annule: "Annulé" };

const patientOf = (db: Pick<DemoDB, "patients">, id?: string) => (id ? db.patients.find((p) => p.id === id) : undefined);
export const guideOf = (p?: Pick<Patient, "species">): ReproGuide | undefined => { const k = youngKey(p?.species); return isReproKey(k) ? REPRO_GUIDE[k] : undefined; };
export const heatOfCase = (db: Pick<DemoDB, "patients">, c: ReproCase): HeatRecord | undefined => patientOf(db, c.femaleId)?.heats?.find((h) => h.id === c.heatId);

export interface CaseDates { /** Premier et dernier accouplements. */ firstMated?: string; matedOn?: string; due?: string; dueFrom?: string; dueTo?: string; by?: "progesterone" | "saillie"; birth?: string }
export function caseDates(db: DemoDB, c: ReproCase): CaseDates {
  const f = patientOf(db, c.femaleId), g = guideOf(f), h = heatOfCase(db, c);
  const dates = h?.matings.map((m) => m.date).sort() ?? [], matedOn = dates.at(-1), firstMated = dates[0];
  const litter = litterOfCase(db, c, matedOn);
  const birth = litter?.birthDate ?? (c.labour?.endedAt ? c.labour.births[0]?.at.slice(0, 10) ?? c.labour.endedAt.slice(0, 10) : undefined);
  if (!matedOn || !f) return { matedOn, birth };
  // Chienne : 64 à 66 jours après la première hausse de progestérone (Merck), plus précis que la saillie.
  if (c.dayZero && g?.key === "chien") return { firstMated, matedOn, birth, due: addDays(c.dayZero, 65), dueFrom: addDays(c.dayZero, 64), dueTo: addDays(c.dayZero, 66), by: "progesterone" };
  const days = reproRefs(db.settings, youngKey(f.species)).gestationDays;
  // Plusieurs accouplements : la date prévue part du dernier, la période possible commence avec le premier.
  return { firstMated, matedOn, birth, due: days ? addDays(matedOn, days) : undefined, dueFrom: g?.range && addDays(firstMated!, g.range.min), dueTo: g?.range && addDays(matedOn, g.range.max), by: "saillie" };
}

/** Portée du dossier : liée, ou déclarée à part pour la même mère après cette saillie. */
export function litterOfCase(db: DemoDB, c: ReproCase, matedOn?: string): Litter | undefined {
  if (c.litterId) return (db.litters ?? []).find((l) => l.id === c.litterId);
  const f = patientOf(db, c.femaleId);
  const days = reproRefs(db.settings, youngKey(f?.species)).gestationDays;
  if (!matedOn || !days) return undefined;
  return (db.litters ?? []).find((l) => l.motherId === c.femaleId && l.birthDate >= addDays(matedOn, Math.round(days * 0.8)) && l.birthDate <= addDays(matedOn, Math.round(days * 1.2)));
}

export function stageOf(db: DemoDB, c: ReproCase): ReproStage {
  if (c.closed) return c.closed.result === "annule" ? "annule" : "termine";
  const d = caseDates(db, c), res = heatOfCase(db, c)?.pregnancy?.result;
  if (d.birth) return "suites";
  if (c.labour) return "mise_bas";
  if (res === "vide") return "vide";
  if (res === "gestante") return "gestation";
  return d.matedOn ? "saillie" : "prevu";
}

export interface CaseStep extends ReproStep { date: string; done?: string; late: boolean }
export function caseSteps(db: DemoDB, c: ReproCase, today: string): CaseStep[] {
  const g = guideOf(patientOf(db, c.femaleId)), d = caseDates(db, c);
  if (!g || !d.matedOn) return [];
  return g.steps.flatMap((s) => {
    const base = s.from === "m" ? d.matedOn : s.from === "d" ? d.due : d.birth;
    if (!base) return [];
    const date = addDays(base, s.day), done = c.steps?.[s.key];
    // Après la naissance, les étapes de gestation non cochées ne sont plus en retard.
    return [{ ...s, date, done, late: !done && date < today && !(d.birth && s.from !== "n") }];
  }).sort((a, b) => a.date.localeCompare(b.date));
}

/** Repères relus par la clinique pour cette espèce (contenu inchangé depuis). */
export function guideValidation(db: Pick<DemoDB, "reproValidation">, k: ReproKey) {
  const v = db.reproValidation?.[k];
  return v && v.hash === guideHash(k) ? v : undefined;
}
export function limitsOf(db: Pick<DemoDB, "reproValidation">, k: ReproKey): Partial<Record<LimitKey, number>> {
  const v = guideValidation(db, k);
  return Object.fromEntries(REPRO_GUIDE[k].limits.map((l) => [l.key, v?.hours[l.key] ?? l.hours]));
}

export const hoursText = (h: number) => { const m = Math.max(0, Math.round(h * 60)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}` : ""}`; };
const hoursSince = (from: string, now: string) => (new Date(now).getTime() - new Date(from).getTime()) / 3600000;

export interface LabourTimer { key: LimitKey; label: string; elapsed: number; limit?: number; over: boolean }
/** Attentes en cours pendant la mise bas, avec dépassement du repère. */
export function labourTimers(db: DemoDB, c: ReproCase, now: string): LabourTimer[] {
  const k = youngKey(patientOf(db, c.femaleId)?.species), l = c.labour;
  if (!l || !isReproKey(k)) return [];
  const lim = limitsOf(db, k), out: LabourTimer[] = [];
  const add = (key: LimitKey, from: string) => { const elapsed = Math.max(0, hoursSince(from, now)), limit = lim[key]; out.push({ key, label: LIMIT_LABEL[key], elapsed, limit, over: limit != null && elapsed > limit }); };
  const last = l.births.map((b) => b.at).sort().at(-1);
  if (l.endedAt) { if (!l.placentaAt && lim.placenta != null && last) add("placenta", last); return out; }
  if (!last) add(l.strongAt ? "first" : "prep", l.strongAt ?? l.startedAt);
  else {
    if (lim.next != null) add("next", last);
    if (lim.total != null) add("total", l.strongAt ?? l.births.map((b) => b.at).sort()[0]!);
    if (lim.next == null && lim.placenta != null && !l.placentaAt) add("placenta", last);
  }
  return out;
}

/** Jours conseillés chez la chienne, comptés depuis le premier dosage au-dessus de la base (MSD). */
export const DOG_WINDOWS = [
  { label: "Saillie naturelle ou semence fraîche", days: [3, 6] },
  { label: "Semence réfrigérée", days: [3, 6] },
  { label: "Semence congelée", days: [5, 6] },
] as const;
/** Premier dosage qui dépasse 2 ng/mL : proposition de « jour zéro », à confirmer par le vétérinaire. */
export const suggestDayZero = (c: ReproCase) => [...(c.prog ?? [])].sort((a, b) => a.date.localeCompare(b.date)).find((x) => x.value >= 2)?.date;

/* ---------- Parenté ---------- */
const parentsOf = (db: DemoDB, p?: Patient): string[] => {
  if (!p) return [];
  const l = p.litterId ? (db.litters ?? []).find((x) => x.id === p.litterId) : undefined;
  return [p.motherId ?? l?.motherId, p.fatherId ?? l?.fatherId].filter((x): x is string => !!x);
};
function ancestors(db: DemoDB, id: string, depth = 4) {
  const seen = new Map<string, number>([[id, 0]]);
  let row = [id];
  for (let n = 1; n <= depth; n++) { row = row.flatMap((x) => parentsOf(db, patientOf(db, x))).filter((x) => !seen.has(x)); row.forEach((x) => seen.set(x, n)); }
  return seen;
}
export interface Kinship { related: boolean; text: string }
export function kinship(db: DemoDB, femaleId: string, maleId?: string): Kinship | undefined {
  if (!maleId) return undefined;
  const a = ancestors(db, femaleId), b = ancestors(db, maleId);
  const common = [...a.keys()].filter((x) => b.has(x)).sort((x, y) => a.get(x)! + b.get(x)! - a.get(y)! - b.get(y)!)[0];
  if (!common) return { related: false, text: a.size > 1 && b.size > 1 ? "Aucun ancêtre commun dans les dossiers." : "Parents non enregistrés : la parenté ne peut pas être vérifiée." };
  const n = a.get(common)!, m = b.get(common)!;
  if (n === 0 || m === 0) return { related: true, text: n + m === 1 ? "Parent et enfant." : "L'un descend de l'autre." };
  if (n === 1 && m === 1) return { related: true, text: "Frère et sœur, ou demi-frère et demi-sœur." };
  return { related: true, text: `Ancêtre commun : ${patientOf(db, common)?.name ?? "?"}.` };
}

/** Points vérifiés tout seuls avant l'accouplement. */
export function readiness(db: DemoDB, c: Pick<ReproCase, "femaleId" | "maleId">, today: string): { ok: boolean | null; text: string }[] {
  const out: { ok: boolean | null; text: string }[] = [];
  for (const p of [patientOf(db, c.femaleId), patientOf(db, c.maleId)]) {
    if (!p) continue;
    const nursing = p.litterId && (db.litters ?? []).some((l) => l.id === p.litterId && l.status === "en_cours");
    if (nursing) out.push({ ok: false, text: `${p.name} : encore dans une portée suivie, trop jeune` });
    else out.push({ ok: null, text: p.birthDate ? `${p.name} : ${ageFrom(p.birthDate, today)}${p.birthDateEstimated ? " environ" : ""}` : `${p.name} : âge inconnu` });
    const late = lastVaccines(p).filter((v) => v.nextDue && v.nextDue.slice(0, 10) < today);
    out.push(late.length ? { ok: false, text: `${p.name} : rappel en retard (${late.map((v) => v.name).join(", ")})` } : p.vaccinations.length ? { ok: true, text: `${p.name} : vaccins à jour dans le dossier` } : { ok: null, text: `${p.name} : aucun vaccin dans le dossier` });
    if (p.alerts.length) out.push({ ok: false, text: `${p.name} : ${p.alerts.join(", ")}` });
  }
  const k = kinship(db, c.femaleId, c.maleId);
  if (k) out.push({ ok: k.related ? false : k.text.startsWith("Aucun") ? true : null, text: `Parenté : ${k.text.charAt(0).toLowerCase()}${k.text.slice(1)}` });
  return out;
}
export const CHECKS: { key: string; label: string; only?: ReproKey }[] = [
  { key: "exam", label: "Les deux animaux ont été examinés et sont en bon état" },
  { key: "age", label: "Âge et maturité jugés suffisants par le vétérinaire" },
  { key: "bruc", label: "Dépistage de la brucellose canine discuté ou fait", only: "chien" },
  { key: "verm", label: "Vermifuge à jour" },
  { key: "accord", label: "Les deux propriétaires sont d'accord" },
];

/* ---------- Accouplements répétés ---------- */
/** Accouplements encore prévus ; sans objet dès que la femelle est contrôlée ou met bas. */
export const plannedOf = (db: DemoDB, c: ReproCase) => (["prevu", "saillie"].includes(stageOf(db, c)) ? [...(c.planned ?? [])].sort((a, b) => a.at.localeCompare(b.at)) : []);
/** Retire un accouplement prévu (ou tous) et son rappel, quel que soit le collègue qui l'a créé. */
export function dropPlans(d: DemoDB, c: ReproCase, plannedId?: string) {
  const gone = (c.planned ?? []).filter((p) => !plannedId || p.id === plannedId);
  const events = new Set(gone.map((p) => p.eventId).filter(Boolean));
  if (events.size) d.agendaEvents = (d.agendaEvents ?? []).filter((e) => !events.has(e.id));
  c.planned = (c.planned ?? []).filter((p) => !gone.includes(p));
}
export const rankText = (n: number) => (n === 1 ? "1er accouplement" : `${n}e accouplement`);
export const matingRank = (db: DemoDB, c: ReproCase, i: number) => rankText(matingTotal(heatOfCase(db, c)?.matings ?? []) + i + 1);
export const whenText = (at: string) => `${at.slice(0, 10).split("-").reverse().join("/")} à ${at.slice(11, 16).replace(":", " h ")}`;
export const matingAt = (m: { date: string; time?: string }) => `${m.date.slice(0, 10)}T${m.time ?? "00:00"}`;
export function addHours(at: string, h: number): string {
  const d = new Date(`${at.slice(0, 16)}:00Z`);
  return new Date(d.getTime() + h * 3600000).toISOString().slice(0, 16);
}

/* ---------- Alertes ---------- */
export function caseAlerts(db: DemoDB, now: string): string[] {
  const today = now.slice(0, 10), out: string[] = [];
  for (const c of db.reproCases ?? []) {
    if (c.closed) continue;
    const f = patientOf(db, c.femaleId);
    if (!f || f.vitalStatus !== "vivant") continue;
    for (const t of labourTimers(db, c, now)) if (t.over) out.push(`${f.name} : ${t.label.toLowerCase()} depuis plus de ${hoursText(t.limit!)}, vérifiez tout de suite`);
    if (stageOf(db, c) === "vide") continue;
    for (const [i, p] of plannedOf(db, c).entries()) if (p.at.slice(0, 10) <= addDays(today, 1)) out.push(`${f.name} : ${p.at.slice(0, 16) <= now.slice(0, 16) ? `${matingRank(db, c, i)} à faire ou à noter` : matingRank(db, c, i)} (${whenText(p.at)})`);
    for (const s of caseSteps(db, c, today)) if (!s.done && !(s.late === false && s.date < today) && s.date <= addDays(today, 2) && s.date >= addDays(today, -14)) out.push(`${f.name} : ${s.label} (${s.date.split("-").reverse().join("/")})`);
  }
  return out;
}

/* ---------- Bilans ---------- */
export interface ReproTotals { key: string; name: string; patientId?: string; mated: number; checked: number; pregnant: number; births: number; alive: number; stillborn: number; lost: number }
export function reproTotals(db: DemoDB, side: "femelle" | "male"): ReproTotals[] {
  const map = new Map<string, ReproTotals>();
  const row = (key: string, name: string, patientId?: string) => map.get(key) ?? (map.set(key, { key, name, patientId, mated: 0, checked: 0, pregnant: 0, births: 0, alive: 0, stillborn: 0, lost: 0 }), map.get(key)!);
  const used = new Set<string>();
  const addLitter = (r: ReproTotals, l: Litter) => {
    const young = db.patients.filter((p) => p.litterId === l.id);
    r.births++; r.stillborn += l.stillborn; r.alive += l.mode === "lot" ? l.hatched ?? 0 : young.length;
    r.lost += young.filter((p) => p.vitalStatus !== "vivant").length;
    used.add(l.id);
  };
  for (const c of db.reproCases ?? []) {
    const id = side === "femelle" ? c.femaleId : c.maleId, name = patientOf(db, id)?.name ?? (side === "male" ? c.maleName : undefined);
    const d = caseDates(db, c);
    if (!name || !d.matedOn) continue;
    const r = row(id ?? `x:${name.trim().toLowerCase()}`, name, id), l = litterOfCase(db, c, d.matedOn), res = heatOfCase(db, c)?.pregnancy?.result;
    r.mated++;
    if (l || d.birth || res === "gestante") { r.checked++; r.pregnant++; } else if (res === "vide") r.checked++;
    if (l) addLitter(r, l);
    else if (d.birth) { r.births++; r.stillborn += c.labour?.births.filter((b) => b.state === "mort").length ?? 0; }
  }
  // Portées déclarées sans dossier : comptées pour la mère, et pour le père s'il a un dossier.
  for (const l of db.litters ?? []) {
    const id = side === "femelle" ? l.motherId : l.fatherId;
    const p = patientOf(db, id);
    if (!p || used.has(l.id) || l.mode === "lot") continue;
    addLitter(row(p.id, p.name, p.id), l);
  }
  return [...map.values()].sort((a, b) => b.births - a.births || b.mated - a.mated || a.name.localeCompare(b.name));
}

/* ---------- Messages au propriétaire ---------- */
const fr = (d: string) => d.slice(0, 10).split("-").reverse().join("/");
export function ownerCalendarText(db: DemoDB, c: ReproCase, today: string): string {
  const f = patientOf(db, c.femaleId)!, d = caseDates(db, c);
  const steps = caseSteps(db, c, today).filter((s) => s.owner && !s.done && s.date >= today);
  return [`Bonjour, voici le calendrier de ${f.name}.`, d.due && !d.birth ? `${cap(guideOf(f)!.act)} attendu${/bas$/.test(guideOf(f)!.act) ? "e" : ""} vers le ${fr(d.due)}${d.dueFrom && d.dueTo ? ` (entre le ${fr(d.dueFrom)} et le ${fr(d.dueTo)})` : ""}.` : "", ...plannedOf(db, c).filter((p) => p.at.slice(0, 10) >= today).map((p, i) => `- ${whenText(p.at)} : ${matingRank(db, c, i)}.`), ...steps.map((s) => `- ${fr(s.date)} : ${s.owner}`), "Les dates sont approximatives. Au moindre doute, appelez-nous."].filter(Boolean).join("\n");
}
export function ownerLabourText(db: DemoDB, c: ReproCase): string | undefined {
  const f = patientOf(db, c.femaleId)!, g = guideOf(f);
  if (!g || !guideValidation(db, g.key)) return undefined;
  const lim = limitsOf(db, g.key);
  const waits = [lim.first != null && `elle pousse fort depuis ${hoursText(lim.first)} sans résultat`, lim.next != null && `plus de ${hoursText(lim.next)} passent entre deux petits`, lim.placenta != null && `le placenta n'est pas sorti ${hoursText(lim.placenta)} après la naissance`].filter(Boolean) as string[];
  return [`Bonjour, le grand jour approche pour ${f.name}.`, `Signes qui annoncent : ${g.signs.join(" ; ")}.`, "Appelez-nous tout de suite si :", ...[...new Set([...waits, ...g.call])].map((x) => `- ${x}`), "Notez l'heure de chaque naissance. Ne tirez jamais sur un petit sans nous avoir appelés."].join("\n");
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
