/**
 * Statistiques des trousses : ce qui a été confié, ce qui a été déclaré, ce qui manque sans déclaration,
 * le rythme des réapprovisionnements et les interventions liées.
 */
import { addDays } from "./format";
import type { DemoDB, Kit, KitEvent } from "./types";

const DAY = 86400_000;
const days = (a: string, b: string) => Math.max(0, Math.round((new Date(b.slice(0, 10)).getTime() - new Date(a.slice(0, 10)).getTime()) / DAY));

export const kitQty = (k: Kit, productId?: string) => k.lines.filter((l) => !productId || l.productId === productId).reduce((s, l) => s + l.qty, 0);
export const kitValue = (k: Kit) => k.lines.reduce((s, l) => s + l.qty * l.unitCost, 0);
/** Lignes qui périment dans `within` jours (ou déjà périmées). */
export const kitExpiring = (k: Kit, today: string, within = 30) => k.lines.filter((l) => l.qty > 0 && l.expiryDate <= addDays(today, within));

export const KIT_EVENT_LABEL: Record<KitEvent["type"], string> = { dotation: "Dotation", utilisation: "Utilisation", retour: "Retour au stock", perte: "Perte", ecart: "Non déclaré (comptage)" };

export interface KitProductStat {
  productId: string;
  supplied: number;
  used: number;
  undeclared: number;
  returned: number;
  lost: number;
  balance: number;
  /** Part des sorties réelles qui a été déclarée (utilisations / (utilisations + non déclaré)). */
  declaredRate: number | null;
  /** Utilisation moyenne sur 30 jours, sur la période. */
  per30: number;
  interventions: number;
}

/** Statistiques sur les `periodDays` derniers jours (dotations, utilisations, écarts), et rythme des demandes. */
export function kitStats(db: DemoDB, k: Kit, today: string, periodDays = 90) {
  const since = addDays(today, -periodDays);
  const ev = k.events.filter((e) => e.date.slice(0, 10) >= since);
  const ids = [...new Set([...ev.map((e) => e.productId), ...k.lines.map((l) => l.productId), ...k.standard.map((s) => s.productId)])];
  const span = Math.max(1, Math.min(periodDays, days(k.createdAt, today) || 1));
  const products: KitProductStat[] = ids.map((productId) => {
    const sum = (t: KitEvent["type"]) => ev.filter((e) => e.productId === productId && e.type === t).reduce((s, e) => s + e.qty, 0);
    const used = sum("utilisation");
    const undeclared = sum("ecart");
    const uses = ev.filter((e) => e.productId === productId && e.type === "utilisation");
    return {
      productId,
      supplied: sum("dotation"),
      used,
      undeclared,
      returned: sum("retour"),
      lost: sum("perte"),
      balance: kitQty(k, productId),
      declaredRate: used + undeclared ? used / (used + undeclared) : null,
      per30: Math.round(((used + undeclared) / span) * 30 * 10) / 10,
      interventions: new Set(uses.filter((e) => e.link).map((e) => `${e.link!.kind}:${e.link!.id ?? e.link!.label}:${e.date.slice(0, 10)}`)).size,
    };
  });
  const served = k.requests.filter((r) => r.status === "servie" && r.date.slice(0, 10) >= since).sort((a, b) => a.date.localeCompare(b.date));
  const gaps = served.slice(1).map((r, i) => days(served[i]!.date, r.date));
  const uses = ev.filter((e) => e.type === "utilisation");
  const linked = uses.filter((e) => e.link);
  return {
    since,
    products: products.sort((a, b) => b.used + b.undeclared - (a.used + a.undeclared)),
    requests: k.requests.filter((r) => r.date.slice(0, 10) >= since).length,
    served: served.length,
    /** Intervalle moyen entre deux réapprovisionnements servis, en jours. */
    avgRefillDays: gaps.length ? Math.round(gaps.reduce((s, x) => s + x, 0) / gaps.length) : null,
    lastRefill: served[served.length - 1]?.date ?? k.events.find((e) => e.type === "dotation")?.date,
    uses: uses.length,
    linkedRate: uses.length ? linked.length / uses.length : null,
    interventions: new Set(linked.map((e) => `${e.link!.kind}:${e.link!.id ?? e.link!.label}:${e.date.slice(0, 10)}`)).size,
    undeclared: products.reduce((s, p) => s + p.undeclared, 0),
    used: products.reduce((s, p) => s + p.used, 0),
  };
}

/** Interventions liées aux utilisations (les plus récentes d'abord), regroupées par jour et par cible. */
export function kitInterventions(k: Kit, limit = 30) {
  const map = new Map<string, { date: string; label: string; kind: string; items: { productId: string; qty: number }[] }>();
  for (const e of k.events) {
    if (e.type !== "utilisation" || !e.link) continue;
    const key = `${e.date.slice(0, 10)}|${e.link.kind}|${e.link.id ?? e.link.label}`;
    const g = map.get(key) ?? { date: e.date, label: e.link.label, kind: e.link.kind, items: [] };
    const it = g.items.find((x) => x.productId === e.productId);
    if (it) it.qty += e.qty;
    else g.items.push({ productId: e.productId, qty: e.qty });
    map.set(key, g);
  }
  return [...map.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
}
