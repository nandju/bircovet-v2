import { APP_VERSION } from "./incidents";
import { loadServerConf } from "./serverClient";
import type { UsageCounters } from "./licence";
import type { DemoDB } from "./types";
import { baseMolecules } from "./pharma/model";

/**
 * Compteurs d'usage d'un mois (AAAA-MM), envoyés à l'éditeur pour le suivi des abonnements.
 * Uniquement des nombres : aucun nom de client ou d'animal, aucun montant, aucun contenu de dossier.
 */
export function usageCounters(db: DemoDB, month: string): UsageCounters {
  const inM = (d?: string) => (d ?? "").slice(0, 7) === month;
  const cons = db.consultations.filter((c) => !c.legacy && inM(c.date));
  const seen = new Set(cons.map((c) => c.patientId));
  const species: Record<string, number> = {};
  for (const id of seen) {
    const sp = db.patients.find((p) => p.id === id)?.species ?? "Autre";
    species[sp] = (species[sp] ?? 0) + 1;
  }
  const health = healthStats(db, month);
  return {
    month,
    animalsTotal: db.patients.filter((p) => !p.archived).length,
    animalsSeen: seen.size,
    newAnimals: db.patients.filter((p) => inM(p.createdAt)).length,
    consultations: cons.length,
    vaccinations: db.patients.reduce((s, p) => s + (p.vaccinations ?? []).filter((v) => inM(v.date)).length, 0),
    hospitalisations: db.hospitalizations.filter((h) => inM(h.admittedAt)).length,
    necropsies: (db.necropsies ?? []).filter((n) => inM(n.date)).length,
    prescriptions: new Set(db.prescriptions.filter((r) => inM(r.date)).map((r) => r.orderId ?? r.id)).size,
    activeUsers: new Set(db.audit.filter((a) => inM(a.date)).map((a) => a.userId)).size,
    sites: db.establishments.length,
    species,
    appVersion: APP_VERSION,
    missions: db.missions.filter((m) => inM(m.date)).length,
    farmVaccinated: db.farms.reduce((s, f) => s + (f.interventions ?? []).filter((i) => i.kind === "vaccination" && inM(i.date)).reduce((t, i) => t + (i.count || 0), 0), 0),
    pharmacySales: db.invoices.filter((i) => i.channel === "comptoir" && i.kind === "facture" && i.status !== "brouillon" && i.status !== "annulee" && inM(i.date)).length,
    diagnosed: health.diagnosed,
    suspected: health.suspected,
    pathologies: db.settings.shareHealthStats ? health.pathologies : undefined,
    ...sanitaryStats(db, month, health.pathologies),
    ads: Object.fromEntries((db.announcements ?? []).filter((a) => a.fromEditor).map((a) => [a.id.replace(/^ed-/, ""), { v: a.views, c: a.clicks }])),
    pages: db.settings.sharePageUse === false ? undefined : Object.fromEntries(Object.entries(db.pageUse?.find((x) => x.month === month)?.pages ?? {}).map(([k, p]) => [k, { n: p.n, u: p.who.length, s: p.s, e: p.e }])),
  };
}

/** Libellé de maladie ramené à une forme commune (« Parvovirose », « parvovirose » → une seule ligne). */
export function pathologyKey(label: string): string {
  const t = label.replace(/\s+/g, " ").trim().replace(/[.;:]+$/, "").trim();
  if (t.length < 3) return "";
  const low = t.toLowerCase().slice(0, 60);
  return low.charAt(0).toUpperCase() + low.slice(1);
}
const splitLabels = (s?: string) => (s ?? "").split(/[,;\n/]|\s+ou\s+/i).map(pathologyKey).filter(Boolean);

/**
 * Diagnostics et suspicions du mois : consultations (diagnostic posé, hypothèses), prises en charge d'élevage
 * (diagnostic) et autopsies (conclusion, hypothèses). Aucun nom de client ou d'animal, seulement des libellés comptés.
 */
export function healthStats(db: DemoDB, month: string) {
  const inM = (d?: string) => (d ?? "").slice(0, 7) === month;
  const pathologies: Record<string, { d: number; s: number }> = {};
  let diagnosed = 0, suspected = 0;
  const add = (labels: string[], kind: "d" | "s") => {
    for (const k of labels) {
      (pathologies[k] = pathologies[k] ?? { d: 0, s: 0 })[kind]++;
      if (kind === "d") diagnosed++; else suspected++;
    }
  };
  for (const c of db.consultations) {
    if (c.legacy || !inM(c.date)) continue;
    add(splitLabels(c.diagnosis), "d");
    add(splitLabels(c.hypotheses).filter((h) => !splitLabels(c.diagnosis).includes(h)), "s");
  }
  for (const cc of db.careCases ?? []) if (inM(cc.openedAt)) add(splitLabels(cc.diagnosis), "d");
  for (const n of db.necropsies ?? []) if (inM(n.date)) { add(splitLabels(n.conclusion), "d"); add(splitLabels(n.hypotheses), "s"); }
  const top = Object.fromEntries(Object.entries(pathologies).sort((a, b) => b[1].d + b[1].s - (a[1].d + a[1].s)).slice(0, 30));
  return { diagnosed, suspected, pathologies: top };
}

