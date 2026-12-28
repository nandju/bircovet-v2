import { buildPolicy, defaultRule, policyDigest, readFeedbackCodes, type ExtraPage, type OpenRule } from "../../src/lib/opening";
import { ALL_FEATURES, NO_EXPIRY, signLicence, signPayload, type FeatureKey, type LicencePayload, type UsageCounters } from "../../src/lib/licence";
import { DEMO_PRIVATE_KEY } from "./demoKey";
import { issueTrialAccess, readTrialRequestCode, type TrialRequest } from "../../src/lib/demoAccess";
import type { Ad, AuditRow, Clinic, ClinicDiscount, ConsoleDB, Job, JobKind, Member, MemberRole, Payment, Plan, Trial, UsageRow } from "./types";

const KEY = "cliva.console.v1";
export const uid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const today = () => new Date().toISOString().slice(0, 10);
export const monthOf = (d: string) => d.slice(0, 7);
export const addMonths = (month: string, n: number) => {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y!, m! - 1 + n, 1));
  return d.toISOString().slice(0, 7);
};

/* ───── Droits ───── */
export type Action = "voir" | "paiements" | "licences" | "revoquer" | "cliniques" | "formules" | "equipe" | "stats" | "publicites" | "essais" | "ouverture" | "maintenance";
export const ROLE_LABEL: Record<MemberRole, string> = { proprietaire: "Propriétaire", developpeur: "Développeur", assistant_paiements: "Assistant paiements et licences", lecture: "Lecture seule" };
const RIGHTS: Record<MemberRole, Action[]> = {
  proprietaire: ["voir", "paiements", "licences", "revoquer", "cliniques", "formules", "equipe", "stats", "publicites", "essais", "ouverture", "maintenance"],
  developpeur: ["voir", "licences", "stats", "cliniques", "publicites", "essais", "ouverture", "maintenance"],
  assistant_paiements: ["voir", "paiements", "licences", "stats", "essais", "maintenance"],
  lecture: ["voir", "stats"],
};
export const ACTION_LABEL: Record<Action, string> = { voir: "Voir les cliniques et les chiffres", paiements: "Enregistrer des paiements", licences: "Délivrer des clés de licence", revoquer: "Révoquer une clé", cliniques: "Créer et modifier les cliniques", formules: "Modifier les formules", equipe: "Gérer l'équipe", stats: "Voir les statistiques d'usage", publicites: "Créer et diffuser les publicités", essais: "Valider les demandes d'essai de la démo", maintenance: "Gérer la maintenance et les interventions", ouverture: "Ouvrir, fermer ou mettre à l'essai des pages et des fonctions" };
export const can = (m: Member | undefined, a: Action) => !!m && m.active && RIGHTS[m.role].includes(a);
export const RIGHTS_TABLE = RIGHTS;

/* ───── Couverture ───── */
export function extendCoverage(paidUntil: string | undefined, from: string, period: "mensuel" | "annuel", periods: number) {
  const start = paidUntil && paidUntil > from ? paidUntil : from;
  const d = new Date(`${start}T00:00:00Z`);
  if (period === "annuel") d.setUTCFullYear(d.getUTCFullYear() + periods);
  else d.setUTCMonth(d.getUTCMonth() + periods);
  return d.toISOString().slice(0, 10);
}
/** Clinique qui a tout acheté : des fonctions à vie et aucun abonnement. */
export const lifeOnly = (c: Pick<Clinic, "lifetime" | "subscription">) => !!c.lifetime?.length && c.subscription === 0;
export type Cover = "a_vie" | "a_jour" | "a_renouveler" | "en_retard" | "sans";
export function cover(c: Pick<Clinic, "paidUntil"> & Partial<Pick<Clinic, "lifetime" | "subscription">>, t: string, grace: number): { state: Cover; days: number | null } {
  if (lifeOnly({ lifetime: c.lifetime, subscription: c.subscription ?? 1 })) return { state: "a_vie", days: null };
  if (!c.paidUntil) return { state: "sans", days: null };
  const days = Math.round((Date.parse(`${c.paidUntil}T00:00:00Z`) - Date.parse(`${t}T00:00:00Z`)) / 86_400_000);
  if (days > 30) return { state: "a_jour", days };
  if (days >= -grace) return { state: "a_renouveler", days };
  return { state: "en_retard", days };
}
export const COVER_LABEL: Record<Cover, string> = { a_vie: "À vie", a_jour: "À jour", a_renouveler: "À renouveler", en_retard: "En retard", sans: "Sans abonnement" };

