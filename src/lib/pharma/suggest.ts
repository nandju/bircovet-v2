/**
 * Dose proposée pour un produit et un animal pesé, à reporter d'un clic (le vétérinaire décide) :
 *  1. posologie du fabricant par poids saisie sur la fiche produit (« 1 mL pour 10 kg ») ;
 *  2. sinon posologie de l'index (mg/kg, centre de la fourchette) et concentration du produit (mg/mL).
 * Les données de l'index sont « à valider » : la source est toujours indiquée.
 */
import type { DemoDB, DosePurpose, Product } from "../types";
import { labelDosesFor } from "./labelDose";
import { purposeOf } from "./purpose";
import { speciesFromPatient } from "./model";
import { allMolecules } from "./state";

export interface DoseSuggestion {
  /** Quantité dans l'unité d'utilisation (mL le plus souvent). */
  qty: number;
  unit: string;
  text: string;
  source: "notice" | "index";
  detail: string;
  warning?: string;
  /** v131 : dose préventive ou curative ; `sure` : classée par la clinique. */
  purpose?: DosePurpose;
  sure?: boolean;
}

const round = (x: number) => (x >= 10 ? Math.round(x * 10) / 10 : Math.round(x * 100) / 100);
const fr = (x: number) => x.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
const ROUTE_WORDS: Record<string, RegExp> = { IM: /\bIM\b|intramusc/i, IV: /\bIV\b|intraveine/i, SC: /\bSC\b|sous-cut/i, PO: /\bPO\b|orale|per os/i };

/** Pourquoi aucune dose n'est proposée (affiché sous l'injection). */
export function noDoseReason(db: DemoDB, p: Product | undefined, species: string | undefined): string | null {
  if (!p) return null;
  const sp = speciesFromPatient(species);
  const molId = p.composition?.[0]?.moleculeId;
  if (!molId) return "Composition non renseignée sur la fiche produit : pas de dose calculée.";
  const mol = allMolecules(db).find((m) => m.id === molId);
  if (!sp || !(mol?.posologies ?? []).some((x) => x.species === sp)) return `Pas de posologie pour ${species?.toLowerCase() ?? "cette espèce"} dans l'index : quantité à décider par le vétérinaire.`;
  return null;
}

/** Première dose proposée (voir suggestDoses). */
export const suggestDose = (...a: Parameters<typeof suggestDoses>): DoseSuggestion | null => suggestDoses(...a)[0] ?? null;

/** v131 : une dose par usage quand la source en donne plusieurs (préventive, curative). */
export function suggestDoses(db: DemoDB, p: Product | undefined, species: string | undefined, kg: number | undefined, route?: string): DoseSuggestion[] {
  if (!p || !kg || !(kg > 0)) return [];
  const unit = p.clinicUse?.unit ?? "mL";
  const labels = labelDosesFor(p, kg, species).filter((x) => x.value > 0);
  if (labels.length) return labels.map((label) => ({ qty: label.value, unit: label.dose.unit, text: label.text, source: "notice", detail: `notice : ${fr(label.dose.qty)} ${label.dose.unit} pour ${fr(label.dose.perKg)} kg`, warning: label.warning, purpose: label.dose.purpose, sure: true }));
  const sp = speciesFromPatient(species);
  const molId = p.composition?.[0]?.moleculeId;
  // Concentration en mg/mL : celle du produit (« 1 % » = 10 mg/mL), sinon celle de la composition.
  const c = p.concentration;
  const comp = p.composition?.[0];
  const mgPerMl: number = c && /mg\/mL/i.test(c.unit) ? c.value : c && c.unit === "%" ? c.value * 10 : comp?.amount && /mg\/mL/i.test(comp.unit ?? "") ? comp.amount : NaN;
  if (!sp || !molId || !(mgPerMl > 0) || !/^mL$/i.test(unit)) return [];
  const conc = { value: mgPerMl };
  const mol = allMolecules(db).find((m) => m.id === molId);
  const posos = (mol?.posologies ?? []).filter((x) => x.species === sp && /^(mg|µg)\/kg$/i.test(x.unit)).map((x) => (/^µg/i.test(x.unit) ? { ...x, min: x.min / 1000, max: x.max / 1000, unit: "mg/kg" } : x));
  if (!posos.length) return [];
  const onRoute = route && ROUTE_WORDS[route] ? posos.filter((x) => ROUTE_WORDS[route]!.test(x.route)) : [];
  const pool = (onRoute.length ? onRoute : posos).map((po) => ({ po, use: purposeOf(db, (mol?.posologies ?? []).find((x) => x.id === po.id) ?? po) }));
  const first = pool.filter((x, i) => pool.findIndex((y) => y.use.purpose === x.use.purpose) === i);
  return first.flatMap(({ po, use }) => {
  const mgPerKg = po.bound === "plafond" ? po.max : po.bound === "minimum" ? po.min : (po.min + po.max) / 2;
  const ml = round((mgPerKg * kg) / conc.value);
  if (!(ml > 0)) return [];
  return [{
    qty: ml,
    unit: "mL",
    text: `${fr(ml)} mL`,
    source: "index",
    detail: `${fr(mgPerKg)} mg/kg${po.min !== po.max ? ` (fourchette ${fr(po.min)} à ${fr(po.max)})` : ""} ${po.route} · ${fr(conc.value)} mg/mL · index à valider`,
    warning: po.maxSiteMl && ml > po.maxSiteMl ? `Plus de ${fr(po.maxSiteMl)} mL : répartir sur plusieurs sites.` : undefined,
    purpose: use.purpose,
    sure: use.sure,
  }];
  });
}