/**
 * Envoi des compteurs au serveur (qui les range dans l'espace de l'éditeur). Sans serveur configuré : rien.
 * Renvoie vrai si l'envoi a réussi.
 */
export async function sendUsage(db: DemoDB, months: string[]): Promise<boolean> {
  const conf = loadServerConf();
  if (!conf?.url || !conf.token) return false;
  try {
    for (const m of months) {
      const r = await fetch(`${conf.url}/api/plateforme/usage`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${conf.token}` }, body: JSON.stringify(usageCounters(db, m)) });
      if (!r.ok) return false;
    }
    return true;
  } catch {
    return false;
  }
}

/** Publicités de l'éditeur destinées à cette clinique (null sans serveur). */
export async function fetchEditorAds(): Promise<import("./services/adminService").EditorAd[] | null> {
  const conf = loadServerConf();
  if (!conf?.url || !conf.token) return null;
  try {
    const r = await fetch(`${conf.url}/api/plateforme/publicites-recues`, { headers: { authorization: `Bearer ${conf.token}` } });
    if (!r.ok) return null;
    const b = (await r.json()) as { ad: import("./services/adminService").EditorAd }[];
    return Array.isArray(b) ? b.map((x) => x.ad) : null;
  } catch {
    return null;
  }
}

/** Clés révoquées par l'éditeur, lues dans la fiche licence de la clinique sur le serveur (null sans serveur). */
export async function fetchRevocations(): Promise<string[] | null> {
  const conf = loadServerConf();
  if (!conf?.url || !conf.token) return null;
  try {
    const r = await fetch(`${conf.url}/api/plateforme/ma-licence`, { headers: { authorization: `Bearer ${conf.token}` } });
    if (!r.ok) return null;
    const b = (await r.json()) as { revoked_keys?: string[] };
    return b.revoked_keys ?? [];
  } catch {
    return null;
  }
}

/**
 * Maladies à déclaration obligatoire suivies par la console (liste de départ, à valider avec les services
 * vétérinaires officiels du pays) : libellé affiché et motif de reconnaissance dans les diagnostics.
 */
export const MDO: { label: string; re: RegExp }[] = [
  { label: "Rage", re: /\brage\b/i },
  { label: "Peste porcine africaine", re: /peste porcine africaine|\bppa\b/i },
  { label: "Peste porcine classique", re: /peste porcine classique|\bppc\b/i },
  { label: "Péripneumonie contagieuse bovine (PPCB)", re: /p[ée]ripneumonie|\bppcb\b/i },
  { label: "Peste des petits ruminants (PPR)", re: /peste des petits ruminants|\bppr\b/i },
  { label: "Fièvre aphteuse", re: /fi[èe]vre aphteuse/i },
  { label: "Influenza aviaire", re: /influenza aviaire|grippe aviaire/i },
  { label: "Maladie de Newcastle", re: /newcastle/i },
  { label: "Charbon bactéridien", re: /charbon bact[ée]ridien|\banthrax\b/i },
  { label: "Tuberculose bovine", re: /tuberculose/i },
  { label: "Brucellose", re: /brucellose/i },
  { label: "Dermatose nodulaire contagieuse", re: /dermatose nodulaire/i },
];
const mdoOf = (label: string) => MDO.find((m) => m.re.test(label))?.label;

/** Maladie visée par un vaccin, d'après son nom (repère simple ; « Autre vaccin » sinon). */
const VACCINE_DISEASES: [RegExp, string][] = [
  [/rage|rabi/i, "Rage"], [/newcastle|\bnd\b|la ?sota|hb1/i, "Maladie de Newcastle"], [/gumboro|ibd/i, "Gumboro"], [/bronchite|\bib\b/i, "Bronchite infectieuse"],
  [/marek/i, "Marek"], [/variole|pox/i, "Variole aviaire"], [/ppr|petits ruminants/i, "PPR"], [/ppcb|p[ée]ripneumonie/i, "PPCB"],
  [/pasteurell/i, "Pasteurellose"], [/charbon/i, "Charbon"], [/parvo/i, "Parvovirose"], [/maladie de carr[ée]|distemper/i, "Maladie de Carré"],
  [/leptospir/i, "Leptospirose"], [/typhus|panleuco/i, "Typhus du chat"], [/coryza/i, "Coryza"], [/chpl|dhpp|cpp|cdhp|polyval/i, "Vaccin polyvalent du chien"],
];
const vaccineDisease = (name: string) => VACCINE_DISEASES.find(([re]) => re.test(name))?.[1] ?? "Autre vaccin";

/** Campagnes, vaccinations par maladie, MDO, molécules dispensées et couples maladie-molécule du mois. */
export function sanitaryStats(db: DemoDB, month: string, pathologies: Record<string, { d: number; s: number }> = healthStats(db, month).pathologies) {
  const inM = (d?: string) => (d ?? "").slice(0, 7) === month;
  const campaigns: Record<string, { kind: string; acts: number }> = {};
  for (const c of db.campaigns ?? []) {
    if ((c.startDate ?? "").slice(0, 7) > month || (c.endDate && c.endDate.slice(0, 7) < month)) continue;
    const acts = db.consultations.filter((x) => x.campaignId === c.id && inM(x.date)).length + db.invoices.filter((x) => x.campaignId === c.id && inM(x.date)).length;
    campaigns[c.name.slice(0, 60)] = { kind: c.kind, acts };
  }
  if (!db.settings.shareHealthStats) return { campaigns };
  const vaccinesByDisease: Record<string, number> = {};
  for (const p of db.patients) for (const v of p.vaccinations ?? []) if (inM(v.date)) { const k = vaccineDisease(v.name); vaccinesByDisease[k] = (vaccinesByDisease[k] ?? 0) + 1; }
  for (const f of db.farms) for (const i of f.interventions ?? []) if (i.kind === "vaccination" && inM(i.date)) { const k = vaccineDisease(`${i.product ?? ""} ${i.problem ?? ""}`); vaccinesByDisease[k] = (vaccinesByDisease[k] ?? 0) + (i.count || 0); }
  const mdo: Record<string, { d: number; s: number }> = {};
  for (const [k, v] of Object.entries(pathologies)) { const m = mdoOf(k); if (m) { const x = (mdo[m] = mdo[m] ?? { d: 0, s: 0 }); x.d += v.d; x.s += v.s; } }
  const molName = moleculeNamer(db);
  const molecules: Record<string, number> = {};
  for (const m of db.movements) {
    if (!inM(m.date) || m.qty >= 0 || (m.type !== "delivrance" && m.type !== "administration")) continue;
    for (const n of molName(m.productId)) molecules[n] = (molecules[n] ?? 0) + 1;
  }
  const pairs: Record<string, number> = {};
  for (const c of db.consultations) {
    if (c.legacy || !inM(c.date) || !c.diagnosis?.trim()) continue;
    const dis = splitLabels(c.diagnosis);
    const mols = new Set<string>();
    for (const r of db.prescriptions) if (r.consultationId === c.id && r.status !== "annulee") { if (r.productId) molName(r.productId).forEach((n) => mols.add(n)); else if (r.molecule) mols.add(pathologyKey(r.molecule)); }
    for (const a of c.administered ?? []) molName(a.productId).forEach((n) => mols.add(n));
    for (const d of dis) for (const m of mols) { const k = `${d}|${m}`.slice(0, 120); pairs[k] = (pairs[k] ?? 0) + 1; }
  }
  const top = <T,>(o: Record<string, T>, n: number, w: (v: T) => number) => Object.fromEntries(Object.entries(o).sort((a, b) => w(b[1]) - w(a[1])).slice(0, n));
  return { campaigns, vaccinesByDisease, mdo, molecules: top(molecules, 40, (x) => x), pairs: top(pairs, 60, (x) => x) };
}

/** Noms des molécules d'un article (composition, sinon principe actif écrit), forme commune. */
function moleculeNamer(db: DemoDB) {
  let names: Map<string, string> | null = null;
  const cache = new Map<string, string[]>();
  return (productId: string): string[] => {
    if (cache.has(productId)) return cache.get(productId)!;
    const p = db.products.find((x) => x.id === productId);
    let out: string[] = [];
    if (p?.composition?.length) {
      if (!names) names = new Map(baseMolecules().map((m) => [m.id, m.name]));
      out = p.composition.map((c) => pathologyKey(names!.get(c.moleculeId) ?? c.moleculeId)).filter(Boolean);
    } else if (p?.activeIngredient) out = p.activeIngredient.split(/[+,;/]/).map(pathologyKey).filter(Boolean);
    cache.set(productId, out);
    return out;
  };
}

/** Réglage d'ouverture signé par l'éditeur, déposé sur le serveur pour cette clinique (null sans serveur ou sans réglage). */
export async function fetchOpening(): Promise<string | null> {
  const conf = loadServerConf();
  if (!conf?.url || !conf.token) return null;
  try {
    const r = await fetch(`${conf.url}/api/plateforme/mon-ouverture`, { headers: { authorization: `Bearer ${conf.token}` } });
    return r.ok ? (((await r.json()) as { key?: string | null }).key ?? null) : null;
  } catch {
    return null;
  }
}
/** Envoie un avis sur une fonction à l'essai (false : pas de serveur, l'avis se copie en code). */
export async function postFeedback(f: import("./opening").PilotFeedback): Promise<boolean> {
  const conf = loadServerConf();
  if (!conf?.url || !conf.token) return false;
  try {
    return (await fetch(`${conf.url}/api/plateforme/retours`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${conf.token}` }, body: JSON.stringify(f) })).ok;
  } catch {
    return false;
  }
}