export function featuresOf(db: ConsoleDB, c: Clinic): FeatureKey[] {
  const plan = db.plans.find((p) => p.id === c.planId);
  const set = new Set<FeatureKey>(lifeOnly(c) ? [] : plan?.features ?? []);
  c.featuresOn.forEach((f) => set.add(f));
  c.featuresOff.forEach((f) => set.delete(f));
  c.lifetime?.forEach((f) => set.add(f)); // acheté à vie : jamais retiré
  return ALL_FEATURES.filter((f) => set.has(f));
}
export const licencePaid = (db: ConsoleDB, clinicId: string) => db.payments.filter((p) => p.clinicId === clinicId && p.kind === "licence").reduce((s, p) => s + p.amount, 0);
/** Reste à payer sur l'installation : une remise accordée compte comme réglée. */
export const licenceLeft = (db: ConsoleDB, c: Clinic) => Math.max(0, c.licencePrice - db.payments.filter((p) => p.clinicId === c.id && p.kind === "licence").reduce((s, p) => s + p.amount + (p.discount ?? 0), 0));
/** Revenu mensuel récurrent (abonnements des cliniques actives, ramenés au mois). */
/** Prix par défaut d'un utilisateur supplémentaire, par mois (F). */
export const EXTRA_USER_PRICE = 10000;
/** Utilisateurs autorisés : ceux de la formule (ou convenus) plus les utilisateurs supplémentaires ; 0 = illimité. */
export function clinicUsers(db: ConsoleDB, c: Clinic): number {
  const p = db.plans.find((x) => x.id === c.planId);
  const base = c.maxUsers ?? p?.maxUsers ?? 0;
  return base === 0 ? 0 : base + (c.extraUsers ?? 0);
}
/** Maintenance ramenée au mois. */
export const maintenanceMonthly = (c: Clinic) => (c.maintenance ? (c.maintenance.period === "annuel" ? c.maintenance.amount / 12 : c.maintenance.amount) : 0);
/** Prix d'une période sans remise : abonnement + utilisateurs supplémentaires (prix mensuel, ×12 à l'année). */
export function clinicGross(db: ConsoleDB, c: Clinic): number {
  if (lifeOnly(c)) return 0;
  const p = db.plans.find((x) => x.id === c.planId);
  const unlimited = (c.maxUsers ?? p?.maxUsers ?? 0) === 0;
  const extra = unlimited ? 0 : (c.extraUsers ?? 0) * (p?.extraUserPrice ?? EXTRA_USER_PRICE);
  return c.subscription + extra * (c.period === "annuel" ? 12 : 1);
}
/** Remise en francs sur un prix, jamais plus que le prix. */
export const discountOf = (price: number, mode: "pct" | "montant", value: number) => Math.min(price, Math.max(0, Math.round(mode === "pct" ? (price * value) / 100 : value)));
/** Remise durable encore valable pour une période qui commence ce jour-là. */
export const discountOn = (c: Clinic, on = today()) => (c.discount && c.discount.value > 0 && (!c.discount.until || on <= c.discount.until) ? c.discount : undefined);
/** Montant dû pour la période qui commence ce jour-là, remise déduite. */
export function clinicDue(db: ConsoleDB, c: Clinic, on = today()): number {
  const g = clinicGross(db, c);
  const d = discountOn(c, on);
  return d ? g - discountOf(g, d.mode, d.value) : g;
}
/** Montant dû pour plusieurs périodes à la suite : la remise s'arrête à sa date. */
export function dueFor(db: ConsoleDB, c: Clinic, periods: number, from = today()): number {
  let sum = 0;
  for (let i = 0; i < periods; i++) sum += clinicDue(db, c, i ? extendCoverage(c.paidUntil, from, c.period, i) : c.paidUntil && c.paidUntil > from ? c.paidUntil : from);
  return sum;
}
/** Ce qu'une clinique paie, comparé au prix de sa formule (mêmes utilisateurs en plus), le tout ramené au mois. */
export function planCompare(db: ConsoleDB, c: Clinic, on = today()) {
  const p = db.plans.find((x) => x.id === c.planId);
  const month = (v: number, period: "mensuel" | "annuel") => (period === "annuel" ? v / 12 : v);
  const extras = month(clinicGross(db, c) - (lifeOnly(c) ? 0 : c.subscription), c.period);
  const normal = Math.round((p ? month(p.subscription, p.period) : month(c.subscription, c.period)) + extras);
  const pays = Math.round(month(clinicDue(db, c, on), c.period));
  const given = db.payments.filter((x) => x.clinicId === c.id).reduce((s, x) => s + (x.discount ?? 0), 0);
  return { normal, pays, off: normal - pays, pct: normal ? Math.round(((normal - pays) / normal) * 1000) / 10 : 0, agreed: Math.round(month(clinicGross(db, c), c.period)) !== normal, given };
}
export const discountText = (d: ClinicDiscount) => `${d.mode === "pct" ? `${String(d.value).replace(".", ",")} %` : `${d.value.toLocaleString("fr-FR")} F`}${d.until ? ` jusqu'au ${d.until.split("-").reverse().join("/")}` : ""}`;
export const mrr = (db: ConsoleDB) => db.clinics.filter((c) => c.status === "actif").reduce((s, c) => s + (c.period === "annuel" ? clinicDue(db, c) / 12 : clinicDue(db, c)) + maintenanceMonthly(c), 0);

