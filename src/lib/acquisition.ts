/**
 * Origine des clients : comment ils nous ont connus, et comment ils ont entendu parler d'une campagne.
 * Une liste unique, détaillée (chaque réseau social à part), pour décider où communiquer.
 * Les anciennes valeurs (« Réseaux sociaux », « Comptoir pharmacie », « Campagne : … ») sont rangées dans un groupe.
 */
import { normalize } from "./format";
import type { Client, DemoDB } from "./types";

export interface Source {
  value: string;
  group: SourceGroup;
}

export type SourceGroup = "reseaux" | "entourage" | "proximite" | "medias" | "pros" | "campagne" | "autre" | "inconnu";

export const GROUP_LABELS: Record<SourceGroup, string> = {
  reseaux: "Réseaux sociaux et internet",
  entourage: "Bouche-à-oreille et recommandation",
  proximite: "Passage et proximité",
  medias: "Affiches, radio, télé",
  pros: "Confrères, partenaires, laboratoires",
  campagne: "Campagnes de la clinique",
  autre: "Autre",
  inconnu: "Non renseigné",
};

export const SOURCES: Source[] = [
  { value: "Facebook", group: "reseaux" },
  { value: "Instagram", group: "reseaux" },
  { value: "TikTok", group: "reseaux" },
  { value: "WhatsApp (statut, groupe)", group: "reseaux" },
  { value: "Google (recherche, Maps)", group: "reseaux" },
  { value: "Site internet", group: "reseaux" },
  { value: "YouTube", group: "reseaux" },
  { value: "Ami ou famille", group: "entourage" },
  { value: "Recommandé par un client", group: "entourage" },
  { value: "Bouche-à-oreille", group: "entourage" },
  { value: "Passage devant la clinique", group: "proximite" },
  { value: "Comptoir pharmacie", group: "proximite" },
  { value: "Habite ou travaille à côté", group: "proximite" },
  { value: "Affiche, flyer, banderole", group: "medias" },
  { value: "Radio", group: "medias" },
  { value: "Télévision", group: "medias" },
  { value: "Confrère vétérinaire", group: "pros" },
  { value: "Partenaire (éleveur, animalerie, association)", group: "pros" },
  { value: "Délégué / laboratoire", group: "pros" },
  { value: "Campagne de la clinique", group: "campagne" },
  { value: "Autre", group: "autre" },
];

const LEGACY: Record<string, SourceGroup> = {
  "reseaux sociaux": "reseaux",
  "passage devant la pharmacie": "proximite",
  "comptoir pharmacie": "proximite",
};

/** Groupe d'une valeur saisie (y compris les anciennes valeurs). */
export function sourceGroup(v?: string): SourceGroup {
  if (!v?.trim()) return "inconnu";
  const n = normalize(v);
  if (n.startsWith("campagne")) return "campagne";
  const s = SOURCES.find((x) => normalize(x.value) === n);
  if (s) return s.group;
  return LEGACY[n] ?? "autre";
}

/** Options pour une liste déroulante, rangées par groupe. */
export const sourceOptions = (extra?: string) => {
  const out = SOURCES.map((s) => ({ value: s.value, label: s.value, group: GROUP_LABELS[s.group] }));
  if (extra && !out.some((o) => o.value === extra)) out.unshift({ value: extra, label: extra, group: "Saisie précédente" });
  return out;
};

/** Sources pour une campagne : comment le propriétaire a entendu parler de la campagne. */
export const CAMPAIGN_HEARD = ["Facebook", "Instagram", "TikTok", "WhatsApp (statut, groupe)", "Ami ou famille", "Voisin, passage sur place", "Affiche, flyer, banderole", "Crieur, mégaphone, chef de quartier", "Radio", "Message de la clinique (SMS, WhatsApp)", "Déjà client", "Autre"];

export interface AcquisitionRow {
  source: string;
  group: SourceGroup;
  clients: number;
  /** Nouveaux clients de la période. */
  newClients: number;
  /** Chiffre d'affaires facturé de ces clients sur la période (factures validées, hors avoirs). */
  revenue: number;
  /** Clients revenus au moins deux fois (factures ou consultations). */
  loyal: number;
}

const inP = (d: string | undefined, from: string, to: string) => !!d && d.slice(0, 10) >= from && d.slice(0, 10) <= to;

