/**
 * Console v2 : indicateurs de l'éditeur, calculés à partir des abonnements, paiements et compteurs d'usage
 * (des nombres envoyés par les cliniques, jamais un dossier ni un nom de client).
 */
import { addMonths, clinicDue, clinicUsers, cover, monthOf, today } from "./store";
import type { Clinic, ConsoleDB, UsageRow } from "./types";

export const months = (n: number, endExclusive = monthOf(today())) => Array.from({ length: n }, (_, i) => addMonths(endExclusive, i - n));

/** Écart en % entre deux valeurs (null si pas de base). */
export const pct = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 100) : null);

export const monthlyDue = (db: ConsoleDB, c: Clinic) => (c.period === "annuel" ? clinicDue(db, c) / 12 : clinicDue(db, c));

/**
 * Revenu récurrent ramené au mois, mois par mois. Approximation : une clinique compte à partir du mois de sa
 * création si elle est aujourd'hui active (l'historique des changements de statut n'est pas encore gardé).
 */
export function mrrSeries(db: ConsoleDB, ms: string[]) {
  return ms.map((m) => db.clinics.filter((c) => c.status === "actif" && c.createdAt.slice(0, 7) <= m).reduce((s, c) => s + monthlyDue(db, c), 0));
}

export const paidIn = (db: ConsoleDB, m: string) => db.payments.filter((p) => p.date.slice(0, 7) === m).reduce((s, p) => s + p.amount, 0);

export type UsageKey = "consultations" | "vaccinations" | "animalsSeen" | "animalsTotal" | "newAnimals" | "hospitalisations" | "necropsies" | "prescriptions" | "activeUsers";
export type OptKey = "missions" | "farmVaccinated" | "pharmacySales" | "diagnosed" | "suspected";
export const usageSum = (rows: UsageRow[], k: UsageKey | OptKey) => rows.reduce((s, u) => s + ((u[k] as number | undefined) ?? 0), 0);
export const usageIn = (db: ConsoleDB, m: string) => db.usage.filter((u) => u.month === m);

/** Santé d'une clinique (0 à 100) : paiement, rapports reçus, activité, places utilisées. */
export function health(db: ConsoleDB, c: Clinic, t = today()) {
  const m0 = monthOf(t);
  const mine = db.usage.filter((u) => u.clinicId === c.id).sort((a, b) => a.month.localeCompare(b.month));
  const last = mine.at(-1);
  const reasons: string[] = [];
  let pay = 30;
  if (c.status === "actif") {
    const s = cover(c, t, db.graceDays).state;
    pay = s === "a_jour" ? 30 : s === "a_renouveler" ? 20 : 0;
    if (s === "en_retard") reasons.push("abonnement en retard");
    if (s === "sans") { pay = 10; reasons.push("pas d'abonnement payé"); }
  }
  let report = 0;
  if (last && last.month >= addMonths(m0, -1)) report = 25;
  else if (last && last.month >= addMonths(m0, -2)) { report = 12; reasons.push("rapport d'usage en retard"); }
  else reasons.push(last ? "plus de rapport d'usage" : "aucun rapport d'usage");
  let activity = 0;
  if (last) {
    const prev = mine.slice(-4, -1);
    const avg = prev.length ? prev.reduce((s, u) => s + u.consultations, 0) / prev.length : last.consultations;
    const r = avg ? last.consultations / avg : 1;
    activity = r >= 0.8 ? 25 : r >= 0.4 ? 12 : 0;
    if (r < 0.4) reasons.push("activité en forte baisse");
    else if (r < 0.8) reasons.push("activité en baisse");
  }
  const seats = clinicUsers(db, c);
  const used = last?.activeUsers ?? 0;
  const seatRatio = seats ? used / seats : used > 0 ? 1 : 0;
  const seat = seatRatio >= 0.5 ? 20 : seatRatio > 0 ? 10 : 0;
  if (seats && seatRatio < 0.5) reasons.push("peu d'utilisateurs actifs");
  const score = pay + report + activity + seat;
  return { score, level: score >= 75 ? "bonne" : score >= 50 ? "a_suivre" : "a_risque", reasons, seats, used, seatRatio } as const;
}
export const HEALTH_LABEL = { bonne: "Bonne", a_suivre: "À suivre", a_risque: "À risque" } as const;