/* ───── Données d'exemple ───── */
function seed(): ConsoleDB {
  const t = today();
  const m0 = monthOf(t);
  const owner: Member = { id: "m-owner", name: "Dr AKESSE Marc Hervé", email: "proprietaire@exemple.ci", role: "proprietaire", active: true, createdAt: t };
  const plans: Plan[] = [
    // Formules Cliva (montants de la grille tarifaire, à ajuster dans la console) ; frais uniques d'installation et formation.
    { id: "essentiel", name: "Vita", licencePrice: 250000, subscription: 50000, period: "mensuel", features: ["crm", "fne", "campagnes"], maxUsers: 3, maxSites: 1, extraUserPrice: 10000 },
    { id: "pro", name: "Medica", licencePrice: 250000, subscription: 75000, period: "mensuel", features: ["crm", "fne", "campagnes", "hospitalisation", "pharmacie_avancee", "achats", "rapports_avances", "autopsies", "domicile", "finances_avancees", "multi_sites"], maxUsers: 6, maxSites: 3, extraUserPrice: 10000 },
    { id: "complet", name: "Magna", licencePrice: 250000, subscription: 100000, period: "mensuel", features: [...ALL_FEATURES], maxUsers: 0, maxSites: 0 },
  ];
  const mk = (n: number, name: string, city: string, planId: string, status: Clinic["status"], monthsPaid: number, ago: number): Clinic => {
    const p = plans.find((x) => x.id === planId)!;
    return { id: `cl-${n}`, code: `CLI-${String(n).padStart(3, "0")}`, name, city, contactName: `Contact ${n} (exemple)`, phone: `07 00 00 00 ${String(n).padStart(2, "0")}`, email: `contact${n}@exemple.ci`, planId, status, paidUntil: status === "prospect" ? undefined : extendCoverage(undefined, t, "mensuel", monthsPaid), licencePrice: p.licencePrice, subscription: p.subscription, period: p.period, featuresOn: [], featuresOff: [], notes: "", createdAt: `${addMonths(m0, -ago)}-05` };
  };
  const clinics: Clinic[] = [
    { ...mk(1, "BIRCOVET (usage interne)", "Yopougon", "complet", "interne", 12, 8), subscription: 0, licencePrice: 0, notes: "Clinique de l'éditeur : pas de facturation." },
    { ...mk(2, "Clinique des Palmiers (exemple)", "Cocody", "pro", "actif", 2, 6), extraUsers: 2 },
    mk(3, "Cabinet Les Lagunes (exemple)", "Marcory", "essentiel", "actif", 0, 5),
    mk(4, "Clinique du Plateau (exemple)", "Plateau", "complet", "actif", 9, 4),
    mk(5, "Véto Rural Bouaké (exemple)", "Bouaké", "pro", "actif", -1, 5),
    mk(6, "Cabinet San-Pédro (exemple)", "San-Pédro", "essentiel", "prospect", 0, 0),
  ];
  clinics[2]!.paidUntil = extendCoverage(undefined, t, "mensuel", 0).replace(/-\d\d$/, `-${String(Math.min(28, Number(t.slice(8)) + 12)).padStart(2, "0")}`);
  clinics[4]!.paidUntil = (() => { const d = new Date(`${t}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - 25); return d.toISOString().slice(0, 10); })();
  clinics[4]!.featuresOn = ["elevage"];
  const payments: Payment[] = [];
  for (const c of clinics.filter((x) => x.status === "actif")) {
    payments.push({ id: uid("pay"), clinicId: c.id, kind: "licence", amount: c.licencePrice, method: "virement", reference: `LIC-${c.code}`, periods: 0, date: c.createdAt, byId: owner.id });
    const n = c.period === "annuel" ? 1 : 4;
    for (let i = 0; i < n; i++) payments.push({ id: uid("pay"), clinicId: c.id, kind: "abonnement", amount: c.subscription, method: i % 2 ? "mobile_money" : "especes", reference: `AB-${c.code}-${i + 1}`, periods: 1, date: `${addMonths(m0, -i)}-0${(i % 8) + 1}`, byId: owner.id });
  }
  // Compteurs d'usage d'exemple : 6 mois par clinique.
  const usage = [] as ConsoleDB["usage"];
  const prof: Record<string, number> = { "cl-1": 1.6, "cl-2": 1.1, "cl-3": 0.5, "cl-4": 1.4, "cl-5": 0.8 };
  for (const c of clinics.filter((x) => prof[x.id])) {
    for (let i = 6; i >= 1; i--) {
      const month = addMonths(m0, -i);
      const f = prof[c.id]! * (1 + ((i * 7 + Number(c.id.slice(3))) % 5) / 10);
      const low = c.id === "cl-3" && i <= 2; // clinique qui décroche : alerte d'inactivité
      const cons = low ? Math.round(4 / i) : Math.round(80 * f);
      usage.push({ clinicId: c.id, month, animalsTotal: Math.round(600 * f), animalsSeen: Math.round(cons * 0.8), newAnimals: Math.round(cons * 0.2), consultations: cons, vaccinations: Math.round(cons * 0.45), hospitalisations: Math.round(cons * 0.06), necropsies: c.id === "cl-5" ? 3 : 0, prescriptions: Math.round(cons * 0.7), activeUsers: Math.max(1, Math.round(4 * f)), sites: 1, species: c.id === "cl-5" ? { Bovin: Math.round(cons * 0.4), Volaille: Math.round(cons * 0.3), Chien: Math.round(cons * 0.3) } : { Chien: Math.round(cons * 0.55), Chat: Math.round(cons * 0.3), NAC: Math.round(cons * 0.05) }, appVersion: "v68", ...demoSanitary(c.id, i, f), ads: { "pub-demo-1": { v: Math.round(300 * f * (7 - i) / 6), c: Math.round(9 * f * (7 - i) / 6) }, ...(c.id === "cl-5" ? { "pub-demo-2": { v: Math.round(120 * (7 - i) / 6), c: Math.round(6 * (7 - i) / 6) } } : {}) }, missions: c.id === "cl-5" ? 4 + (i % 3) : i % 2, farmVaccinated: c.id === "cl-5" ? Math.round(900 * f) : 0, pharmacySales: Math.round(cons * 1.6), diagnosed: Math.round(cons * 0.6), suspected: Math.round(cons * 0.25), pathologies: c.id === "cl-5" ? { "Newcastle (exemple)": { d: 2, s: 3 }, "Coccidiose (exemple)": { d: Math.round(5 * f), s: 2 }, "Trypanosomose (exemple)": { d: 3, s: 2 } } : { "Parvovirose (exemple)": { d: Math.round(6 * f), s: 2 }, "Gale (exemple)": { d: Math.round(8 * f), s: 1 }, "Ehrlichiose (exemple)": { d: Math.round(3 * f), s: Math.round(4 * f) }, "Coryza du chat (exemple)": { d: Math.round(4 * f), s: 1 } }, receivedAt: `${addMonths(month, 1)}-01T06:00:00Z` });
    }
  }
  demoPages(usage);
  return { version: 1, editorName: "Éditeur Cliva", graceDays: 15, members: [owner, { id: "m-dev", name: "Développeur (exemple)", email: "dev@exemple.ci", role: "developpeur", active: true, createdAt: t }, { id: "m-pay", name: "Assistant paiements (exemple)", email: "paiements@exemple.ci", role: "assistant_paiements", active: true, createdAt: t }], plans, clinics, payments, keys: [], usage, audit: [], trials: demoTrials(), ads: [
    { id: "pub-demo-1", title: "Vaccin antirabique : offre cliniques", sponsor: "Laboratoire partenaire (exemple)", text: "Conditionnement 10 doses, remise sur les commandes groupées (offre fictive).", link: "https://example.com", placements: ["dashboard", "pharmacie"], active: true, clinicIds: [], cities: [], price: 150000, createdAt: `${addMonths(m0, -6)}-01` },
    { id: "pub-demo-2", title: "Aliment ponte démarrage", sponsor: "Distributeur d'aliments (exemple)", text: "Nouveau prémix disponible chez votre fournisseur (offre fictive).", placements: ["dashboard"], active: true, clinicIds: ["cl-5"], cities: [], createdAt: `${addMonths(m0, -3)}-01` },
  ] };
}

/** Pages utilisées d'exemple (inventées), sur les seuls compteurs d'exemple qui n'en ont pas. */
function demoPages(usage: UsageRow[]) {
  // page : [ouvertures, enregistrements, refus] pour 100 consultations ; « rural » = seulement la clinique rurale.
  const P: Record<string, [number, number, number, ("rural" | "peu" | "baisse")?]> = {
    "/": [260, 0, 0], "/patients": [240, 60, 4], "/consultations": [170, 95, 9], "/stock/vente": [150, 120, 11], "/agenda": [140, 45, 3], "/clients": [90, 22, 2], "/facturation": [85, 48, 6], "/finances/caisses": [52, 24, 9], "/stock/catalogue": [48, 14, 1], "/prescriptions": [44, 30, 2], "/relation-client/rappels": [40, 18, 1, "baisse"], "/stock/inventaires": [14, 12, 6], "/finances/depenses": [30, 21, 2], "/facturation/fne": [26, 15, 7], "/hospitalisation": [18, 14, 1], "/achats/receptions": [12, 9, 1], "/rapports/journee": [22, 0, 0],
    "/reproduction": [6, 3, 0, "peu"], "/alimentation": [9, 2, 0, "peu"], "/lexique": [4, 0, 0, "peu"], "/consultations/cas-cliniques": [3, 1, 0, "peu"], "/exploitations": [70, 32, 3, "rural"], "/missions": [55, 26, 2, "rural"], "/exploitations/suivi": [34, 28, 8, "rural"],
  };
  const last = usage.reduce((m, u) => (u.month > m ? u.month : m), "");
  for (const u of usage) {
    if (u.pages || !/^cl-[1-5]$/.test(u.clinicId) || !u.receivedAt.endsWith("-01T06:00:00Z")) continue;
    u.pages = {};
    for (const [id, [n, s, e, tag]] of Object.entries(P)) {
      if ((tag === "rural" && u.clinicId !== "cl-5") || (tag === "peu" && u.clinicId !== "cl-1")) continue;
      const k = (u.consultations / 100) * (tag === "baisse" && u.month === last ? 0.4 : 1);
      u.pages[id] = { n: Math.round(n * k), u: Math.min(u.activeUsers, Math.max(1, Math.round(n / 40))), s: Math.round(s * k), e: Math.round(e * k) };
    }
  }
}

/** Demandes d'essai d'exemple (inventées) : une en attente, une validée en cours, une devenue cliente. */
function demoTrials(): Trial[] {
  const t = today();
  const at = (d: number) => { const x = new Date(`${t}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10); };
  const req = (id: string, name: string, org: string, city: string, phone: string, ago: number) => ({ v: 1 as const, id, name, org, orgType: "clinique" as const, city, phone, createdAt: `${at(-ago)}T09:00:00.000Z` });
  return [
    { request: req("tr-demo-1", "Dr Exemple Koné", "Clinique Riviera (exemple)", "Cocody", "07 11 22 33 44", 1), status: "en_attente", receivedAt: `${at(-1)}T09:05:00.000Z`, accesses: [] },
    { request: req("tr-demo-2", "Dr Exemple Diallo", "Cabinet Grand-Bassam (exemple)", "Grand-Bassam", "05 22 33 44 55", 6), status: "valide", receivedAt: `${at(-6)}T10:00:00.000Z`, decidedAt: `${at(-5)}T08:00:00.000Z`, accesses: [{ key: "DEMO", from: at(-5), until: at(9), days: 14, issuedAt: `${at(-5)}T08:00:00.000Z` }] },
    { request: req("tr-demo-3", "Contact 4 (exemple)", "Clinique du Plateau (exemple)", "Plateau", "07 00 00 00 04", 140), status: "valide", receivedAt: `${at(-140)}T10:00:00.000Z`, decidedAt: `${at(-139)}T08:00:00.000Z`, accesses: [{ key: "DEMO", from: at(-139), until: at(-125), days: 14, issuedAt: `${at(-139)}T08:00:00.000Z` }] },
  ];
}

/** Statistiques sanitaires d'exemple (inventées) pour la démonstration de la page Analyses. */
function demoSanitary(id: string, i: number, f: number): Pick<UsageRow, "campaigns" | "vaccinesByDisease" | "mdo" | "molecules" | "pairs"> {
  const r = (x: number) => Math.max(0, Math.round(x));
  const rural = id === "cl-5";
  const rainy = i >= 2 && i <= 4;
  return rural
    ? {
        campaigns: (i === 3 ? { "Campagne PPR (exemple)": { kind: "vaccination", acts: 42 } } : {}) as Record<string, { kind: string; acts: number }>,
        vaccinesByDisease: { "Maladie de Newcastle": r(600 * f), Gumboro: r(300 * f), PPR: r(i === 3 ? 400 : 30), Rage: r(4) },
        mdo: { "Maladie de Newcastle": { d: r(rainy ? 3 : 1), s: r(rainy ? 4 : 1) }, "Peste des petits ruminants (PPR)": { d: i === 3 ? 2 : 0, s: i === 3 ? 3 : 1 }, "Peste porcine africaine": { d: 0, s: i === 2 ? 1 : 0 } },
        molecules: { Oxytetracycline: r(40 * f), Amoxicilline: r(18 * f), Ivermectine: r(30 * f), Amprolium: r(rainy ? 25 : 8), Diminazene: r(12 * f) },
        pairs: { "Coccidiose|Amprolium": r(rainy ? 12 : 4), "Pasteurellose|Oxytetracycline": r(9 * f), "Trypanosomose|Diminazene": r(6 * f), "Gale|Ivermectine": r(5 * f) },
      }
    : {
        campaigns: (i === 4 ? { "Rage Zéro (exemple)": { kind: "vaccination", acts: r(90 * f) } } : {}) as Record<string, { kind: string; acts: number }>,
        vaccinesByDisease: { Rage: r((i === 4 ? 120 : 25) * f), "Vaccin polyvalent du chien": r(30 * f), "Typhus du chat": r(10 * f) },
        mdo: { Rage: { d: 0, s: i === 1 ? 1 : 0 } },
        molecules: { Amoxicilline: r(35 * f), Metronidazole: r(20 * f), Ivermectine: r(15 * f), Doxycycline: r((rainy ? 18 : 8) * f), Meloxicam: r(22 * f) },
        pairs: { "Parvovirose|Metronidazole": r(5 * f), "Ehrlichiose|Doxycycline": r((rainy ? 9 : 3) * f), "Gale|Ivermectine": r(6 * f), "Pyodermite|Amoxicilline": r(4 * f) },
      };
}

export function load(): ConsoleDB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const db = JSON.parse(raw) as ConsoleDB;
      // Données d'une version précédente : prix de l'utilisateur supplémentaire par défaut.
      for (const p of db.plans) if (p.maxUsers > 0 && p.extraUserPrice == null) p.extraUserPrice = EXTRA_USER_PRICE;
      // Console v2 : demandes d'essai d'exemple si la démonstration n'en a jamais eu.
      if (!db.trials) db.trials = demoTrials();
      // v124 : pages utilisées d'exemple, seulement sur les compteurs d'exemple.
      demoPages(db.usage);
      return db;
    }
  } catch {
    /* stockage indisponible : données d'exemple en mémoire */
  }
  return seed();
}
export function save(db: ConsoleDB) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    /* rien */
  }
}
export const reset = () => seed();

