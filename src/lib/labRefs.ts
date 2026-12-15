// Référentiel hématologie et biochimie par espèce, avec conversion d'unités et pistes d'interprétation.
// Valeurs indicatives, à valider : chaque laboratoire et chaque automate a ses propres intervalles,
// qui priment toujours (les saisir sur la fiche de résultats si le labo les donne).
//
// Sources (consultées le 14/12/2026) :
//  - Chien, chat, bovin, cheval, porc, mouton, chèvre : Animal Health Laboratory, University of Guelph,
//    « Hematology reference intervals » et « Biochemistry reference intervals » (intervalles publiés pour l'interprétation clinique).
//  - Lapin : Gallego M. Laboratory reference intervals … in healthy pet rabbits. Open Vet J 2017;7(3):203-207.
//  - Poule pondeuse : Cummings A, Cray C, Montiani-Ferreira F, Hess L. Reference intervals and seasonal variation in clinical
//    pathology parameters of backyard laying hens. J Avian Med Surg 2025;39(3):121-131 (intervalles « été », saison chaude).
// Conversions d'unités : facteurs usuels de chimie clinique (unités SI ↔ conventionnelles).

export type LabSection = "hemato" | "biochimie";
export type LabSpecies = "Chien" | "Chat" | "Bovin" | "Ovin" | "Caprin" | "Porcin" | "Équidé" | "Lapin" | "Volaille";

export const LAB_SPECIES: LabSpecies[] = ["Chien", "Chat", "Lapin", "Bovin", "Ovin", "Caprin", "Porcin", "Équidé", "Volaille"];

export const LAB_SPECIES_LABEL: Record<LabSpecies, string> = {
  Chien: "Chien",
  Chat: "Chat",
  Lapin: "Lapin",
  Bovin: "Bovin (grand ruminant)",
  Ovin: "Mouton (petit ruminant)",
  Caprin: "Chèvre (petit ruminant)",
  Porcin: "Porc",
  Équidé: "Cheval",
  Volaille: "Poule (volaille)",
};

export const LAB_SOURCES: Record<string, string> = {
  guelph: "Animal Health Laboratory, University of Guelph — intervalles de référence hématologie et biochimie (adultes).",
  gallego: "Gallego M. Open Veterinary Journal 2017;7(3):203-207 — lapins de compagnie en bonne santé.",
  cummings: "Cummings A et coll. Journal of Avian Medicine and Surgery 2025;39(3):121-131 — poules pondeuses, saison chaude ; intervalles préliminaires.",
};
export const SPECIES_SOURCE: Record<LabSpecies, keyof typeof LAB_SOURCES> = {
  Chien: "guelph", Chat: "guelph", Bovin: "guelph", Ovin: "guelph", Caprin: "guelph", Porcin: "guelph", Équidé: "guelph", Lapin: "gallego", Volaille: "cummings",
};

/** Paramètre : unité de référence et unités de saisie acceptées (facteur vers l'unité de référence). */
export interface LabParam {
  key: string;
  label: string;
  short: string;
  section: LabSection;
  unit: string;
  /** Autres unités possibles sur un bulletin : valeur × facteur = valeur dans l'unité de référence. */
  alt?: { unit: string; factor: number }[];
  /** Formule leucocytaire : peut être saisie en % (convertie avec le total des leucocytes). */
  differential?: boolean;
  decimals?: number;
}

