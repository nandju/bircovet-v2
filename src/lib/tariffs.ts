/**
 * Tarifs des actes et forfaits : prix selon l'espèce et le poids, prix plancher de négociation,
 * et transformation d'un forfait (avant / pendant / après) en lignes de devis.
 *
 * Règle de négociation : chaque acte a un prix affiché et un prix plancher. L'équipe peut accorder
 * une remise jusqu'au plancher sans demander d'aval ; en dessous, seul le DG peut valider.
 * Les produits ne sont pas négociés par le forfait (la délégation de remise habituelle s'applique).
 */
import { sortSteps } from "./stagedProtocol";
import { lineTotal } from "./calc";
import { uid } from "./format";
import type {
  ActTariff,
  CarePackage,
  CarePhase,
  DemoDB,
  InvoiceLine,
  Patient,
  TariffVariant,
} from "./types";

export const TARIFF_CATEGORIES: { value: string; label: string }[] = [
  { value: "consultation", label: "Consultations" },
  { value: "analyses", label: "Analyses de laboratoire" },
  { value: "imagerie", label: "Imagerie" },
  { value: "anesthesie", label: "Anesthésie" },
  { value: "chirurgie", label: "Chirurgie" },
  { value: "hospitalisation", label: "Hospitalisation" },
  { value: "soins", label: "Soins et petits actes" },
  { value: "dentisterie", label: "Dentisterie" },
  { value: "vaccination", label: "Vaccination et prévention" },
  { value: "deplacement", label: "Déplacements" },
  { value: "rente", label: "Animaux de rente" },
  { value: "autre", label: "Autres" },
];
export const tariffCategoryLabel = (v: string) =>
  TARIFF_CATEGORIES.find((c) => c.value === v)?.label ?? v;

export const PHASES: { value: CarePhase; label: string; long: string }[] = [
  { value: "avant", label: "Avant", long: "Avant l'intervention" },
  { value: "pendant", label: "Pendant", long: "Intervention" },
  { value: "apres", label: "Après", long: "Après l'intervention" },
];
export const phaseLabel = (p?: CarePhase) =>
  PHASES.find((x) => x.value === p)?.long ?? "";

const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Profil de l'animal pour choisir la bonne variante de prix. */
export interface AnimalProfile {
  species?: string;
  weightKg?: number;
}

export function patientProfile(db: DemoDB, patient?: Patient): AnimalProfile {
  if (!patient) return {};
  const v = [...(patient.vitals ?? [])].sort((a, b) =>
    b.date.localeCompare(a.date),
  )[0];
  return { species: patient.species, weightKg: v?.weightKg };
}

/**
 * Variante applicable : espèce correspondante (ou toutes), puis la plus petite limite de poids qui couvre l'animal.
 * Sans profil connu, ou sans variante qui convient, c'est le prix de base qui s'applique.
 */
export function pickVariant(
  t: ActTariff,
  a: AnimalProfile,
): TariffVariant | undefined {
  if (!t.variants.length || (!a.species && a.weightKg === undefined))
    return undefined;
  const sp = a.species ? norm(a.species) : "";
  const bySpecies = t.variants.filter(
    (v) => !v.species.length || (sp && v.species.some((x) => norm(x) === sp)),
  );
  const specific = bySpecies.filter((v) => v.species.length);
  const pool = specific.length ? specific : bySpecies;
  if (!pool.length) return undefined;
  const weighted = pool
    .filter((v) => v.maxKg !== undefined)
    .sort((x, y) => x.maxKg! - y.maxKg!);
  const open = pool.filter((v) => v.maxKg === undefined);
  if (a.weightKg === undefined) return weighted.length ? undefined : open[0];
  return weighted.find((v) => a.weightKg! <= v.maxKg!) ?? open[0] ?? undefined;
}

export function tariffPrice(t: ActTariff, a: AnimalProfile = {}) {
  const v = pickVariant(t, a);
  return {
    price: v?.price ?? t.price,
    floor: Math.min(v?.floorPrice ?? t.floorPrice, v?.price ?? t.price),
    variant: v,
  };
}

/** Ligne de devis / facture tirée d'un acte du tarif. */
export function tariffLine(
  t: ActTariff,
  a: AnimalProfile,
  qty = 1,
  phase?: CarePhase,
): InvoiceLine {
  const { price, floor, variant } = tariffPrice(t, a);
  return {
    id: uid("il"),
    label: variant ? `${t.name} (${variant.label})` : t.name,
    kind: "service",
    qty,
    unitPrice: price,
    discountPct: 0,
    tariffId: t.id,
    floorUnit: floor,
    phase,
  };
}

/** Lignes d'un forfait pour un animal ; `withOptional` = ids des lignes facultatives retenues. */
export function packageLines(
  db: DemoDB,
  pkg: CarePackage,
  a: AnimalProfile,
  withOptional: string[] = [],
): InvoiceLine[] {
  if (pkg.steps?.length)
    return sortSteps(pkg.steps).flatMap((s) => [
      ...(s.price ? [{ id: uid("il"), label: s.title, kind: "service" as const, qty: 1, unitPrice: s.price, discountPct: 0, stepId: s.id }] : []),
      ...packageLines(db, { ...pkg, steps: undefined, lines: pkg.lines.filter((l) => l.stepId === s.id) }, a, withOptional).map((l) => ({ ...l, phase: undefined, stepId: s.id })),
    ]);
  const order: Record<CarePhase, number> = { avant: 0, pendant: 1, apres: 2 };
  const out: InvoiceLine[] = [];
  for (const l of [...pkg.lines].sort(
    (x, y) => order[x.phase] - order[y.phase],
  )) {
    if (l.optional && !withOptional.includes(l.id)) continue;
    if (l.kind === "acte") {
      const t = (db.tariffs ?? []).find(
        (x) => x.id === l.refId && x.status === "actif",
      );
      if (t) out.push(tariffLine(t, a, l.qty, l.phase));
    } else {
      const p = db.products.find(
        (x) => x.id === l.refId && x.status === "actif",
      );
      if (p)
        out.push({
          id: uid("il"),
          label: p.name,
          kind: "produit",
          productId: p.id,
          qty: l.qty,
          unitPrice: p.salePrice,
          discountPct: 0,
          phase: l.phase,
        });
    }
  }
  return out;
}