/* ───── Actions (copie modifiée + message ; erreur lancée si refus) ───── */
export class Refus extends Error {}
const fail = (m: string): never => {
  throw new Refus(m);
};
const log = (db: ConsoleDB, by: Member, action: string, target: string): AuditRow => {
  const row = { id: uid("aud"), at: new Date().toISOString(), byId: by.id, action, target };
  db.audit.unshift(row);
  return row;
};
const need = (m: Member, a: Action) => {
  if (!can(m, a)) fail(`Votre rôle (${ROLE_LABEL[m.role]}) ne permet pas : ${ACTION_LABEL[a].toLowerCase()}.`);
};
const copy = (db: ConsoleDB): ConsoleDB => structuredClone(db);

export function saveClinic(db0: ConsoleDB, me: Member, c: Clinic): [ConsoleDB, string] {
  need(me, "cliniques");
  if (!c.name.trim()) fail("Nom de la clinique requis.");
  if (c.discount) {
    const d = c.discount;
    if (!(d.value > 0)) c = { ...c, discount: undefined };
    else if (d.mode === "pct" && d.value > 100) fail("Une remise ne dépasse pas 100 %.");
    else if (d.mode === "montant" && d.value > clinicGross(db0, c)) fail("La remise dépasse le prix de l'abonnement.");
  }
  const db = copy(db0);
  const i = db.clinics.findIndex((x) => x.id === c.id);
  if (i >= 0) db.clinics[i] = c;
  else db.clinics.push({ ...c, id: c.id || uid("cl"), code: `CLI-${String(db.clinics.length + 1).padStart(3, "0")}`, createdAt: today() });
  log(db, me, i >= 0 ? "Clinique modifiée" : "Clinique créée", c.name);
  const was = i >= 0 ? db0.clinics[i]!.discount : undefined;
  if (JSON.stringify(was) !== JSON.stringify(c.discount)) log(db, me, c.discount ? "Remise sur l'abonnement" : "Remise retirée", `${c.name}${c.discount ? ` · ${discountText(c.discount)}${c.discount.reason ? ` · ${c.discount.reason}` : ""}` : ""}`);
  return [db, i >= 0 ? "Clinique enregistrée." : "Clinique créée."];
}

