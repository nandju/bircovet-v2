/**
 * Valeurs publiées des matières premières et des besoins, avec leur source.
 *
 * Matières premières : tables Feedipedia (INRAE, CIRAD, AFZ, FAO), valeurs moyennes, exprimées dans la source
 * sur la matière sèche (MS) ; Cliva les ramène au brut pour la formulation. La composition réelle d'un lot varie
 * (variété, récolte, séchage, fournisseur) : à valider, et à remplacer par l'analyse quand elle existe.
 */
import type { FeedIngredient } from "./types";

/**
 * Feedipedia : réutilisation commerciale soumise à l'accord de l'AFZ (feedipedia.org/content/copyright).
 * Demande en cours. Avant de vendre Cliva sans cet accord : construire avec NEXT_PUBLIC_FEEDIPEDIA=0,
 * ce qui retire toutes ces valeurs de l'application (les saisies des cliniques restent).
 */
export const FEEDIPEDIA_ON = process.env.NEXT_PUBLIC_FEEDIPEDIA !== "0";

const MJ = 239.006; // kcal par MJ

/** Valeurs telles que publiées (sur MS), avec l'adresse de la table. */
interface RawFeed {
  name: string;
  group: FeedIngredient["group"];
  url: string;
  table: string;
  dm: number; // % brut
  cp: number; // % MS
  cf?: number; // % MS
  ee?: number; // % MS
  ca?: number; // g/kg MS
  p?: number; // g/kg MS
  lys?: number; // % des protéines
  met?: number; // % des protéines
  meRum?: number; // MJ/kg MS
  mePig?: number; // MEn porc en croissance, MJ/kg MS
  amenBroiler?: number; // MJ/kg MS
  deRabbit?: number; // MJ/kg MS
  /** Précaution d'emploi, reprise dans la fiche. */
  note?: string;
}