export const LAB_PARAMS: LabParam[] = [
  // Hématologie
  { key: "ht", label: "Hématocrite", short: "Ht", section: "hemato", unit: "%", alt: [{ unit: "L/L", factor: 100 }], decimals: 1 },
  { key: "hb", label: "Hémoglobine", short: "Hb", section: "hemato", unit: "g/dL", alt: [{ unit: "g/L", factor: 0.1 }], decimals: 1 },
  { key: "gr", label: "Globules rouges", short: "GR", section: "hemato", unit: "×10¹²/L", alt: [{ unit: "×10⁶/µL", factor: 1 }, { unit: "M/mm³", factor: 1 }], decimals: 2 },
  { key: "vgm", label: "VGM (volume globulaire moyen)", short: "VGM", section: "hemato", unit: "fL", alt: [{ unit: "µm³", factor: 1 }] },
  { key: "tcmh", label: "TCMH (teneur corpusculaire moyenne en Hb)", short: "TCMH", section: "hemato", unit: "pg", decimals: 1 },
  { key: "ccmh", label: "CCMH (concentration corpusculaire moyenne en Hb)", short: "CCMH", section: "hemato", unit: "g/dL", alt: [{ unit: "g/L", factor: 0.1 }, { unit: "%", factor: 1 }], decimals: 1 },
  { key: "plaq", label: "Plaquettes", short: "Plaq.", section: "hemato", unit: "×10⁹/L", alt: [{ unit: "×10³/µL", factor: 1 }, { unit: "/mm³", factor: 0.001 }] },
  { key: "gb", label: "Globules blancs (leucocytes)", short: "GB", section: "hemato", unit: "×10⁹/L", alt: [{ unit: "×10³/µL", factor: 1 }, { unit: "/mm³", factor: 0.001 }], decimals: 1 },
  { key: "neut", label: "Neutrophiles (hétérophiles : lapin, oiseaux)", short: "PNN", section: "hemato", unit: "×10⁹/L", alt: [{ unit: "×10³/µL", factor: 1 }], differential: true, decimals: 2 },
  { key: "band", label: "Neutrophiles non segmentés", short: "Non seg.", section: "hemato", unit: "×10⁹/L", alt: [{ unit: "×10³/µL", factor: 1 }], differential: true, decimals: 2 },
  { key: "lymph", label: "Lymphocytes", short: "Lymph.", section: "hemato", unit: "×10⁹/L", alt: [{ unit: "×10³/µL", factor: 1 }], differential: true, decimals: 2 },
  { key: "mono", label: "Monocytes", short: "Mono.", section: "hemato", unit: "×10⁹/L", alt: [{ unit: "×10³/µL", factor: 1 }], differential: true, decimals: 2 },
  { key: "eos", label: "Éosinophiles", short: "Éos.", section: "hemato", unit: "×10⁹/L", alt: [{ unit: "×10³/µL", factor: 1 }], differential: true, decimals: 2 },
  { key: "baso", label: "Basophiles", short: "Baso.", section: "hemato", unit: "×10⁹/L", alt: [{ unit: "×10³/µL", factor: 1 }], differential: true, decimals: 2 },
  { key: "pp", label: "Protéines plasmatiques (réfractomètre)", short: "PP", section: "hemato", unit: "g/L", alt: [{ unit: "g/dL", factor: 10 }] },
  // Biochimie
  { key: "pt", label: "Protéines totales", short: "PT", section: "biochimie", unit: "g/L", alt: [{ unit: "g/dL", factor: 10 }] },
  { key: "alb", label: "Albumine", short: "Alb.", section: "biochimie", unit: "g/L", alt: [{ unit: "g/dL", factor: 10 }] },
  { key: "glob", label: "Globulines", short: "Glob.", section: "biochimie", unit: "g/L", alt: [{ unit: "g/dL", factor: 10 }] },
  { key: "ag", label: "Rapport albumine/globulines", short: "A/G", section: "biochimie", unit: "", decimals: 2 },
  { key: "glu", label: "Glucose", short: "Glu.", section: "biochimie", unit: "mmol/L", alt: [{ unit: "g/L", factor: 5.551 }, { unit: "mg/dL", factor: 0.0555 }], decimals: 2 },
  { key: "uree", label: "Urée", short: "Urée", section: "biochimie", unit: "mmol/L", alt: [{ unit: "g/L", factor: 16.65 }, { unit: "mg/dL (urée)", factor: 0.1665 }, { unit: "mg/dL (BUN)", factor: 0.357 }], decimals: 1 },
  { key: "crea", label: "Créatinine", short: "Créat.", section: "biochimie", unit: "µmol/L", alt: [{ unit: "mg/L", factor: 8.84 }, { unit: "mg/dL", factor: 88.4 }] },
  { key: "na", label: "Sodium", short: "Na", section: "biochimie", unit: "mmol/L", alt: [{ unit: "mEq/L", factor: 1 }] },
  { key: "k", label: "Potassium", short: "K", section: "biochimie", unit: "mmol/L", alt: [{ unit: "mEq/L", factor: 1 }], decimals: 1 },
  { key: "cl", label: "Chlorures", short: "Cl", section: "biochimie", unit: "mmol/L", alt: [{ unit: "mEq/L", factor: 1 }] },
  { key: "bicar", label: "Bicarbonates (CO₂ total)", short: "HCO₃", section: "biochimie", unit: "mmol/L", alt: [{ unit: "mEq/L", factor: 1 }] },
  { key: "ca", label: "Calcium total", short: "Ca", section: "biochimie", unit: "mmol/L", alt: [{ unit: "mg/L", factor: 0.02495 }, { unit: "mg/dL", factor: 0.2495 }], decimals: 2 },
  { key: "p", label: "Phosphore", short: "P", section: "biochimie", unit: "mmol/L", alt: [{ unit: "mg/L", factor: 0.03229 }, { unit: "mg/dL", factor: 0.3229 }], decimals: 2 },
  { key: "mg", label: "Magnésium", short: "Mg", section: "biochimie", unit: "mmol/L", alt: [{ unit: "mg/L", factor: 0.04114 }, { unit: "mg/dL", factor: 0.4114 }], decimals: 2 },
  { key: "chol", label: "Cholestérol", short: "Chol.", section: "biochimie", unit: "mmol/L", alt: [{ unit: "g/L", factor: 2.586 }, { unit: "mg/dL", factor: 0.02586 }], decimals: 2 },
  { key: "tg", label: "Triglycérides", short: "TG", section: "biochimie", unit: "mmol/L", alt: [{ unit: "g/L", factor: 1.129 }, { unit: "mg/dL", factor: 0.01129 }], decimals: 2 },
  { key: "bili", label: "Bilirubine totale", short: "Bili.", section: "biochimie", unit: "µmol/L", alt: [{ unit: "mg/L", factor: 1.71 }, { unit: "mg/dL", factor: 17.1 }], decimals: 1 },
  { key: "pal", label: "Phosphatases alcalines (PAL)", short: "PAL", section: "biochimie", unit: "U/L", alt: [{ unit: "UI/L", factor: 1 }] },
  { key: "ggt", label: "GGT (gamma-glutamyl transférase)", short: "GGT", section: "biochimie", unit: "U/L", alt: [{ unit: "UI/L", factor: 1 }] },
  { key: "alat", label: "ALAT (ALT, GPT)", short: "ALAT", section: "biochimie", unit: "U/L", alt: [{ unit: "UI/L", factor: 1 }] },
  { key: "asat", label: "ASAT (AST, GOT)", short: "ASAT", section: "biochimie", unit: "U/L", alt: [{ unit: "UI/L", factor: 1 }] },
  { key: "ck", label: "CK (créatine kinase)", short: "CK", section: "biochimie", unit: "U/L", alt: [{ unit: "UI/L", factor: 1 }] },
  { key: "gldh", label: "GLDH (glutamate déshydrogénase)", short: "GLDH", section: "biochimie", unit: "U/L", alt: [{ unit: "UI/L", factor: 1 }] },
  { key: "amyl", label: "Amylase", short: "Amyl.", section: "biochimie", unit: "U/L", alt: [{ unit: "UI/L", factor: 1 }] },
  { key: "lip", label: "Lipase", short: "Lip.", section: "biochimie", unit: "U/L", alt: [{ unit: "UI/L", factor: 1 }] },
  { key: "ab", label: "Acides biliaires", short: "AB", section: "biochimie", unit: "µmol/L" },
  { key: "au", label: "Acide urique (oiseaux)", short: "AU", section: "biochimie", unit: "µmol/L", alt: [{ unit: "mg/L", factor: 5.948 }, { unit: "mg/dL", factor: 59.48 }] },
  { key: "bhb", label: "β-hydroxybutyrate (BHB)", short: "BHB", section: "biochimie", unit: "µmol/L", alt: [{ unit: "mmol/L", factor: 1000 }] },
  { key: "agne", label: "Acides gras non estérifiés (AGNE)", short: "AGNE", section: "biochimie", unit: "mmol/L", decimals: 2 },
  { key: "fer", label: "Fer sérique", short: "Fer", section: "biochimie", unit: "µmol/L", alt: [{ unit: "µg/dL", factor: 0.179 }] },
];