/** Échéances à venir : renouvellements d'abonnement et fins d'accès d'essai. */
export function upcoming(db: ConsoleDB, days = 30, t = today()) {
  const end = new Date(`${t}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + days);
  const lim = end.toISOString().slice(0, 10);
  const out: { date: string; kind: "renouvellement" | "essai"; label: string; amount?: number; clinicId?: string }[] = [];
  for (const c of db.clinics) if (c.status === "actif" && c.paidUntil && c.paidUntil >= t && c.paidUntil <= lim) out.push({ date: c.paidUntil, kind: "renouvellement", label: c.name, amount: clinicDue(db, c), clinicId: c.id });
  for (const tr of db.trials ?? []) { const a = tr.accesses[0]; if (tr.status === "valide" && a && a.until >= t && a.until <= lim) out.push({ date: a.until, kind: "essai", label: tr.request.org || tr.request.name }); }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** Encaissements attendus sur 30, 60 et 90 jours : chaque échéance d'abonnement dans la fenêtre (retards compris). */
export function forecast(db: ConsoleDB, t = today()) {
  const at = (d: number) => { const x = new Date(`${t}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10); };
  const addM = (d: string, n: number) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCMonth(x.getUTCMonth() + n); return x.toISOString().slice(0, 10); };
  const within = (lim: string) => db.clinics.filter((c) => c.status === "actif").reduce((s, c) => {
    let due = c.paidUntil ?? t;
    let n = 0;
    while (due <= lim && n < 24) { n++; due = addM(due, c.period === "annuel" ? 12 : 1); }
    return s + n * clinicDue(db, c);
  }, 0);
  return { d30: within(at(30)), d60: within(at(60)), d90: within(at(90)) };
}

/** Entonnoir des essais : demandes, validées, converties (clinique cliente avec le même nom ou téléphone). */
export function funnel(db: ConsoleDB) {
  const trials = db.trials ?? [];
  const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const converted = trials.filter((t) => db.clinics.some((c) => c.status !== "prospect" && ((t.request.org && norm(c.name).includes(norm(t.request.org))) || (t.request.phone && c.phone.replace(/\D/g, "").endsWith(t.request.phone.replace(/\D/g, "").slice(-8))))));
  return { requests: trials.length, pending: trials.filter((t) => t.status === "en_attente").length, approved: trials.filter((t) => t.status === "valide").length, refused: trials.filter((t) => t.status === "refuse").length, converted: converted.length };
}

/** Modules utilisés : part des cliniques qui ont au moins un acte de ce type dans le mois. */
export function adoption(rows: UsageRow[]) {
  const n = rows.length || 1;
  const has = (f: (u: UsageRow) => number | undefined) => Math.round((rows.filter((u) => (f(u) ?? 0) > 0).length / n) * 100);
  return [
    { label: "Consultations", value: has((u) => u.consultations) },
    { label: "Vaccinations", value: has((u) => u.vaccinations) },
    { label: "Ordonnances", value: has((u) => u.prescriptions) },
    { label: "Pharmacie (comptoir)", value: has((u) => u.pharmacySales) },
    { label: "Hospitalisation", value: has((u) => u.hospitalisations) },
    { label: "Élevage et missions", value: has((u) => u.missions) },
    { label: "Diagnostics notés", value: has((u) => u.diagnosed) },
    { label: "Autopsies", value: has((u) => u.necropsies) },
  ].sort((a, b) => b.value - a.value);
}

export function csv(rows: (string | number)[][]) {
  return "\uFEFF" + rows.map((r) => r.map((v) => { const s = String(v ?? ""); return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(";")).join("\r\n");
}