export function recordPayment(db0: ConsoleDB, me: Member, p: Omit<Payment, "id" | "byId">, stopSubscription = false): [ConsoleDB, string] {
  need(me, "paiements");
  const disc = Math.round(p.discount ?? 0);
  if (!(disc >= 0) || !(p.amount >= 0)) fail("Montant ou remise invalide.");
  if (!(p.amount > 0) && !disc) fail("Montant requis.");
  p = { ...p, discount: disc || undefined, discountReason: (disc && p.discountReason?.trim()) || undefined };
  if (p.kind === "vie" && !p.features?.length) fail("Cochez les fonctions achetées à vie.");
  const db = copy(db0);
  const c = db.clinics.find((x) => x.id === p.clinicId) ?? fail("Clinique introuvable.");
  if (p.reference.trim() && db.payments.some((x) => x.clinicId === c.id && x.reference === p.reference.trim())) fail("Cette référence est déjà enregistrée pour cette clinique.");
  db.payments.unshift({ ...p, reference: p.reference.trim() || `manuel-${Date.now().toString(36)}`, id: uid("pay"), byId: me.id });
  let msg = "Paiement enregistré.";
  if (p.kind === "abonnement" && p.periods > 0) {
    c.paidUntil = extendCoverage(c.paidUntil, p.date, c.period, p.periods);
    if (c.status === "prospect" || c.status === "suspendu") c.status = "actif";
    msg = `Paiement enregistré : abonnement couvert jusqu'au ${c.paidUntil.split("-").reverse().join("/")}. Délivrez la nouvelle clé de licence.`;
  }
  if (p.kind === "vie") {
    c.lifetime = ALL_FEATURES.filter((f) => c.lifetime?.includes(f) || p.features!.includes(f));
    if (stopSubscription) { c.subscription = 0; c.extraUsers = undefined; }
    if (c.status === "prospect" || c.status === "suspendu") c.status = "actif";
    msg = "Achat à vie enregistré. Délivrez la nouvelle clé de licence.";
  }
  if (p.kind === "maintenance") {
    if (!c.maintenance) fail("Réglez d'abord le contrat de maintenance de cette clinique.");
    const m = c.maintenance!;
    m.paidUntil = extendCoverage(m.paidUntil, p.date, m.period, Math.max(1, p.periods));
    msg = `Maintenance payée jusqu'au ${m.paidUntil.split("-").reverse().join("/")}. Délivrez la nouvelle clé pour que la clinique le voie.`;
  }
  if (p.kind === "intervention") {
    const j = db.jobs?.find((x) => x.id === p.jobId && x.clinicId === c.id) ?? fail("Intervention introuvable.");
    if (j.paid) fail("Cette intervention est déjà réglée.");
    j.paid = true;
    msg = "Intervention réglée.";
  }
  log(db, me, "Paiement enregistré", `${c.name} · ${p.amount} F · ${p.kind}${disc ? ` · remise ${disc} F${p.discountReason ? ` (${p.discountReason})` : ""}` : ""}`);
  return [db, msg];
}

