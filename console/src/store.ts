import { ALL_FEATURES, signLicence, type FeatureKey, type LicencePayload, type UsageCounters } from "../../src/lib/licence";
import { DEMO_PRIVATE_KEY } from "./demoKey";
import { issueTrialAccess, readTrialRequestCode, type TrialRequest } from "../../src/lib/demoAccess";
import type { Ad, AuditRow, Clinic, ConsoleDB, Member, MemberRole, Payment, Plan, Trial, UsageRow } from "./types";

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
export type Action = "voir" | "paiements" | "licences" | "revoquer" | "cliniques" | "formules" | "equipe" | "stats" | "publicites" | "essais";
export const ROLE_LABEL: Record<MemberRole, string> = { proprietaire: "Propriétaire", developpeur: "Développeur", assistant_paiements: "Assistant paiements et licences", lecture: "Lecture seule" };
const RIGHTS: Record<MemberRole, Action[]> = {
  proprietaire: ["voir", "paiements", "licences", "revoquer", "cliniques", "formules", "equipe", "stats", "publicites", "essais"],
  developpeur: ["voir", "licences", "stats", "cliniques", "publicites", "essais"],
  assistant_paiements: ["voir", "paiements", "licences", "stats", "essais"],
  lecture: ["voir", "stats"],
};
export const ACTION_LABEL: Record<Action, string> = { voir: "Voir les cliniques et les chiffres", paiements: "Enregistrer des paiements", licences: "Délivrer des clés de licence", revoquer: "Révoquer une clé", cliniques: "Créer et modifier les cliniques", formules: "Modifier les formules", equipe: "Gérer l'équipe", stats: "Voir les statistiques d'usage", publicites: "Créer et diffuser les publicités", essais: "Valider les demandes d'essai de la démo" };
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
export type Cover = "a_jour" | "a_renouveler" | "en_retard" | "sans";
export function cover(c: Pick<Clinic, "paidUntil">, t: string, grace: number): { state: Cover; days: number | null } {
  if (!c.paidUntil) return { state: "sans", days: null };
  const days = Math.round((Date.parse(`${c.paidUntil}T00:00:00Z`) - Date.parse(`${t}T00:00:00Z`)) / 86_400_000);
  if (days > 30) return { state: "a_jour", days };
  if (days >= -grace) return { state: "a_renouveler", days };
  return { state: "en_retard", days };
}
export const COVER_LABEL: Record<Cover, string> = { a_jour: "À jour", a_renouveler: "À renouveler", en_retard: "En retard", sans: "Sans abonnement" };

