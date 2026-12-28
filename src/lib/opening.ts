/**
 * v121 : ce que l'éditeur ouvre, ferme ou met à l'essai dans chaque clinique, et les pages d'information qu'il ajoute.
 *
 * La console tient les règles (OpenRule). Pour chaque clinique elle en tire un réglage (OpeningPolicy) signé avec la clé
 * de l'éditeur : il arrive par le serveur, ou par un code collé dans « Licence et abonnement ».
 * Fermer retire l'accès dans l'application ; rien n'est effacé. Ce n'est pas une barrière de sécurité des données.
 */
import { pathNotInPlan, type FeatureDef } from "./licence";
import { NAV_DATA, navEntryForPath } from "./navData";

export type OpenState = "ouvert" | "formules" | "pilote" | "ferme";
export interface OpenRule {
  state: OpenState;
  /** Formules qui l'ont (état « formules »). */
  plans?: string[];
  /** Cliniques qui l'ont en plus de la règle : pilotes, ou exceptions ouvertes. */
  clinics?: string[];
  /** Cliniques où c'est fermé malgré la règle. */
  except?: string[];
  /** Ce qu'on demande aux pilotes de vérifier. */
  note?: string;
  /** Fermeture totale : même les données déjà saisies ne se consultent plus dans l'écran. */
  strict?: boolean;
}
/** Page d'information ajoutée par l'éditeur, sans programmation : un titre, un texte, un lien. */
export interface ExtraPage {
  id: string;
  label: string;
  /** Rubrique existante (clé du menu) ou « + » suivi du nom d'une nouvelle rubrique. */
  group: string;
  text: string;
  link?: string;
  linkLabel?: string;
  plans?: string[];
  clinics?: string[];
  active: boolean;
}
/** v123 : annonce de l'éditeur (maintenance prévue…), affichée de `from` moins 48 h jusqu'à `to`. Heures locales AAAA-MM-JJTHH:MM. */
export interface EditorNotice { id: string; text: string; from: string; to: string }
export type PolicyPage = Pick<ExtraPage, "id" | "label" | "group" | "text" | "link" | "linkLabel">;
export interface OpeningPolicy {
  v: 1;
  kind: "ouverture";
  clinicId: string;
  issuedAt: string;
  closed: string[];
  strict: string[];
  /** Nouveautés ouvertes ici (une nouveauté reste fermée tant qu'elle n'est pas citée). */
  opened: string[];
  pilots: { id: string; note?: string }[];
  pages: PolicyPage[];
  notices?: EditorNotice[];
}

/** Fonctions à l'intérieur des pages. Chacune est entourée de <Zone id="…"> dans l'application. */
export const ZONES: { id: string; label: string; where: string }[] = [
  { id: "z:chaleurs", label: "Suivi des chaleurs", where: "Fiche patient" },
  { id: "z:portees", label: "Portées", where: "Fiche patient" },
  { id: "z:dossiers-repro", label: "Dossiers de reproduction", where: "Fiche patient" },
  { id: "z:rappels-patient", label: "Rappels au propriétaire", where: "Fiche patient" },
  { id: "z:prophylaxie-patient", label: "Plan de prophylaxie", where: "Fiche patient" },
  { id: "z:progesterone", label: "Progestérone et meilleur moment", where: "Reproduction" },
  { id: "z:repro-messages", label: "Messages WhatsApp au propriétaire", where: "Reproduction" },
  { id: "z:repro-bilans", label: "Résultats par femelle et par mâle", where: "Reproduction" },
  { id: "z:ration-menagere", label: "Ration ménagère", where: "Alimentation chien et chat" },
  { id: "z:ciqual", label: "Ingrédients (table Ciqual)", where: "Alimentation chien et chat" },
  { id: "z:base-aliments", label: "Base des aliments", where: "Alimentation chien et chat" },
  { id: "z:antidotes", label: "Antidotes et posologies", where: "Intoxications" },
  { id: "z:assistant-bulle", label: "Bulle de l'assistant CLIVA AI", where: "Toutes les pages" },
];

/**
 * Nouveautés livrées dans le code mais pas encore annoncées : adresses ou zones.
 * Fermées par défaut chez les clients (clé ou réglage installé), ouvertes chez l'éditeur et en démonstration.
 * À la livraison d'une nouvelle page, ajouter son adresse ici ; l'ouvrir ensuite depuis la console.
 */
export const NEW_ENTRIES: string[] = [];

/** Pages sans lesquelles une clinique ne pourrait plus se gérer : jamais fermables. */
export const ALWAYS_OPEN = ["/", "/aide", "/clients", "/patients", "/administration/licences", "/administration/utilisateurs", "/administration/roles", "/administration/parametres", "/administration/sante", "/administration/serveur", "/administration/corbeille", "/administration/journal"];