export async function issueKey(db0: ConsoleDB, me: Member, input: { clinicId: string; features: FeatureKey[]; maxUsers: number; maxSites: number; expiresAt: string; plan: string }): Promise<[ConsoleDB, string, string]> {
  need(me, "licences");
  const db = copy(db0);
  const c = db.clinics.find((x) => x.id === input.clinicId) ?? fail("Clinique introuvable.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.expiresAt)) fail("Date d'échéance requise.");
  if (lifeOnly(c)) input = { ...input, expiresAt: NO_EXPIRY };
  const life = { lifetime: c.lifetime?.length ? c.lifetime : undefined, maintenanceUntil: c.maintenance?.paidUntil };
  const payload: LicencePayload = { ...life, v: 1, id: `LIC-${c.code}-${Date.now().toString(36).toUpperCase()}`, clinicId: c.id, clinicName: c.name, plan: input.plan, features: input.features, maxUsers: input.maxUsers, maxSites: input.maxSites, issuedAt: new Date().toISOString(), expiresAt: input.expiresAt, graceDays: db.graceDays };
  const key = await signWithEditorKey(payload);
  db.keys.unshift({ id: payload.id, clinicId: c.id, payload, key, issuedAt: payload.issuedAt, byId: me.id });
  log(db, me, "Clé de licence délivrée", `${c.name} · ${payload.plan} · ${payload.expiresAt === NO_EXPIRY ? "à vie" : `jusqu'au ${payload.expiresAt}`}`);
  return [db, "Clé délivrée : copiez-la et envoyez-la à la clinique.", key];
}

/** En production : signature par le serveur (clé privée dans son environnement). En démonstration : clé de démonstration. */
async function signWithEditorKey(payload: LicencePayload): Promise<string> {
  const api = (globalThis as { CLIVA_CONSOLE_API?: string }).CLIVA_CONSOLE_API;
  if (api) {
    const r = await fetch(`${api}/api/plateforme/licences`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
    if (!r.ok) fail("Le serveur a refusé de signer la clé.");
    return ((await r.json()) as { key: string }).key;
  }
  return signLicence(payload, DEMO_PRIVATE_KEY);
}

export function revokeKey(db0: ConsoleDB, me: Member, id: string, reason: string): [ConsoleDB, string] {
  need(me, "revoquer");
  if (!reason.trim()) fail("Motif requis.");
  const db = copy(db0);
  const k = db.keys.find((x) => x.id === id) ?? fail("Clé introuvable.");
  k.revokedAt = new Date().toISOString();
  k.revokeReason = reason.trim();
  log(db, me, "Clé révoquée", `${k.id} · ${reason.trim()}`);
  return [db, "Clé révoquée : la clinique sera prévenue à la prochaine synchronisation (avec le serveur)."];
}

export function savePlan(db0: ConsoleDB, me: Member, p: Plan): [ConsoleDB, string] {
  need(me, "formules");
  if (!p.name.trim()) fail("Nom de la formule requis.");
  const db = copy(db0);
  const i = db.plans.findIndex((x) => x.id === p.id);
  if (i >= 0) db.plans[i] = p;
  else db.plans.push({ ...p, id: p.id || uid("plan") });
  log(db, me, "Formule enregistrée", p.name);
  return [db, "Formule enregistrée. Les clés déjà délivrées ne changent pas : délivrez-en une nouvelle aux cliniques concernées."];
}

export function saveMember(db0: ConsoleDB, me: Member, m: Member): [ConsoleDB, string] {
  need(me, "equipe");
  if (!m.name.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m.email)) fail("Nom et e-mail valides requis.");
  const db = copy(db0);
  const i = db.members.findIndex((x) => x.id === m.id);
  const owners = (list: Member[]) => list.filter((x) => x.active && x.role === "proprietaire").length;
  const next = i >= 0 ? db.members.map((x, j) => (j === i ? m : x)) : [...db.members, { ...m, id: uid("m"), createdAt: today() }];
  if (owners(next) === 0) fail("Il faut garder au moins un propriétaire actif.");
  db.members = next;
  log(db, me, i >= 0 ? "Membre modifié" : "Membre ajouté", `${m.name} · ${ROLE_LABEL[m.role]}`);
  return [db, i >= 0 ? "Accès modifié." : "Accès créé. En production, la personne reçoit une invitation et active la double authentification."];
}

/** Rapport d'usage collé depuis Cliva (démonstration ; avec le serveur, il arrive tout seul). */
export function importUsage(db0: ConsoleDB, me: Member, code: string, clinicId?: string): [ConsoleDB, string] {
  need(me, "stats");
  const raw = code.trim();
  if (!raw.startsWith("CLIVA-USAGE.")) fail("Ce n'est pas un rapport d'usage Cliva.");
  let data: UsageCounters & { clinicId: string; clinicName?: string };
  try {
    data = JSON.parse(decodeURIComponent(escape(atob(raw.slice("CLIVA-USAGE.".length)))));
  } catch {
    return fail("Rapport illisible.");
  }
  const db = copy(db0);
  const c = db.clinics.find((x) => x.id === (clinicId || data.clinicId)) ?? fail(`Clinique « ${data.clinicName ?? data.clinicId} » inconnue : choisissez-la dans la liste.`);
  db.usage = db.usage.filter((u) => !(u.clinicId === c.id && u.month === data.month));
  db.usage.push({ ...data, clinicId: c.id, receivedAt: new Date().toISOString() });
  log(db, me, "Rapport d'usage reçu", `${c.name} · ${data.month}`);
  return [db, `Rapport de ${data.month} enregistré pour ${c.name}.`];
}

/* ───── Publicités : créées ici seulement, diffusées dans les applications des cliniques ───── */

export function saveAd(db0: ConsoleDB, me: Member, a: Ad): [ConsoleDB, string] {
  need(me, "publicites");
  if (!a.title.trim() && !a.image) fail("Ajoutez au moins un titre ou une image.");
  if (!a.sponsor.trim()) fail("Indiquez l'annonceur (laboratoire, partenaire).");
  if (!a.placements.length) fail("Choisissez où afficher la publicité.");
  if (a.link && !/^https:\/\//.test(a.link)) fail("Le lien doit commencer par https://");
  if (a.from && a.to && a.to < a.from) fail("La date de fin précède la date de début.");
  if (a.image && a.image.length > 1_500_000) fail("Image trop lourde (1 Mo environ au plus).");
  const db = copy(db0);
  db.ads = db.ads ?? [];
  const i = db.ads.findIndex((x) => x.id === a.id);
  const row = { ...a, title: a.title.trim(), sponsor: a.sponsor.trim(), text: a.text.trim() };
  if (i >= 0) db.ads[i] = row;
  else db.ads.unshift({ ...row, id: a.id || uid("pub"), createdAt: today() });
  log(db, me, i >= 0 ? "Publicité modifiée" : "Publicité créée", a.title || a.sponsor);
  return [db, "Publicité enregistrée. Elle part dans les cliniques ciblées au prochain passage de leur application (une fois par jour, ou tout de suite avec le code de diffusion)."];
}

export function removeAd(db0: ConsoleDB, me: Member, id: string): [ConsoleDB, string] {
  need(me, "publicites");
  const db = copy(db0);
  const a = (db.ads ?? []).find((x) => x.id === id) ?? fail("Publicité introuvable.");
  a.active = false;
  log(db, me, "Publicité retirée", a.title || a.sponsor);
  return [db, "Publicité retirée : elle disparaît des cliniques au prochain passage."];
}

/** Publicités visibles par une clinique aujourd'hui (ciblage par clinique ou par ville). */
export function adsFor(db: ConsoleDB, c: Clinic, day = today()) {
  return (db.ads ?? []).filter((a) => a.active && (!a.from || a.from <= day) && (!a.to || a.to >= day) && (!a.clinicIds.length || a.clinicIds.includes(c.id)) && (!a.cities.length || a.cities.some((x) => x.toLowerCase() === c.city.toLowerCase())));
}

/** Code de diffusion (sans serveur) : la clinique le colle dans Cliva pour recevoir ses publicités. */
export function adsCode(db: ConsoleDB, c: Clinic): string {
  const ads = adsFor(db, c).map((a) => ({ id: a.id, title: a.title, sponsor: a.sponsor, text: a.text, image: a.image, link: a.link, placements: a.placements, from: a.from, to: a.to }));
  return `CLIVA-PUB.${btoa(unescape(encodeURIComponent(JSON.stringify({ clinicId: c.id, at: new Date().toISOString(), ads }))))}`;
}

/** Vues et clics d'une publicité, d'après les derniers compteurs reçus de chaque clinique. */
export function adStats(db: ConsoleDB, id: string) {
  let views = 0, clicks = 0;
  const last = new Map<string, UsageRow>();
  for (const u of db.usage) { const p = last.get(u.clinicId); if (!p || p.month < u.month) last.set(u.clinicId, u); }
  for (const u of last.values()) { const s = u.ads?.[id]; if (s) { views += s.v; clicks += s.c; } }
  return { views, clicks };
}

/* ───── Demandes d'essai de la démonstration ───── */

/** Colle le code reçu par WhatsApp ou e-mail (ou plusieurs) : chaque demande est ajoutée une fois. */
export function importTrialRequests(db0: ConsoleDB, me: Member, text: string): [ConsoleDB, string] {
  need(me, "essais");
  const codes = text.match(/CLIVA-ESSAI\.[A-Za-z0-9_-]+/g) ?? [];
  if (!codes.length) fail("Aucun code de demande trouvé (il commence par CLIVA-ESSAI.).");
  const db = copy(db0);
  db.trials ??= [];
  let added = 0;
  for (const c of codes) {
    const r = readTrialRequestCode(c, new Date().toISOString());
    if (typeof r === "string") fail(r);
    const req = r as TrialRequest;
    if (db.trials.some((t) => t.request.id === req.id)) continue;
    db.trials.unshift({ request: req, status: "en_attente", receivedAt: new Date().toISOString(), accesses: [] });
    added++;
  }
  if (!added) fail("Ces demandes sont déjà dans la liste.");
  log(db, me, "Demande d'essai reçue", `${added} demande(s)`);
  return [db, `${added} demande${added > 1 ? "s" : ""} ajoutée${added > 1 ? "s" : ""} : validez en choisissant la durée.`];
}

/** Valide (ou prolonge) un essai : un code d'accès signé, valable `days` jours à partir d'aujourd'hui. */
export async function approveTrial(db0: ConsoleDB, me: Member, id: string, days: number, note?: string): Promise<[ConsoleDB, string, string]> {
  need(me, "essais");
  const db = copy(db0);
  const t = (db.trials ?? []).find((x) => x.request.id === id) ?? fail("Demande introuvable.");
  if (!(days >= 1 && days <= 365)) fail("Durée : de 1 à 365 jours.");
  const api = (globalThis as { CLIVA_CONSOLE_API?: string }).CLIVA_CONSOLE_API;
  let key: string;
  let until: string;
  if (api) {
    const r = await fetch(`${api}/api/plateforme/essais/${encodeURIComponent(id)}/valider`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ days, request: t.request }) });
    if (!r.ok) fail("Le serveur a refusé de signer l'accès.");
    ({ key, until } = (await r.json()) as { key: string; until: string });
  } else {
    const out = await issueTrialAccess(t.request, days, today(), DEMO_PRIVATE_KEY);
    key = out.key;
    until = out.access.until;
  }
  const again = t.status === "valide";
  t.status = "valide";
  t.decidedAt = new Date().toISOString();
  t.byId = me.id;
  t.note = note?.trim() || t.note;
  t.accesses.unshift({ key, from: today(), until, days, issuedAt: new Date().toISOString() });
  log(db, me, again ? "Essai prolongé" : "Essai validé", `${t.request.org} · ${days} j · jusqu'au ${until}`);
  return [db, `${again ? "Essai prolongé" : "Essai validé"} jusqu'au ${until.split("-").reverse().join("/")} : envoyez le code à ${t.request.name}.`, key];
}