export function featuresOf(db: ConsoleDB, c: Clinic): FeatureKey[] {
  const plan = db.plans.find((p) => p.id === c.planId);
  const set = new Set<FeatureKey>(plan?.features ?? []);
  c.featuresOn.forEach((f) => set.add(f));
  c.featuresOff.forEach((f) => set.delete(f));
  return ALL_FEATURES.filter((f) => set.has(f));
}
export const licencePaid = (db: ConsoleDB, clinicId: string) => db.payments.filter((p) => p.clinicId === clinicId && p.kind === "licence").reduce((s, p) => s + p.amount, 0);
/** Revenu mensuel récurrent (abonnements des cliniques actives, ramenés au mois). */
/** Prix par défaut d'un utilisateur supplémentaire, par mois (F). */
export const EXTRA_USER_PRICE = 10000;
/** Utilisateurs autorisés : ceux de la formule (ou convenus) plus les utilisateurs supplémentaires ; 0 = illimité. */
export function clinicUsers(db: ConsoleDB, c: Clinic): number {
  const p = db.plans.find((x) => x.id === c.planId);
  const base = c.maxUsers ?? p?.maxUsers ?? 0;
  return base === 0 ? 0 : base + (c.extraUsers ?? 0);
}
/** Montant dû par période : abonnement + utilisateurs supplémentaires (prix mensuel, ×12 à l'année). */
export function clinicDue(db: ConsoleDB, c: Clinic): number {
  const p = db.plans.find((x) => x.id === c.planId);
  const unlimited = (c.maxUsers ?? p?.maxUsers ?? 0) === 0;
  const extra = unlimited ? 0 : (c.extraUsers ?? 0) * (p?.extraUserPrice ?? EXTRA_USER_PRICE);
  return c.subscription + extra * (c.period === "annuel" ? 12 : 1);
}
export const mrr = (db: ConsoleDB) => db.clinics.filter((c) => c.status === "actif").reduce((s, c) => s + (c.period === "annuel" ? clinicDue(db, c) / 12 : clinicDue(db, c)), 0);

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
  return { version: 1, editorName: "Éditeur Cliva", graceDays: 15, members: [owner, { id: "m-dev", name: "Développeur (exemple)", email: "dev@exemple.ci", role: "developpeur", active: true, createdAt: t }, { id: "m-pay", name: "Assistant paiements (exemple)", email: "paiements@exemple.ci", role: "assistant_paiements", active: true, createdAt: t }], plans, clinics, payments, keys: [], usage, audit: [], trials: demoTrials(), ads: [
    { id: "pub-demo-1", title: "Vaccin antirabique : offre cliniques", sponsor: "Laboratoire partenaire (exemple)", text: "Conditionnement 10 doses, remise sur les commandes groupées (offre fictive).", link: "https://example.com", placements: ["dashboard", "pharmacie"], active: true, clinicIds: [], cities: [], price: 150000, createdAt: `${addMonths(m0, -6)}-01` },
    { id: "pub-demo-2", title: "Aliment ponte démarrage", sponsor: "Distributeur d'aliments (exemple)", text: "Nouveau prémix disponible chez votre fournisseur (offre fictive).", placements: ["dashboard"], active: true, clinicIds: ["cl-5"], cities: [], createdAt: `${addMonths(m0, -3)}-01` },
  ] };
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
  const db = copy(db0);
  const i = db.clinics.findIndex((x) => x.id === c.id);
  if (i >= 0) db.clinics[i] = c;
  else db.clinics.push({ ...c, id: c.id || uid("cl"), code: `CLI-${String(db.clinics.length + 1).padStart(3, "0")}`, createdAt: today() });
  log(db, me, i >= 0 ? "Clinique modifiée" : "Clinique créée", c.name);
  return [db, i >= 0 ? "Clinique enregistrée." : "Clinique créée."];
}

export function recordPayment(db0: ConsoleDB, me: Member, p: Omit<Payment, "id" | "byId">): [ConsoleDB, string] {
  need(me, "paiements");
  if (!(p.amount > 0)) fail("Montant requis.");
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
  log(db, me, "Paiement enregistré", `${c.name} · ${p.amount} F · ${p.kind}`);
  return [db, msg];
}

export async function issueKey(db0: ConsoleDB, me: Member, input: { clinicId: string; features: FeatureKey[]; maxUsers: number; maxSites: number; expiresAt: string; plan: string }): Promise<[ConsoleDB, string, string]> {
  need(me, "licences");
  const db = copy(db0);
  const c = db.clinics.find((x) => x.id === input.clinicId) ?? fail("Clinique introuvable.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.expiresAt)) fail("Date d'échéance requise.");
  const payload: LicencePayload = { v: 1, id: `LIC-${c.code}-${Date.now().toString(36).toUpperCase()}`, clinicId: c.id, clinicName: c.name, plan: input.plan, features: input.features, maxUsers: input.maxUsers, maxSites: input.maxSites, issuedAt: new Date().toISOString(), expiresAt: input.expiresAt, graceDays: db.graceDays };
  const key = await signWithEditorKey(payload);
  db.keys.unshift({ id: payload.id, clinicId: c.id, payload, key, issuedAt: payload.issuedAt, byId: me.id });
  log(db, me, "Clé de licence délivrée", `${c.name} · ${payload.plan} · jusqu'au ${payload.expiresAt}`);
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