export const paramOf = (key: string) => LAB_PARAMS.find((p) => p.key === key);

type R = [number, number];
/** Intervalles de référence dans l'unité de référence de chaque paramètre. Une case absente = pas d'intervalle publié retenu. */
export const LAB_REFS: Record<LabSpecies, Partial<Record<string, R>>> = {
  Chien: {
    ht: [39, 56], hb: [13.3, 19.7], gr: [5.8, 8.5], vgm: [66, 75], tcmh: [21, 25], ccmh: [32.1, 36], plaq: [117, 418], gb: [4.9, 15.4],
    neut: [2.9, 10.6], band: [0, 0.3], lymph: [0.8, 5.1], mono: [0, 1.1], eos: [0, 1.3], baso: [0, 0.1], pp: [55, 75],
    pt: [55, 74], alb: [29, 43], glob: [21, 42], ag: [0.7, 1.8], glu: [3.3, 7.3], uree: [3.5, 9], crea: [20, 150],
    na: [140, 154], k: [3.8, 5.4], cl: [104, 119], bicar: [15, 25], ca: [2.5, 3], p: [0.9, 1.85], mg: [0.7, 1],
    chol: [3.6, 10.2], tg: [0.2, 1.3], bili: [0, 4], pal: [22, 143], ggt: [0, 7], alat: [19, 107], ck: [40, 255],
    amyl: [299, 947], lip: [25, 353], ab: [0, 6], fer: [23, 38],
  },
  Chat: {
    ht: [28, 49], hb: [9.3, 15.3], gr: [6.2, 10.6], vgm: [39, 52], tcmh: [13, 17], ccmh: [31.7, 35], plaq: [93, 514], gb: [4.2, 13],
    neut: [2.1, 8.3], band: [0, 0.3], lymph: [1.1, 8.1], mono: [0, 0.5], eos: [0, 1.6], baso: [0, 0.26], pp: [60, 80],
    pt: [60, 82], alb: [30, 44], glob: [23, 42], ag: [0.7, 1.4], glu: [4.4, 7.7], uree: [6, 12], crea: [50, 190],
    na: [147, 157], k: [3.6, 5.2], cl: [114, 123], bicar: [14, 21], ca: [2.22, 2.78], p: [0.8, 2.29], mg: [0.8, 1.1],
    chol: [2, 12], bili: [0, 4], pal: [12, 60], ggt: [0, 6], alat: [31, 105], ck: [94, 449], amyl: [482, 1145], lip: [12, 32], ab: [0, 3], fer: [11, 27],
  },
  Bovin: {
    ht: [21, 30], hb: [8.4, 12], gr: [4.9, 7.5], vgm: [36, 50], tcmh: [14, 19], ccmh: [38, 43.1], plaq: [160, 650], gb: [5.05, 13.3],
    neut: [1.7, 6], band: [0, 0.2], lymph: [1.8, 8.1], mono: [0.1, 0.7], eos: [0, 1.2], baso: [0, 0.2], pp: [60, 80],
    pt: [66, 86], alb: [30, 42], glob: [30, 53], ag: [0.6, 1.3], glu: [2.5, 4.3], uree: [3, 8], crea: [34, 88],
    na: [132, 145], k: [3.9, 5.6], cl: [90, 113], bicar: [17, 26], ca: [2.1, 2.8], p: [1.47, 2.63], mg: [0.82, 1.3],
    chol: [1.73, 7.73], bili: [0, 5], pal: [25, 127], ggt: [11, 51], asat: [44, 153], ck: [44, 211], gldh: [3, 45],
    agne: [0.1, 0.4], bhb: [324, 1296], fer: [14, 37],
  },
  Ovin: {
    ht: [26, 41], hb: [9.9, 15.1], gr: [8.5, 13.8], vgm: [26, 35], tcmh: [10, 13], ccmh: [34, 40.2], plaq: [114, 709], gb: [4, 9.3],
    neut: [0.7, 4], band: [0, 0], lymph: [1.7, 5.2], mono: [0, 0.5], eos: [0, 1.1], baso: [0, 0.1], pp: [65, 84],
    pt: [65, 90], alb: [29, 47], glob: [26, 52], glu: [2.6, 4.4], uree: [3.4, 12], crea: [28, 100],
    na: [143, 153], k: [4, 5.5], cl: [102, 113], ca: [2.43, 2.91], p: [1.1, 2.54], mg: [0.89, 1.28],
    chol: [1.13, 2.57], bili: [0, 2], pal: [0, 247], ggt: [24, 79], asat: [64, 158], ck: [23, 313], gldh: [0, 25],
    agne: [0, 0.3], bhb: [185, 605],
  },
  Caprin: {
    ht: [25, 40], hb: [6.7, 13.2], gr: [10.8, 20.2], vgm: [15, 25], tcmh: [5, 9], plaq: [100, 600], gb: [4, 17.4],
    neut: [1.8, 9.6], band: [0, 0.2], lymph: [1, 8.8], mono: [0.1, 0.8], eos: [0, 0.5], baso: [0, 0.3], pp: [65, 89],
    pt: [62, 85], alb: [28, 43], glob: [27, 49], ag: [0.6, 1.3], glu: [2.1, 3.7], uree: [4.1, 13.4], crea: [21, 62],
    na: [137, 151], k: [3.8, 5.5], cl: [96, 112], ca: [1.8, 2.8], p: [1.28, 2.85], mg: [0.8, 1.3],
    chol: [1, 5], pal: [0, 378], ggt: [25, 89], asat: [20, 160], ck: [44, 244], gldh: [0, 56], agne: [0, 0.4], bhb: [182, 666],
  },
  Porcin: {
    ht: [32, 50], hb: [9.9, 15.8], gr: [5, 8.2], vgm: [51, 68], tcmh: [17, 22], ccmh: [30, 34.1], plaq: [325, 700], gb: [11, 22],
    neut: [4, 9.5], band: [0, 0.6], lymph: [6, 12.6], mono: [0.3, 2.2], eos: [0, 2.2], baso: [0, 0.3], pp: [50, 80],
    pt: [61, 81], alb: [27, 39], glob: [34, 43], ag: [0.5, 1.2], glu: [3.6, 5.3], uree: [3, 8.5], crea: [90, 240],
    na: [140, 150], k: [4.7, 7.1], cl: [99, 105], ca: [1.8, 2.9], p: [1.6, 3.4], mg: [0.8, 1.6],
    chol: [2, 5], bili: [0, 8], pal: [0, 500], ggt: [10, 400], ck: [0, 800],
  },
  Équidé: {
    ht: [28, 44], hb: [11.2, 16.9], gr: [6.9, 10.7], vgm: [42, 53], tcmh: [14, 18], ccmh: [32.8, 36.4], plaq: [83, 270], gb: [5.1, 11],
    neut: [2.8, 7.7], band: [0, 0.2], lymph: [1.3, 4.7], mono: [0.1, 0.8], eos: [0, 0.7], baso: [0, 0.1], pp: [57, 75],
    pt: [58, 75], alb: [30, 37], glob: [26, 41], ag: [0.8, 1.3], glu: [3.7, 6.7], uree: [4.2, 8.9], crea: [80, 130],
    na: [136, 144], k: [3.1, 4.3], cl: [95, 104], bicar: [25, 36], ca: [2.75, 3.35], p: [0.73, 1.71], mg: [0.6, 1],
    chol: [1.7, 2.7], bili: [21, 57], pal: [119, 329], ggt: [7, 54], asat: [259, 595], ck: [108, 430], gldh: [1, 7], fer: [20, 45],
  },
  Lapin: {
    ht: [33, 46], hb: [10.1, 15.1], gr: [4.6, 7.4], vgm: [59.5, 69.3], tcmh: [18.5, 24.5], ccmh: [29.3, 37.9], plaq: [134, 567], gb: [4.1, 10.8],
    pt: [60, 76], alb: [31, 43], glob: [21, 37], glu: [6.22, 12.82], na: [139, 149], k: [3.8, 6.1], cl: [96, 113],
    chol: [0.16, 1.68], tg: [0.25, 2.12], bili: [0, 6.84], pal: [42, 120], ggt: [8, 21], alat: [19, 68], asat: [6, 38], ck: [93, 473], amyl: [82, 343],
  },
  Volaille: {
    ht: [24.9, 51.8], gb: [0.6, 28.6], neut: [0, 7.4], lymph: [0, 22.5], mono: [0, 1.9], eos: [0, 1.1], baso: [0, 1],
    pt: [34, 68], alb: [13.4, 21.8], ag: [0.35, 1.14], glu: [9.99, 14.76], ca: [0.87, 5.51], p: [0.71, 2.49], au: [155, 541],
    asat: [65, 512], ck: [331, 2891], ab: [4.1, 154.4],
  },
};