export const REFERENCE_RAW: RawFeed[] = [
  { name: "Maïs grain", group: "cereale", url: "https://feedipedia.review.fao.org/node/556", table: "Feedipedia, « Maize grain »", dm: 86.3, cp: 9.4, cf: 2.5, ee: 4.3, ca: 0.5, p: 3.0, lys: 3.1, met: 2.1, meRum: 13.6, mePig: 16.1, amenBroiler: 15.1, deRabbit: 14.6 },
  { name: "Sorgho grain", group: "cereale", url: "https://feedipedia.review.fao.org/node/11655", table: "Feedipedia, « Sorghum grain (all types) »", dm: 87.4, cp: 10.8, cf: 2.8, ee: 3.4, ca: 0.3, p: 3.3, lys: 2.2, met: 1.7, meRum: 13.5, mePig: 15.7, amenBroiler: 15.7, deRabbit: 14.6 },
  { name: "Mil", group: "cereale", url: "https://feedipedia.org/node/11688", table: "Feedipedia, « Pearl millet, grain »", dm: 89.6, cp: 12.5, cf: 3.2, ee: 4.8, ca: 0.5, p: 3.3, lys: 2.4, met: 3.4, meRum: 13.3, mePig: 13.8, amenBroiler: 13.1, deRabbit: 15.2 },
  { name: "Cossettes de manioc séchées", group: "cereale", url: "https://feedipedia.org/node/12798", table: "Feedipedia, « Cassava tubers, dehydrated »", dm: 87.6, cp: 2.9, cf: 3.9, ee: 0.7, ca: 1.7, p: 1.1, lys: 3.9, met: 1.6, meRum: 12.2, mePig: 15.0, amenBroiler: 15.1 },
  { name: "Son de blé", group: "son", url: "https://feedipedia.org/node/12751", table: "Feedipedia, « Wheat bran »", dm: 87.0, cp: 17.3, cf: 10.4, ee: 3.9, ca: 1.4, p: 11.1, lys: 4.0, met: 1.5, meRum: 11.0, mePig: 10.2, amenBroiler: 7.4, deRabbit: 11.9 },
  { name: "Son de riz", group: "son", url: "https://feedipedia.review.fao.org/node/11636", table: "Feedipedia, « Rice bran, fibre 4-11% »", dm: 90.1, cp: 14.8, cf: 8.6, ee: 17.2, ca: 0.7, p: 17.0, lys: 4.7, met: 2.2, meRum: 13.1, mePig: 15.6, amenBroiler: 12.7, deRabbit: 12.1 },
  { name: "Tourteau de soja", group: "tourteau", url: "https://feedipedia.org/node/26068", table: "Feedipedia, « Soybean meal, type 48 and similar »", dm: 88, cp: 52.6, cf: 6.8, ee: 1.8, ca: 3.8, p: 7.1, lys: 6.2, met: 1.4, meRum: 13.3, mePig: 15.3, amenBroiler: 10.7, deRabbit: 16.4 },
  { name: "Tourteau d'arachide", group: "tourteau", url: "https://feedipedia.review.fao.org/node/12159", table: "Feedipedia, « Peanut meal, oil > 5% »", dm: 92.3, cp: 49.1, cf: 7.0, ee: 9.8, ca: 1.2, p: 6.3, lys: 3.5, met: 1.0, meRum: 14.0, mePig: 16.0, amenBroiler: 11.7 },
  { name: "Tourteau de coton", group: "tourteau", url: "https://feedipedia.review.fao.org/node/16275", table: "Feedipedia, « Cottonseed meal, high fibre, low oil »", dm: 90.2, cp: 40.0, cf: 19.7, ee: 3.1, ca: 2.9, p: 12.2, lys: 4.0, met: 1.4, meRum: 10.2, mePig: 10.8 },
  { name: "Tourteau de palmiste", group: "tourteau", url: "https://feedipedia.review.fao.org/node/12420", table: "Feedipedia, « Palm kernel meal, mechanical extraction »", dm: 91.2, cp: 16.7, cf: 19.8, ee: 9.2, ca: 2.8, p: 6.0, lys: 2.9, met: 1.8, meRum: 11.6, mePig: 7.8, amenBroiler: 11.1 },
  { name: "Fanes d'arachide", group: "fourrage", url: "https://feedipedia.org/node/12167", table: "Feedipedia, « Peanut crop residues, dry »", dm: 91.2, cp: 11.1, cf: 33.7, ee: 1.7, ca: 11.0, p: 1.5, lys: 4.5, met: 1.2, meRum: 7.9 },
  { name: "Farine de poisson", group: "animal", url: "https://feedipedia.review.fao.org/node/11686", table: "Feedipedia, « Fish meal, low protein »", dm: 92.5, cp: 48.4, ee: 10.3, ca: 79.3, p: 39.8, lys: 7.0, met: 2.6, amenBroiler: 12.0 },
  // v116 : relevé le 25/12/2026
  { name: "Son de maïs", group: "son", url: "https://feedipedia.org/node/12280", table: "Feedipedia, « Maize bran »", dm: 88.7, cp: 11.9, cf: 12.3, ee: 4.6, ca: 4.7, p: 3.4, lys: 4.2, met: 1.8, meRum: 11.0, mePig: 9.7, amenBroiler: 8.8 },
  { name: "Soja, graine entière", group: "tourteau", url: "https://feedipedia.org/node/12625", table: "Feedipedia, « Soybeans (all) »", dm: 88.7, cp: 39.6, cf: 6.2, ee: 21.4, ca: 3.2, p: 6.1, lys: 6.2, met: 1.4, meRum: 15.3, mePig: 19.3, amenBroiler: 17.1, deRabbit: 19.8, note: "La table réunit graines crues et traitées. Graine crue : à cuire ou toaster avant de la donner aux volailles, porcs et lapins." },
  { name: "Épluchures de manioc séchées", group: "autre", url: "https://feedipedia.review.fao.org/node/12805", table: "Feedipedia, « Cassava peels, dry »", dm: 87.4, cp: 5.2, cf: 14.0, ee: 1.4, ca: 4.5, p: 0.8, lys: 2.3, met: 0.6, note: "Fraîches, elles contiennent des composés libérant du cyanure et se gâtent vite : bien sécher avant usage." },
  { name: "Drêche de brasserie fraîche", group: "autre", url: "https://feedipedia.review.fao.org/node/11895", table: "Feedipedia, « Brewers grains, fresh »", dm: 24.9, cp: 25.9, cf: 16.4, ee: 7.0, ca: 3.0, p: 5.8, meRum: 10.0, mePig: 10.1 },
  { name: "Foin de luzerne", group: "fourrage", url: "https://feedipedia.review.fao.org/node/11743", table: "Feedipedia, « Alfalfa hay »", dm: 89.4, cp: 18.2, cf: 28.9, ee: 2.1, ca: 16.8, p: 2.6, lys: 4.3, met: 1.3, meRum: 8.4, deRabbit: 8.3 },
  { name: "Foin d'herbe de Guinée (Panicum)", group: "fourrage", url: "https://feedipedia.review.fao.org/node/11522", table: "Feedipedia, « Guinea grass, hay »", dm: 89.8, cp: 9.1, cf: 36.7, ee: 1.6, ca: 4.6, p: 3.0, meRum: 7.7 },
  { name: "Herbe de Guinée fraîche (Panicum)", group: "fourrage", url: "https://feedipedia.org/node/11521", table: "Feedipedia, « Guinea grass, aerial part, fresh »", dm: 22.7, cp: 11.2, cf: 37.3, ee: 1.8, ca: 4.9, p: 2.4, lys: 5.6, met: 2.1, meRum: 8.0 },
  { name: "Feuilles de moringa séchées", group: "fourrage", url: "https://feedipedia.review.fao.org/node/19833", table: "Feedipedia, « Moringa, leaves, dried »", dm: 91.2, cp: 26.8, cf: 12.2, ee: 6.4, ca: 25.6, p: 3.3, lys: 5.0, met: 1.5, meRum: 11.6 },
];