/** Plancher d'une ligne : prix plancher × quantité pour un acte du tarif, sinon le total de la ligne (non négocié ici). */
export const lineFloor = (l: InvoiceLine) =>
  l.floorUnit !== undefined ? l.floorUnit * l.qty : lineTotal(l);
/** Prix de la ligne avant remise. */
export const lineGross = (l: InvoiceLine) => l.qty * l.unitPrice;

export function quoteTotals(lines: InvoiceLine[]) {
  const total = lines.reduce((s, l) => s + lineTotal(l), 0);
  const gross = lines.reduce((s, l) => s + lineGross(l), 0);
  const floor = lines.reduce((s, l) => s + lineFloor(l), 0);
  const negotiable = lines.filter((l) => l.floorUnit !== undefined);
  return {
    total,
    gross,
    floor,
    margin: Math.max(0, total - floor),
    negotiableGross: negotiable.reduce((s, l) => s + lineGross(l), 0),
  };
}

/**
 * Applique un prix total négocié. La baisse est répartie sur les actes négociables au prorata de leur marge
 * de négociation (prix − plancher) : chaque acte reste au-dessus de son plancher tant que le total l'est.
 * Les produits restent au prix. Renvoie les lignes, le prix obtenu (arrondis) et la remise globale sur les actes.
 */
export function applyNegotiated(
  lines: InvoiceLine[],
  target: number,
): { lines: InvoiceLine[]; total: number; pct: number; belowFloor: boolean } {
  const neg = lines.filter((l) => l.floorUnit !== undefined);
  const fixed = lines
    .filter((l) => l.floorUnit === undefined)
    .reduce((s, l) => s + lineTotal(l), 0);
  const negGross = neg.reduce((s, l) => s + lineGross(l), 0);
  if (negGross <= 0)
    return { lines, total: fixed, pct: 0, belowFloor: target < fixed };
  const cut = Math.max(0, negGross - (target - fixed));
  const margin = neg.reduce(
    (s, l) => s + Math.max(0, l.unitPrice - (l.floorUnit ?? 0)) * l.qty,
    0,
  );
  const share = (l: InvoiceLine) => {
    const m = Math.max(0, l.unitPrice - (l.floorUnit ?? 0)) * l.qty;
    // Au-delà de toute la marge, le reste de la baisse se répartit au prorata du prix (sous le plancher : DG seulement).
    const r =
      cut <= margin
        ? margin > 0
          ? (cut * m) / margin
          : 0
        : m + ((cut - margin) * lineGross(l)) / negGross;
    return lineGross(l) > 0
      ? Math.min(100, Math.floor((r / lineGross(l)) * 1_000_000) / 10_000)
      : 0;
  };
  const out = lines.map((l) =>
    l.floorUnit !== undefined ? { ...l, discountPct: share(l) } : l,
  );
  const total = out.reduce((s, l) => s + lineTotal(l), 0);
  return {
    lines: out,
    total,
    pct: Math.round((cut / negGross) * 1000) / 10,
    belowFloor: cut > margin + 0.5,
  };
}

export const effectiveUnit = (l: InvoiceLine) =>
  l.unitPrice * (1 - (l.discountPct || 0) / 100);
/** Lignes d'acte vendues sous leur prix plancher. */
export const belowFloor = (lines: InvoiceLine[]) =>
  lines.filter(
    (l) => l.floorUnit !== undefined && effectiveUnit(l) < l.floorUnit - 0.5,
  );

/** Total d'un forfait (lignes obligatoires) pour un profil d'animal. */
export function packageSummary(
  db: DemoDB,
  pkg: CarePackage,
  a: AnimalProfile = {},
) {
  const lines = packageLines(db, pkg, a);
  const all = packageLines(
    db,
    pkg,
    a,
    pkg.lines.filter((l) => l.optional).map((l) => l.id),
  );
  return { lines, ...quoteTotals(lines), withOptions: quoteTotals(all).total };
}

/** Recherche dans les actes et les forfaits (nom, code, catégorie, description). */
export function searchTariffs(db: DemoDB, q: string) {
  const t = norm(q);
  const hit = (s?: string) => !t || norm(s ?? "").includes(t);
  return {
    tariffs: (db.tariffs ?? []).filter(
      (x) =>
        hit(x.name) ||
        hit(x.code) ||
        hit(tariffCategoryLabel(x.category)) ||
        hit(x.description),
    ),
    packages: (db.carePackages ?? []).filter(
      (x) =>
        hit(x.name) ||
        hit(x.code) ||
        hit(tariffCategoryLabel(x.category)) ||
        hit(x.species?.join(" ")) ||
        hit(x.description),
    ),
  };
}