export function refuseTrial(db0: ConsoleDB, me: Member, id: string, note: string): [ConsoleDB, string] {
  need(me, "essais");
  const db = copy(db0);
  const t = (db.trials ?? []).find((x) => x.request.id === id) ?? fail("Demande introuvable.");
  t.status = "refuse";
  t.decidedAt = new Date().toISOString();
  t.byId = me.id;
  t.note = note.trim() || undefined;
  log(db, me, "Demande d'essai refusée", t.request.org);
  return [db, "Demande refusée."];
}

/* ───── Ouverture des pages et des fonctions, pages ajoutées, avis des pilotes ───── */

export const ruleOf = (db: ConsoleDB, id: string): OpenRule => db.rules?.[id] ?? defaultRule(id);
/** Cliniques qui utilisent Cliva : elles reçoivent un réglage. */
export const liveClinics = (db: ConsoleDB) => db.clinics.filter((c) => c.status === "actif" || c.status === "interne" || c.status === "suspendu");
export const policyFor = (db: ConsoleDB, c: Clinic, now = new Date().toISOString()) => buildPolicy(db.rules ?? {}, db.extraPages ?? [], c, now, undefined, db.notices ?? []);
/** Cliniques dont le réglage envoyé n'est plus le bon. Sans aucune règle, une clinique jamais réglée est déjà à jour. */
export function staleClinics(db: ConsoleDB): Clinic[] {
  return liveClinics(db).filter((c) => {
    const p = policyFor(db, c), sent = db.openings?.find((o) => o.clinicId === c.id);
    return sent ? sent.digest !== policyDigest(p) : p.closed.length + p.pilots.length + p.pages.length + (p.notices?.length ?? 0) > 0;
  });
}

export function saveRules(db0: ConsoleDB, me: Member, ids: string[], rule: OpenRule, label: string): [ConsoleDB, string] {
  need(me, "ouverture");
  if (rule.state === "formules" && !rule.plans?.length && !rule.clinics?.length) fail("Cochez au moins une formule.");
  if (rule.state === "pilote" && !rule.clinics?.length) fail("Choisissez au moins une clinique pilote.");
  const db = copy(db0);
  db.rules = { ...(db.rules ?? {}) };
  const clean: OpenRule = { state: rule.state };
  if (rule.state === "formules") clean.plans = rule.plans ?? [];
  if ((rule.state === "formules" || rule.state === "pilote") && rule.clinics?.length) clean.clinics = rule.clinics;
  if (rule.state !== "ferme" && rule.state !== "pilote" && rule.except?.length) clean.except = rule.except.filter((x) => !clean.clinics?.includes(x));
  if (rule.state === "pilote" && rule.note?.trim()) clean.note = rule.note.trim();
  if (rule.state !== "ouvert" || clean.except?.length) clean.strict = rule.strict || undefined;
  for (const id of ids) {
    if (JSON.stringify(clean) === JSON.stringify(defaultRule(id))) delete db.rules[id];
    else db.rules[id] = structuredClone(clean);
  }
  log(db, me, `Ouverture : ${STATE_LABEL[rule.state].toLowerCase()}`, label);
  const n = staleClinics(db).length;
  return [db, n ? `Enregistré. ${n} clinique(s) attendent ce réglage : envoyez-le.` : "Enregistré."];
}
export const STATE_LABEL: Record<OpenRule["state"], string> = { ouvert: "Ouvert à tous", formules: "Selon la formule", pilote: "À l'essai", ferme: "Fermé" };

export function saveExtraPage(db0: ConsoleDB, me: Member, p: ExtraPage): [ConsoleDB, string] {
  need(me, "ouverture");
  if (!p.label.trim()) fail("Donnez un nom à la page.");
  if (!p.text.trim()) fail("Écrivez le texte de la page.");
  if (p.group.startsWith("+") && !p.group.slice(1).trim()) fail("Donnez un nom à la nouvelle rubrique.");
  if (p.link && !/^https:\/\//.test(p.link)) fail("Le lien doit commencer par https://");
  const db = copy(db0);
  const row = { ...p, id: p.id || uid("page"), label: p.label.trim(), text: p.text.trim(), link: p.link?.trim() || undefined };
  const i = (db.extraPages ??= []).findIndex((x) => x.id === row.id);
  if (i >= 0) db.extraPages[i] = row; else db.extraPages.push(row);
  log(db, me, i >= 0 ? "Page ajoutée modifiée" : "Page ajoutée", row.label);
  return [db, "Page enregistrée. Envoyez le réglage aux cliniques."];
}
export function removeExtraPage(db0: ConsoleDB, me: Member, id: string): [ConsoleDB, string] {
  need(me, "ouverture");
  const db = copy(db0);
  const p = db.extraPages?.find((x) => x.id === id) ?? fail("Page introuvable.");
  db.extraPages = db.extraPages!.filter((x) => x.id !== id);
  log(db, me, "Page ajoutée retirée", p.label);
  return [db, "Page retirée. Envoyez le réglage aux cliniques."];
}

const consoleApi = () => (globalThis as { CLIVA_CONSOLE_API?: string }).CLIVA_CONSOLE_API;
/** Signe le réglage de chaque clinique. Avec le serveur, il part tout seul ; sinon la console donne un code à copier. */
export async function publishOpenings(db0: ConsoleDB, me: Member, clinicIds: string[]): Promise<[ConsoleDB, string]> {
  need(me, "ouverture");
  const db = copy(db0);
  const api = consoleApi();
  for (const id of clinicIds) {
    const c = db.clinics.find((x) => x.id === id) ?? fail("Clinique introuvable.");
    const p = policyFor(db, c);
    let key: string, issuedAt = p.issuedAt;
    if (api) {
      const r = await fetch(`${api}/api/plateforme/ouvertures`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(p) });
      if (!r.ok) fail(`Le serveur a refusé le réglage de ${c.name}.`);
      ({ key, issuedAt } = (await r.json()) as { key: string; issuedAt: string });
    } else key = await signPayload(p, DEMO_PRIVATE_KEY);
    db.openings = [...(db.openings ?? []).filter((o) => o.clinicId !== id), { clinicId: id, key, digest: policyDigest(p), issuedAt }];
    log(db, me, "Réglage d'ouverture préparé", c.name);
  }
  return [db, api ? `Réglage envoyé à ${clinicIds.length} clinique(s).` : `${clinicIds.length} code(s) prêt(s) : copiez-les pour les cliniques.`];
}