const r1 = (x: number) => Math.round(x * 10) / 10;
const r2 = (x: number) => Math.round(x * 100) / 100;

/** Valeurs ramenées au brut (ce que l'éleveur pèse), prêtes pour la formulation. */
export function referenceFeed(r: RawFeed): Partial<FeedIngredient> & { name: string; group: FeedIngredient["group"] } {
  const k = r.dm / 100;
  return {
    name: r.name,
    group: r.group,
    dm: r.dm,
    pb: r1(r.cp * k),
    cb: r.cf !== undefined ? r1(r.cf * k) : undefined,
    fat: r.ee !== undefined ? r1(r.ee * k) : undefined,
    ca: r.ca !== undefined ? r2((r.ca / 10) * k) : undefined,
    p: r.p !== undefined ? r2((r.p / 10) * k) : undefined,
    lys: r.lys !== undefined ? r2((r.lys / 100) * r.cp * k) : undefined,
    met: r.met !== undefined ? r2((r.met / 100) * r.cp * k) : undefined,
    emVol: r.amenBroiler !== undefined ? Math.round(r.amenBroiler * MJ * k) : undefined,
    emPorc: r.mePig !== undefined ? Math.round(r.mePig * MJ * k) : undefined,
    edLapin: r.deRabbit !== undefined ? Math.round(r.deRabbit * MJ * k) : undefined,
    source: r.table,
    sourceUrl: r.url,
    ...(r.note ? { note: r.note } : {}),
  };
}

export const REFERENCE_FEEDS = FEEDIPEDIA_ON ? REFERENCE_RAW.map(referenceFeed) : [];

/* ---------------- Besoins publiés ---------------- */

/**
 * Lapin : composition recommandée de l'aliment (élevage intensif, aliment à 89 % de MS).
 * Lebas et al., « The rabbit: husbandry, health and production », FAO, tableau 21.
 */
export const RABBIT_SOURCE = { label: "Lebas et al., « The rabbit: husbandry, health and production », FAO, tableau 21", url: "https://www.fao.org/4/X5082E/X5082E06.htm" };
export interface RabbitTarget { key: string; label: string; pb: number; cbMin: number; ed: number; fat: number; ca: number; p: number; na?: number; lys?: number; metCys?: number }
export const RABBIT_TARGETS: RabbitTarget[] = [
  { key: "lapin_croissance", label: "Lapin en croissance (4 à 12 semaines)", pb: 16, cbMin: 14, ed: 2500, fat: 3, ca: 0.4, p: 0.3, na: 0.3, lys: 0.65, metCys: 0.6 },
  { key: "lapine_allaitante", label: "Lapine allaitante et ses petits", pb: 18, cbMin: 12, ed: 2600, fat: 3, ca: 1.1, p: 0.8, na: 0.3, lys: 0.75, metCys: 0.6 },
  { key: "lapine_gestante", label: "Lapine gestante, non allaitante", pb: 16, cbMin: 14, ed: 2500, fat: 3, ca: 0.8, p: 0.5, na: 0.3 },
  { key: "lapin_entretien", label: "Lapin adulte au repos (mâle, lapin de compagnie)", pb: 13, cbMin: 15, ed: 2200, fat: 3, ca: 0.4, p: 0.3 },
  { key: "lapin_mixte", label: "Aliment unique : maternité et engraissement", pb: 17, cbMin: 14, ed: 2500, fat: 3, ca: 1.1, p: 0.8, na: 0.3, lys: 0.7, metCys: 0.6 },
];