export interface Openable { id: string; key: string; group: string; parent?: string; locked: boolean }
/** Toutes les pages du menu, dans l'ordre. */
export const OPENABLE_PAGES: Openable[] = NAV_DATA.flatMap((g) =>
  g.items.flatMap((it) => (it.subItems ? it.subItems.map((s) => ({ id: s.path, key: s.key, group: g.key, parent: it.key, locked: ALWAYS_OPEN.includes(s.path) })) : it.path ? [{ id: it.path, key: it.key, group: g.key, locked: ALWAYS_OPEN.includes(it.path) }] : [])),
);
export const OPENABLE_IDS = new Set([...OPENABLE_PAGES.map((p) => p.id), ...ZONES.map((z) => z.id)]);

export const defaultRule = (id: string, fresh = NEW_ENTRIES): OpenRule => ({ state: fresh.includes(id) ? "ferme" : "ouvert" });
export function verdict(rule: OpenRule, clinic: { id: string; planId: string }): "ouvert" | "pilote" | "ferme" {
  if (rule.except?.includes(clinic.id)) return "ferme";
  const listed = !!rule.clinics?.includes(clinic.id);
  if (rule.state === "ouvert") return "ouvert";
  if (rule.state === "pilote") return listed ? "pilote" : "ferme";
  if (rule.state === "formules") return listed || !!rule.plans?.includes(clinic.planId) ? "ouvert" : "ferme";
  return "ferme";
}

/** Réglage d'une clinique, tiré des règles de l'éditeur. */
export function buildPolicy(rules: Record<string, OpenRule>, pages: ExtraPage[], clinic: { id: string; planId: string }, now: string, fresh = NEW_ENTRIES, notices: (EditorNotice & { clinics?: string[] })[] = []): OpeningPolicy {
  const p: OpeningPolicy = { v: 1, kind: "ouverture", clinicId: clinic.id, issuedAt: now, closed: [], strict: [], opened: [], pilots: [], pages: [] };
  for (const id of OPENABLE_IDS) {
    if (ALWAYS_OPEN.includes(id)) continue;
    const rule = rules[id] ?? defaultRule(id, fresh), v = verdict(rule, clinic);
    if (v === "ferme") {
      p.closed.push(id);
      if (rule.strict) p.strict.push(id);
    } else {
      if (fresh.includes(id)) p.opened.push(id);
      if (v === "pilote") p.pilots.push({ id, note: rule.note?.trim() || undefined });
    }
  }
  p.pages = pages.filter((x) => x.active && ((!x.plans?.length && !x.clinics?.length) || x.plans?.includes(clinic.planId) || x.clinics?.includes(clinic.id))).map(({ id, label, group, text, link, linkLabel }) => ({ id, label, group, text, link, linkLabel }));
  const mine = notices.filter((n) => !n.clinics?.length || n.clinics.includes(clinic.id)).map(({ id, text, from, to }) => ({ id, text, from, to }));
  if (mine.length) p.notices = mine;
  return p;
}
/** Contenu sans la date : sert à savoir si une clinique a déjà le dernier réglage. */
export const policyDigest = (p: OpeningPolicy) => JSON.stringify({ ...p, issuedAt: "" });