/** Origine des clients : nombre, nouveaux de la période, CA et fidélité par source. */
export function acquisitionStats(db: DemoDB, from: string, to: string) {
  const clients = db.clients.filter((c) => !c.isWalkIn && c.status !== "archive");
  const label = (c: Client) => (c.acquisition?.trim() ? (normalize(c.acquisition).startsWith("campagne") ? "Campagne de la clinique" : c.acquisition.trim()) : "Non renseigné");
  const rev = new Map<string, number>();
  for (const i of db.invoices) {
    if (i.kind !== "facture" || i.status === "brouillon" || i.status === "annulee" || !inP(i.date, from, to)) continue;
    rev.set(i.clientId, (rev.get(i.clientId) ?? 0) + i.lines.reduce((s, l) => s + Math.round(l.qty * l.unitPrice * (1 - (l.discountPct || 0) / 100)), 0));
  }
  const visits = new Map<string, number>();
  for (const c of db.consultations) visits.set(c.clientId, (visits.get(c.clientId) ?? 0) + 1);
  for (const i of db.invoices) if (i.kind === "facture" && i.channel === "comptoir") visits.set(i.clientId, (visits.get(i.clientId) ?? 0) + 1);
  const rows = new Map<string, AcquisitionRow>();
  for (const c of clients) {
    const s = label(c);
    const r = rows.get(s) ?? { source: s, group: s === "Non renseigné" ? "inconnu" : sourceGroup(s), clients: 0, newClients: 0, revenue: 0, loyal: 0 };
    r.clients += 1;
    if (inP(c.createdAt, from, to)) r.newClients += 1;
    r.revenue += rev.get(c.id) ?? 0;
    if ((visits.get(c.id) ?? 0) >= 2) r.loyal += 1;
    rows.set(s, r);
  }
  const list = [...rows.values()].sort((a, b) => b.newClients - a.newClients || b.clients - a.clients);
  const groups = (Object.keys(GROUP_LABELS) as SourceGroup[])
    .map((g) => {
      const rs = list.filter((r) => r.group === g);
      return { group: g, label: GROUP_LABELS[g], clients: rs.reduce((s, r) => s + r.clients, 0), newClients: rs.reduce((s, r) => s + r.newClients, 0), revenue: rs.reduce((s, r) => s + r.revenue, 0) };
    })
    .filter((g) => g.clients > 0);
  // Nouveaux clients par mois et par groupe (12 derniers mois de la période).
  const months: { month: string; byGroup: Partial<Record<SourceGroup, number>>; total: number }[] = [];
  const end = new Date(`${to}T12:00:00`);
  for (let k = 11; k >= 0; k--) {
    const d = new Date(end.getFullYear(), end.getMonth() - k, 1);
    const m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const of = clients.filter((c) => c.createdAt?.slice(0, 7) === m);
    const byGroup: Partial<Record<SourceGroup, number>> = {};
    for (const c of of) {
      const g = c.acquisition?.trim() ? sourceGroup(label(c)) : "inconnu";
      byGroup[g] = (byGroup[g] ?? 0) + 1;
    }
    months.push({ month: m, byGroup, total: of.length });
  }
  const known = clients.filter((c) => c.acquisition?.trim()).length;
  const referrers = new Map<string, number>();
  for (const c of clients) if (c.referredBy?.trim()) referrers.set(c.referredBy.trim(), (referrers.get(c.referredBy.trim()) ?? 0) + 1);
  return {
    rows: list,
    groups,
    months,
    total: clients.length,
    known,
    newInPeriod: clients.filter((c) => inP(c.createdAt, from, to)).length,
    topReferrers: [...referrers.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, n]) => ({ name, n })),
  };
}

/** Campagnes : comment les propriétaires ont entendu parler de chaque campagne. */
export function campaignHeardStats(db: DemoDB) {
  return (db.campaigns ?? []).map((cmp) => {
    const cons = db.consultations.filter((c) => c.campaignId === cmp.id);
    const m = new Map<string, number>();
    for (const c of cons) m.set(c.heardVia?.trim() || "Non renseigné", (m.get(c.heardVia?.trim() || "Non renseigné") ?? 0) + 1);
    return { id: cmp.id, name: cmp.name, code: cmp.code, entries: cons.length, sources: [...m.entries()].sort((a, b) => b[1] - a[1]).map(([source, n]) => ({ source, n })) };
  });
}