/**
 * Cheval : besoins d'entretien et d'effort, d'après le NRC (Nutrient Requirements of Horses, 2007),
 * repris par le Merck Veterinary Manual (« Nutritional requirements of horses and other equids », 2026).
 */
export const HORSE_SOURCE = { label: "NRC 2007, repris par le Merck Veterinary Manual (Nutritional requirements of horses and other equids)", url: "https://www.merckvetmanual.com/management-and-nutrition/nutrition-horses/nutritional-requirements-of-horses-and-other-equids?mredirectid=651" };
export const HORSE_ACTIVITY = {
  repos: { label: "Au repos (entretien)", factor: 1, base: 0.0333 },
  leger: { label: "Travail léger (promenade, loisir)", factor: 1.2, base: 0.0333 },
  moyen: { label: "Travail moyen (instruction, concours)", factor: 1.4, base: 0.0333 },
  intense: { label: "Travail intense (travail au ranch, endurance)", factor: 1.6, base: 0.0333 },
} as const;
export type HorseActivity = keyof typeof HORSE_ACTIVITY;

export function horseNeeds(weightKg: number, activity: HorseActivity) {
  const a = HORSE_ACTIVITY[activity];
  return {
    /** Énergie digestible, Mcal par jour. */
    deMcal: Math.round(a.base * weightKg * a.factor * 10) / 10,
    /** Fourrage : au moins 1,5 à 2 % du poids en matière sèche par jour ; ingestion maximale habituelle 2 à 2,5 %. */
    forageDmMin: Math.round(weightKg * 0.015 * 10) / 10,
    forageDmGood: Math.round(weightKg * 0.02 * 10) / 10,
    dmMax: Math.round(weightKg * 0.025 * 10) / 10,
    /** Calcium et phosphore à l'entretien, au prorata du cheval de 500 kg (20 g et 14 g). */
    caG: Math.round((weightKg / 500) * 20),
    pG: Math.round((weightKg / 500) * 14),
    /** Eau : minimum 5 L pour 100 kg au repos, au frais ; foin sec seul ou chaleur : beaucoup plus. */
    waterMinL: Math.round((weightKg / 100) * 5),
  };
}

/* ---------------- Eau de boisson ---------------- */

export const WATER_SOURCE = { label: "DAERA (Irlande du Nord), « General advice on water requirements » ; Merck Veterinary Manual pour le cheval", url: "https://www.daera-ni.gov.uk/node/1958" };
/** Repères d'eau de boisson par jour (litres), à relever par temps chaud. */
export const WATER_GUIDE: { species: string; category: string; min: number; max: number; per?: string }[] = [
  { species: "Porcin", category: "Truie allaitante", min: 18, max: 23 },
  { species: "Porcin", category: "Truie gestante, verrat", min: 13, max: 18 },
  { species: "Porcin", category: "Porc à l'engrais", min: 3, max: 10 },
  { species: "Porcin", category: "Porcelet sevré", min: 1, max: 3 },
  { species: "Volaille", category: "Poulets de chair, 1 à 4 semaines", min: 50, max: 250, per: "pour 1 000 sujets" },
  { species: "Volaille", category: "Poulets de chair, 5 à 8 semaines", min: 345, max: 470, per: "pour 1 000 sujets" },
  { species: "Volaille", category: "Pondeuses", min: 180, max: 320, per: "pour 1 000 sujets" },
  { species: "Volaille", category: "Poulettes", min: 30, max: 180, per: "pour 1 000 sujets" },
  { species: "Ovin", category: "Brebis suitée", min: 9, max: 10.5 },
  { species: "Ovin", category: "Brebis gestante, bélier", min: 4, max: 6.5 },
  { species: "Bovin", category: "Vache avec veau", min: 50, max: 50 },
  { species: "Bovin", category: "Vache laitière en lactation", min: 68, max: 155 },
  { species: "Bovin", category: "Génisse d'un an", min: 24, max: 36 },
  { species: "Équidé", category: "Cheval de 500 kg, peu de travail", min: 21, max: 29 },
];

export const FEED_TABLE_NOTE = "Valeurs publiées, ramenées au brut : la composition d'un lot réel varie. À valider, et à remplacer par l'analyse du lot quand elle existe.";