export function importFeedback(db0: ConsoleDB, me: Member, text: string): [ConsoleDB, string] {
  need(me, "ouverture");
  const found = readFeedbackCodes(text);
  if (!found.length) fail("Aucun avis trouvé (le code commence par CLIVA-AVIS.).");
  const db = copy(db0);
  const known = new Set((db.feedback ??= []).map((f) => f.id));
  const fresh = found.filter((f) => !known.has(f.id));
  if (!fresh.length) fail("Ces avis sont déjà dans la liste.");
  db.feedback.unshift(...fresh.map((f) => ({ ...f, status: "nouveau" as const, receivedAt: new Date().toISOString() })));
  log(db, me, "Avis de pilote reçu", `${fresh.length} avis`);
  return [db, `${fresh.length} avis ajouté(s).`];
}
export async function setFeedbackStatus(db0: ConsoleDB, me: Member, id: string, status: "nouveau" | "en_cours" | "traite"): Promise<[ConsoleDB, string]> {
  need(me, "ouverture");
  const db = copy(db0);
  const f = db.feedback?.find((x) => x.id === id) ?? fail("Avis introuvable.");
  const api = consoleApi();
  if (api && !(await fetch(`${api}/api/plateforme/retours/${encodeURIComponent(id)}/etat`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ status }) })).ok) fail("Le serveur a refusé.");
  f.status = status;
  return [db, "Avis mis à jour."];
}
/** Avec le serveur : récupère les avis reçus. */
export async function pullFeedback(db0: ConsoleDB): Promise<ConsoleDB | null> {
  const api = consoleApi();
  if (!api) return null;
  const r = await fetch(`${api}/api/plateforme/retours`, { credentials: "include" });
  if (!r.ok) return null;
  const rows = (await r.json()) as { id: string; target: string; feedback: import("../../src/lib/opening").PilotFeedback; status: "nouveau" | "en_cours" | "traite"; received_at: string }[];
  return { ...db0, feedback: rows.map((x) => ({ ...x.feedback, id: x.id, clinicId: x.target, status: x.status, receivedAt: x.received_at })) };
}

/* ───── Maintenance : contrats, interventions, annonces ───── */

export const JOB_LABEL: Record<JobKind, string> = { aide: "Aide", correction: "Correction", mise_a_jour: "Mise à jour", formation: "Formation", visite: "Visite sur place" };
export type MaintState = "sans" | "a_jour" | "a_renouveler" | "terminee";
export const MAINT_LABEL: Record<MaintState, string> = { sans: "Sans contrat", a_jour: "À jour", a_renouveler: "À renouveler", terminee: "Terminée" };
export function maintenanceOf(c: Clinic, t = today()): { state: MaintState; days: number | null } {
  const until = c.maintenance?.paidUntil;
  if (!c.maintenance) return { state: "sans", days: null };
  if (!until) return { state: "terminee", days: null };
  const days = Math.round((Date.parse(until) - Date.parse(t)) / 86_400_000);
  return { state: days < 0 ? "terminee" : days <= 30 ? "a_renouveler" : "a_jour", days };
}
export const jobLate = (j: Job, t = today()) => j.status !== "fait" && j.dueOn < t;

export function saveMaintenance(db0: ConsoleDB, me: Member, clinicId: string, m: { amount: number; period: "mensuel" | "annuel" } | null): [ConsoleDB, string] {
  need(me, "maintenance");
  if (m && !(m.amount >= 0)) fail("Montant invalide.");
  const db = copy(db0);
  const c = db.clinics.find((x) => x.id === clinicId) ?? fail("Clinique introuvable.");
  c.maintenance = m ? { ...m, paidUntil: c.maintenance?.paidUntil } : undefined;
  log(db, me, m ? "Contrat de maintenance réglé" : "Contrat de maintenance retiré", c.name);
  return [db, "Contrat enregistré."];
}
export function saveJob(db0: ConsoleDB, me: Member, j: Omit<Job, "byId" | "createdAt">): [ConsoleDB, string] {
  need(me, "maintenance");
  const db = copy(db0);
  const c = db.clinics.find((x) => x.id === j.clinicId) ?? fail("Choisissez la clinique.");
  if (!j.title.trim()) fail("Dites en quelques mots ce qu'il faut faire.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(j.dueOn)) fail("Date requise.");
  if (!j.covered && j.amount !== undefined && !(j.amount >= 0)) fail("Montant invalide.");
  const list = (db.jobs ??= []), i = list.findIndex((x) => x.id === j.id), old = list[i];
  const row: Job = { ...j, title: j.title.trim(), report: j.report?.trim() || undefined, amount: j.covered ? undefined : j.amount, doneOn: j.status === "fait" ? old?.doneOn ?? today() : undefined, id: j.id || uid("int"), byId: old?.byId ?? me.id, createdAt: old?.createdAt ?? new Date().toISOString() };
  if (old) list[i] = row; else list.unshift(row);
  log(db, me, old ? "Intervention modifiée" : "Intervention ajoutée", `${c.name} · ${row.title}`);
  return [db, "Intervention enregistrée."];
}
export function saveNotice(db0: ConsoleDB, me: Member, n: NonNullable<ConsoleDB["notices"]>[number]): [ConsoleDB, string] {
  need(me, "ouverture");
  const at = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
  if (!at.test(n.from) || !at.test(n.to)) fail("Indiquez le début et la fin.");
  if (n.to <= n.from) fail("La fin doit être après le début.");
  if (!n.text.trim()) fail("Écrivez le message.");
  const db = copy(db0);
  const row = { ...n, id: n.id || uid("ann"), text: n.text.trim() };
  db.notices = [row, ...(db.notices ?? []).filter((x) => x.id !== row.id)];
  log(db, me, "Annonce de maintenance", row.text);
  return [db, "Annonce enregistrée. Envoyez-la aux cliniques."];
}
export function removeNotice(db0: ConsoleDB, me: Member, id: string): [ConsoleDB, string] {
  need(me, "ouverture");
  const db = copy(db0);
  db.notices = (db.notices ?? []).filter((x) => x.id !== id);
  return [db, "Annonce retirée. Envoyez le réglage aux cliniques."];
}