const NOTICE_AT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
/** Contrôle d'un réglage reçu : champs attendus, tailles bornées, liens https, pages protégées jamais fermées. */
export function cleanPolicy(x: unknown): OpeningPolicy | null {
  const p = x as OpeningPolicy | null;
  if (!p || p.v !== 1 || p.kind !== "ouverture" || typeof p.clinicId !== "string" || !p.clinicId || typeof p.issuedAt !== "string" || Number.isNaN(Date.parse(p.issuedAt))) return null;
  const ids = (l: unknown) => (Array.isArray(l) ? l.filter((i): i is string => typeof i === "string" && i.length < 80 && !ALWAYS_OPEN.includes(i)).slice(0, 400) : []);
  const s = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  return {
    v: 1, kind: "ouverture", clinicId: p.clinicId.slice(0, 60), issuedAt: p.issuedAt,
    closed: ids(p.closed), strict: ids(p.strict), opened: ids(p.opened),
    pilots: (Array.isArray(p.pilots) ? p.pilots : []).filter((q) => q && typeof q.id === "string" && q.id.length < 80).slice(0, 100).map((q) => ({ id: q.id, note: s(q.note, 500) || undefined })),
    pages: (Array.isArray(p.pages) ? p.pages : []).filter((q) => q && /^[\w-]{3,60}$/.test(q.id) && s(q.label, 60)).slice(0, 30).map((q) => ({ id: q.id, label: s(q.label, 60), group: s(q.group, 60) || "pilotage", text: s(q.text, 6000), link: /^https:\/\//.test(q.link ?? "") ? s(q.link, 300) : undefined, linkLabel: s(q.linkLabel, 60) || undefined })),
    notices: (Array.isArray(p.notices) ? p.notices : []).filter((q) => q && /^[\w-]{3,60}$/.test(q.id) && s(q.text, 300) && NOTICE_AT.test(q.from) && NOTICE_AT.test(q.to)).slice(0, 10).map((q) => ({ id: q.id, text: s(q.text, 300), from: q.from.slice(0, 16), to: q.to.slice(0, 16) })),
  };
}

/* ───── État courant de l'application (appliqué avant le rendu, comme les fonctions de la formule) ───── */
let POLICY: OpeningPolicy | null = null;
let CLIENT = false;
let LAPSED = false;
/** `client` : une clé ou un réglage est installé ; `lapsed` : la clé est échue ou révoquée (les essais n'ouvrent alors plus rien de plus). */
export function applyOpening(policy: OpeningPolicy | null | undefined, client: boolean, lapsed = false) {
  POLICY = policy ?? null;
  CLIENT = client || !!policy;
  LAPSED = lapsed;
}
export function entryClosed(id: string, fresh = NEW_ENTRIES): boolean {
  if (ALWAYS_OPEN.includes(id)) return false;
  if (POLICY?.closed.includes(id)) return true;
  return CLIENT && fresh.includes(id) && !POLICY?.opened.includes(id);
}
export const pilotOf = (id: string | null) => (id ? POLICY?.pilots.find((p) => p.id === id) : undefined);
export const extraPages = (): PolicyPage[] => POLICY?.pages ?? [];

/** Annonces à montrer maintenant : de 48 h avant le début jusqu'à la fin. */
export function activeNotices(now: string): EditorNotice[] {
  const soon = new Date(Date.parse(`${now.slice(0, 16)}:00Z`) + 48 * 3600_000).toISOString().slice(0, 16);
  return (POLICY?.notices ?? []).filter((n) => n.from <= soon && n.to >= now.slice(0, 16));
}

export interface Blocked { kind: "formule" | "ferme"; feature?: FeatureDef; strict?: boolean }
/** Page fermée par l'éditeur, ou hors formule. Une page à l'essai s'ouvre même hors formule. */
export function pathBlocked(path: string): Blocked | undefined {
  const id = navEntryForPath(path.split(/[?#]/)[0] || "/");
  if (id && entryClosed(id)) return { kind: "ferme", strict: POLICY?.strict.includes(id) ?? true };
  if (!LAPSED && pilotOf(id)) return undefined;
  const feature = pathNotInPlan(path);
  return feature && { kind: "formule", feature };
}

/* ───── Avis des cliniques pilotes ───── */
export type Rating = "bien" | "ameliorer" | "bloque";
export const RATING_LABEL: Record<Rating, string> = { bien: "Marche bien", ameliorer: "À améliorer", bloque: "Ne marche pas" };
export interface PilotFeedback { id: string; entryId: string; label: string; rating: Rating; text: string; at: string; appVersion: string; clinicId: string; clinicName: string; role: string }
export function cleanFeedback(x: unknown): PilotFeedback | null {
  const f = x as PilotFeedback | null;
  const s = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").trim().slice(0, n) : "");
  if (!f || !/^[\w-]{3,60}$/.test(f.id ?? "") || !s(f.entryId, 80) || !(f.rating in RATING_LABEL) || Number.isNaN(Date.parse(f.at))) return null;
  return { id: f.id, entryId: s(f.entryId, 80), label: s(f.label, 80), rating: f.rating, text: s(f.text, 2000), at: f.at, appVersion: s(f.appVersion, 20), clinicId: s(f.clinicId, 60), clinicName: s(f.clinicName, 80), role: s(f.role, 40) };
}
const PREFIX = "CLIVA-AVIS.";
export const feedbackCode = (f: PilotFeedback) => PREFIX + btoa(unescape(encodeURIComponent(JSON.stringify(f))));
export function readFeedbackCodes(text: string): PilotFeedback[] {
  return (text.match(/CLIVA-AVIS\.[A-Za-z0-9+/=]+/g) ?? []).flatMap((c) => {
    try {
      const f = cleanFeedback(JSON.parse(decodeURIComponent(escape(atob(c.slice(PREFIX.length))))));
      return f ? [f] : [];
    } catch {
      return [];
    }
  });
}