/** Espèce d'un patient (libellés de la fiche) vers l'espèce du référentiel. */
export function labSpecies(species?: string): LabSpecies | null {
  const s = (species ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  if (!s) return null;
  if (s.startsWith("chien")) return "Chien";
  if (s.startsWith("chat")) return "Chat";
  if (s.startsWith("lapin")) return "Lapin";
  if (s.startsWith("bovin") || s.includes("vache") || s.includes("zebu")) return "Bovin";
  if (s.startsWith("ovin") || s.includes("mouton") || s.includes("brebis")) return "Ovin";
  if (s.startsWith("caprin") || s.includes("chevre") || s.includes("bouc")) return "Caprin";
  if (s.startsWith("porc") || s.includes("truie")) return "Porcin";
  if (s.startsWith("equid") || s.includes("cheval") || s.includes("jument") || s.includes("ane")) return "Équidé";
  if (s.startsWith("volaille") || s.includes("poule") || s.includes("poulet") || s.includes("pintade") || s.includes("canard")) return "Volaille";
  return null;
}

export const fmtLab = (v: number, decimals = 0) => v.toLocaleString("fr-FR", { maximumFractionDigits: decimals, minimumFractionDigits: 0 });
export const refText = (key: string, r?: R) => {
  if (!r) return "—";
  const d = paramOf(key)?.decimals ?? 0;
  return `${fmtLab(r[0], d)} – ${fmtLab(r[1], d)}`;
};

/** Une valeur saisie : nombre et unité choisie (vide = unité de référence). */
export interface LabEntry { value: number; unit?: string }

/** Ramène une saisie à l'unité de référence. `gb` sert aux % de la formule leucocytaire. */
export function toRefUnit(key: string, e: LabEntry, gb?: number): number | null {
  const p = paramOf(key);
  if (!p || !Number.isFinite(e.value)) return null;
  if (!e.unit || e.unit === p.unit) return e.value;
  if (e.unit === "%" && p.differential) return gb != null && Number.isFinite(gb) ? (e.value * gb) / 100 : null;
  const a = p.alt?.find((x) => x.unit === e.unit);
  return a ? e.value * a.factor : null;
}

export type LabFlag = "bas" | "normal" | "haut" | "sans_reference";
export interface LabReading { key: string; label: string; value: number; ref?: R; flag: LabFlag; unit: string }

/** Compare chaque valeur aux intervalles (ceux du labo s'ils sont fournis, sinon le référentiel). */
export function readLab(species: LabSpecies | null, values: Record<string, LabEntry>, labRefs?: Record<string, R>): LabReading[] {
  const gbEntry = values.gb;
  const gb = gbEntry ? toRefUnit("gb", gbEntry) ?? undefined : undefined;
  const out: LabReading[] = [];
  for (const p of LAB_PARAMS) {
    const e = values[p.key];
    if (!e || !Number.isFinite(e.value)) continue;
    const v = toRefUnit(p.key, e, gb);
    if (v == null) continue;
    const ref = labRefs?.[p.key] ?? (species ? LAB_REFS[species][p.key] : undefined);
    const flag: LabFlag = !ref ? "sans_reference" : v < ref[0] ? "bas" : v > ref[1] ? "haut" : "normal";
    out.push({ key: p.key, label: p.label, value: v, ref, flag, unit: p.unit });
  }
  return out;
}

/** Pistes d'interprétation (indicatives, à valider par le vétérinaire). */
export function interpretLab(species: LabSpecies | null, readings: LabReading[]): string[] {
  const f = (k: string) => readings.find((r) => r.key === k)?.flag;
  const hi = (k: string) => f(k) === "haut";
  const lo = (k: string) => f(k) === "bas";
  const ok = (k: string) => f(k) === "normal";
  const rum = species === "Bovin" || species === "Ovin" || species === "Caprin";
  const out: string[] = [];
  // Globules rouges
  if (lo("ht") || lo("hb") || lo("gr")) {
    let t = "Anémie";
    if (hi("vgm") || lo("ccmh")) t += " macrocytaire et/ou hypochrome : évoque une anémie régénérative (hémorragie, hémolyse : hémoparasites, intoxication) ; confirmer par les réticulocytes ou le frottis";
    else if (lo("vgm")) t += " microcytaire : penser à une carence en fer (pertes de sang chroniques, parasites hématophages : tiques, puces, strongles, ankylostomes)";
    else t += " : préciser si elle est régénérative (réticulocytes, frottis) ; non régénérative : maladie chronique, rein, moelle";
    out.push(t + ".");
  }
  if ((hi("ht") || hi("hb")) && (hi("pt") || hi("pp") || hi("alb"))) out.push("Hématocrite et protéines élevés ensemble : hémoconcentration probable (déshydratation).");
  else if (hi("ht")) out.push("Hématocrite élevé : déshydratation, excitation (contraction splénique) ; polyglobulie vraie plus rare.");
  // Leucocytes
  if (hi("gb") || hi("neut")) {
    if (lo("lymph") && (lo("eos") || ok("eos"))) out.push("Neutrophilie avec lymphopénie : leucogramme de stress (douleur, corticoïdes, maladie) ou inflammation.");
    else out.push("Leucocytose neutrophilique : inflammation ou infection (bactérienne surtout) ; chercher le foyer.");
  }
  if (hi("band")) out.push("Neutrophiles non segmentés augmentés : virage à gauche, inflammation aiguë marquée.");
  if (lo("gb") || lo("neut")) out.push(`Leucopénie ou neutropénie : consommation (infection sévère, sepsis), atteinte de la moelle, infection virale${species === "Chien" ? " (parvovirose chez le chiot)" : species === "Chat" ? " (panleucopénie, FeLV)" : ""}.`);
  if (hi("eos")) out.push("Éosinophilie : parasitisme (digestif, cutané, cardio-pulmonaire), allergie.");
  if (hi("lymph")) out.push(species === "Chat" ? "Lymphocytose : souvent excitation au prélèvement chez le chat ; sinon stimulation chronique, lymphome." : species === "Bovin" ? "Lymphocytose chez un bovin : penser à la leucose bovine enzootique." : "Lymphocytose : stimulation immunitaire chronique, excitation ; plus rarement leucémie lymphoïde.");
  if (hi("mono")) out.push("Monocytose : inflammation chronique, nécrose, stress.");
  if (lo("plaq")) out.push("Thrombopénie : vérifier l'absence d'amas plaquettaires sur le frottis ; consommation, hémoparasites (ehrlichiose, babésiose, anaplasmose), atteinte de la moelle.");
  // Rein et métabolisme azoté
  if (hi("uree") && hi("crea")) out.push("Azotémie (urée et créatinine élevées) : pré-rénale (déshydratation, choc), rénale ou post-rénale (obstruction) ; à interpréter avec la densité urinaire.");
  else if (hi("uree") && !hi("crea")) out.push("Urée élevée seule : repas riche en protéines, saignement digestif, déshydratation débutante.");
  else if (hi("crea") && !hi("uree")) out.push("Créatinine élevée seule : forte masse musculaire, ou début d'atteinte rénale à confirmer.");
  if (hi("k")) out.push("Hyperkaliémie : obstruction urinaire, insuffisance rénale aiguë, insuffisance surrénalienne (Addison), ou échantillon hémolysé.");
  if (lo("k")) out.push("Hypokaliémie : pertes digestives (vomissements, diarrhée), anorexie, pertes urinaires.");
  if (lo("na")) out.push("Hyponatrémie : pertes digestives, insuffisance surrénalienne, troisième secteur.");
  // Foie
  if (hi("alat")) out.push("ALAT élevées : lésion des cellules du foie (hépatite, toxique, hypoxie).");
  if (hi("pal") && hi("ggt")) out.push(`PAL et GGT élevées : cholestase${species === "Chien" ? " ; chez le chien, aussi induction par les corticoïdes ou le phénobarbital" : ""}.`);
  else if (hi("pal")) out.push(`PAL élevées seules : croissance chez le jeune, os${species === "Chien" ? ", induction par les corticoïdes ou les anticonvulsivants" : ""}, cholestase débutante.`);
  else if (hi("ggt") && (rum || species === "Équidé")) out.push("GGT élevées : atteinte du foie ou des voies biliaires (fasciolose, plantes toxiques, aflatoxines).");
  if (hi("asat") && hi("ck")) out.push("ASAT et CK élevées : atteinte musculaire (couchage prolongé, myopathie, carence en sélénium/vitamine E, injection IM).");
  else if (hi("asat") && !hi("ck")) out.push("ASAT élevées sans CK : origine hépatique probable.");
  else if (hi("ck")) out.push("CK élevées seules : effort, contention, injection intramusculaire, couchage.");
  if (hi("bili")) out.push(species === "Équidé" ? "Bilirubine élevée : fréquente chez le cheval à jeun ou anorexique ; sinon hémolyse ou atteinte hépatique." : `Hyperbilirubinémie : pré-hépatique (hémolyse : comparer à l'hématocrite${species === "Chien" || rum ? ", babésiose" : ""}), hépatique ou post-hépatique (obstruction biliaire).`);
  if (hi("ab")) out.push("Acides biliaires élevés : défaut de fonction hépatique ou shunt porto-systémique.");
  // Protéines
  if (lo("alb")) out.push("Hypoalbuminémie : pertes (rein, intestin, parasitisme, hémorragie), défaut de synthèse (foie), malnutrition.");
  if (hi("glob")) out.push(`Globulines élevées : inflammation ou infection chronique${species === "Chien" ? " (ehrlichiose, leishmaniose)" : species === "Chat" ? " (PIF, infections chroniques)" : rum ? " (abcès, infections chroniques, parasitisme)" : ""}.`);
  if (lo("pt") && lo("alb") && lo("glob")) out.push("Albumine et globulines toutes deux basses : hémorragie ou entéropathie exsudative.");
  // Glucides, lipides
  if (hi("glu")) out.push(species === "Chat" ? "Hyperglycémie : stress très fréquent chez le chat ; diabète si persistante (glycosurie, fructosamine)." : rum ? "Hyperglycémie chez un ruminant : stress, entérotoxémie, administration de glucose." : "Hyperglycémie : stress, diabète, corticoïdes ; contrôler la glycosurie.");
  if (lo("glu")) out.push(`Hypoglycémie : jeune animal, sepsis, jeûne prolongé, tumeur sécrétant de l'insuline, ou analyse tardive d'un tube sans fluorure${rum ? " ; chez la brebis ou la chèvre gestante : toxémie de gestation" : ""}.`);
  if (hi("chol")) out.push("Hypercholestérolémie : repas récent, hypothyroïdie, diabète, cholestase, syndrome néphrotique.");
  // Minéraux
  if (lo("ca")) out.push(rum ? "Hypocalcémie : fièvre de lait (autour de la mise bas), transport, stress alimentaire." : species === "Volaille" ? "Calcium bas chez une pondeuse : déficit d'apport ou fin de ponte." : "Hypocalcémie : vérifier l'albumine (calcium total lié aux protéines), éclampsie autour de la mise bas, insuffisance rénale, pancréatite.");
  if (hi("ca") && species !== "Volaille") out.push("Hypercalcémie : tumeur (hypercalcémie paranéoplasique), insuffisance rénale, intoxication à la vitamine D, Addison.");
  if (hi("p") && hi("crea")) out.push("Phosphore et créatinine élevés : baisse de la filtration rénale.");
  if (lo("mg") && rum) out.push("Hypomagnésémie : tétanie d'herbage ou de transport.");
  // Ruminants : énergie
  if (hi("bhb")) out.push("BHB élevé : cétose (déficit énergétique en début de lactation, toxémie de gestation chez la brebis ou la chèvre).");
  if (hi("agne")) out.push("AGNE élevés : bilan énergétique négatif, mobilisation des graisses.");
  // Oiseaux
  if (hi("au")) out.push("Acide urique élevé : goutte, atteinte rénale, déshydratation, régime trop riche en protéines.");
  if (!out.length && readings.some((r) => r.flag !== "sans_reference") && readings.every((r) => r.flag === "normal" || r.flag === "sans_reference")) out.push("Toutes les valeurs comparées sont dans les intervalles de référence.");
  return out;
}
