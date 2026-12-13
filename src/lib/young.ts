/**
 * Profils des nouveau-nés et de la reproduction par espèce : nom des petits, unité de pesée, paramètres à relever
 * à l'examen de la portée, soins de routine, signes de chaleurs, repères de cycle et de gestation.
 *
 * Constantes : repères publiés par âge pour le chiot, le chaton, le veau, l'agneau et le chevreau (lib/newbornRefs.ts),
 * remplaçables par les bornes de la clinique ; tous « à valider ». Les durées de cycle et de gestation sont des repères usuels, modifiables par la clinique,
 * à valider par le vétérinaire.
 */
import type { BroodRecord, Patient, Settings } from "./types";
import { newbornRef } from "./newbornRefs";

export type YoungKey = "chien" | "chat" | "equide" | "bovin" | "ovin" | "caprin" | "porcin" | "lapin" | "volaille" | "autre";

export interface ExamParam {
  key: string;
  label: string;
  /** number : valeur chiffrée (courbe, bornes possibles) ; choice : liste. */
  kind: "number" | "choice";
  unit?: string;
  step?: number;
  options?: string[];
}

export interface YoungProfile {
  key: YoungKey;
  label: string;
  young: string;
  youngPlural: string;
  /** individuel : un dossier par petit ; lot : relevés du lot (volailles). */
  mode: "individuel" | "lot";
  weightUnit: "g" | "kg";
  /** Poids de pesée maximal accepté (g), garde-fou de saisie. */
  maxWeightG: number;
  exam: ExamParam[];
  routine: string[];
  heatSigns: string[];
  /** Repères usuels (jours), à valider ; absent quand l'ovulation est provoquée ou le cycle trop variable. */
  cycleDays?: number;
  gestationDays?: number;
  cycleNote: string;
  /** Titres des conseils d'exemple utiles pour cette espèce. */
  advice: string[];
}

const T: ExamParam = { key: "temperature", label: "Température", kind: "number", unit: "°C", step: 0.1 };
const FC: ExamParam = { key: "heartRate", label: "Fréquence cardiaque", kind: "number", unit: "bpm", step: 1 };
const FR: ExamParam = { key: "respRate", label: "Fréquence respiratoire", kind: "number", unit: "/min", step: 1 };
const MUC: ExamParam = { key: "mucous", label: "Muqueuses", kind: "choice", options: ["roses", "pâles", "congestionnées", "ictériques", "cyanosées"] };
const HYD: ExamParam = { key: "hydration", label: "Hydratation", kind: "choice", options: ["normale", "déshydratation légère", "déshydratation marquée"] };
const VIG: ExamParam = { key: "vigor", label: "Vigueur", kind: "choice", options: ["vigoureux", "moyen", "faible"] };
const SUCK: ExamParam = { key: "suckle", label: "Réflexe de succion", kind: "choice", options: ["fort", "faible", "absent"] };
const NURSE: ExamParam = { key: "nursing", label: "Tétée", kind: "choice", options: ["tète bien", "tète peu", "ne tète pas"] };
const COLO: ExamParam = { key: "colostrum", label: "Colostrum pris", kind: "choice", options: ["oui", "incertain", "non"] };
const UMB: ExamParam = { key: "umbilical", label: "Cordon", kind: "choice", options: ["sec", "humide", "enflé ou infecté"] };
const DIAR: ExamParam = { key: "diarrhea", label: "Selles", kind: "choice", options: ["normales", "molles", "pâteuses", "liquides"] };

export const YOUNG_PROFILES: Record<YoungKey, YoungProfile> = {
  chien: {
    key: "chien", label: "Chien", young: "Chiot", youngPlural: "chiots", mode: "individuel", weightUnit: "g", maxWeightG: 20000,
    exam: [T, FC, FR, MUC, HYD, SUCK, NURSE, VIG],
    routine: ["Vermifuge", "Vaccin", "Antiparasitaire externe", "Identification (puce)"],
    heatSigns: ["pertes sanguines", "vulve gonflée", "attire les mâles", "accepte le mâle", "queue déviée"],
    cycleDays: 180, gestationDays: 63,
    cycleNote: "Intervalle entre chaleurs très variable d'une chienne à l'autre : la date prévue n'est qu'un ordre d'idée. Le frottis ou le dosage de progestérone situe le bon moment de la saillie.",
    advice: ["Mise bas de la chienne ou de la chatte", "Chiots ou chatons orphelins : biberon", "Sevrage des chiots et des chatons", "Chienne ou chatte qui allaite", "Chaleurs et saillie de la chienne ou de la chatte", "Nouveau chiot"],
  },
  chat: {
    key: "chat", label: "Chat", young: "Chaton", youngPlural: "chatons", mode: "individuel", weightUnit: "g", maxWeightG: 10000,
    exam: [T, FC, FR, MUC, HYD, SUCK, NURSE, VIG],
    routine: ["Vermifuge", "Vaccin", "Antiparasitaire externe", "Identification (puce)"],
    heatSigns: ["miaulements", "se roule au sol", "se frotte", "position d'accouplement", "cherche à sortir"],
    gestationDays: 65,
    cycleNote: "L'ovulation de la chatte est provoquée par l'accouplement et les chaleurs reviennent par vagues en saison : pas de date prévue, notez chaque épisode.",
    advice: ["Mise bas de la chienne ou de la chatte", "Chiots ou chatons orphelins : biberon", "Sevrage des chiots et des chatons", "Chienne ou chatte qui allaite", "Chaleurs et saillie de la chienne ou de la chatte", "Nouveau chaton"],
  },
  equide: {
    key: "equide", label: "Équidé", young: "Poulain", youngPlural: "poulains", mode: "individuel", weightUnit: "kg", maxWeightG: 400000,
    exam: [T, FC, FR, MUC, COLO, UMB, { key: "standMin", label: "Debout après", kind: "number", unit: "min", step: 1 }, { key: "suckleMin", label: "Première tétée après", kind: "number", unit: "min", step: 1 }, { key: "meconium", label: "Méconium", kind: "choice", options: ["expulsé", "en cours", "non expulsé"] }, VIG],
    routine: ["Désinfection du cordon", "Colostrum vérifié", "Vermifuge", "Vaccin", "Identification"],
    heatSigns: ["queue relevée", "clignement de la vulve", "mictions fréquentes", "accepte l'étalon", "recherche l'étalon"],
    cycleDays: 21, gestationDays: 340,
    cycleNote: "Repères usuels, à valider : la durée de gestation de la jument varie de plusieurs semaines.",
    advice: ["Naissance du poulain", "Repérer les chaleurs en élevage"],
  },
  bovin: {
    key: "bovin", label: "Bovin", young: "Veau", youngPlural: "veaux", mode: "individuel", weightUnit: "kg", maxWeightG: 400000,
    exam: [T, FR, MUC, COLO, UMB, DIAR, HYD, VIG],
    routine: ["Désinfection du cordon", "Colostrum vérifié", "Identification (boucle)", "Écornage", "Vermifuge", "Vaccin"],
    heatSigns: ["accepte le chevauchement", "chevauche les autres", "glaire claire", "beuglements", "agitation", "baisse de lait"],
    cycleDays: 21, gestationDays: 283,
    cycleNote: "Repères usuels, à valider selon la race.",
    advice: ["Naissance du veau : les premières heures", "Veau privé de colostrum ou orphelin", "Diarrhée du veau", "Repérer les chaleurs en élevage"],
  },
  ovin: {
    key: "ovin", label: "Ovin", young: "Agneau", youngPlural: "agneaux", mode: "individuel", weightUnit: "kg", maxWeightG: 80000,
    exam: [T, FR, MUC, COLO, UMB, DIAR, HYD, VIG],
    routine: ["Désinfection du cordon", "Colostrum vérifié", "Identification (boucle)", "Vermifuge", "Vaccin"],
    heatSigns: ["recherche le bélier", "frétillement de la queue", "vulve rouge", "accepte le bélier"],
    cycleDays: 17, gestationDays: 150,
    cycleNote: "Repères usuels, à valider selon la race.",
    advice: ["Agnelage, chevrotage : les nouveau-nés", "Vêlage, agnelage ou mise bas difficile", "Repérer les chaleurs en élevage"],
  },
  caprin: {
    key: "caprin", label: "Caprin", young: "Chevreau", youngPlural: "chevreaux", mode: "individuel", weightUnit: "kg", maxWeightG: 80000,
    exam: [T, FR, MUC, COLO, UMB, DIAR, HYD, VIG],
    routine: ["Désinfection du cordon", "Colostrum vérifié", "Identification (boucle)", "Écornage", "Vermifuge", "Vaccin"],
    heatSigns: ["bêlements", "frétillement de la queue", "vulve rouge", "recherche le bouc", "accepte le bouc"],
    cycleDays: 21, gestationDays: 150,
    cycleNote: "Repères usuels, à valider selon la race.",
    advice: ["Agnelage, chevrotage : les nouveau-nés", "Vêlage, agnelage ou mise bas difficile", "Repérer les chaleurs en élevage"],
  },
  porcin: {
    key: "porcin", label: "Porcin", young: "Porcelet", youngPlural: "porcelets", mode: "individuel", weightUnit: "g", maxWeightG: 40000,
    exam: [T, NURSE, DIAR, HYD, VIG, { key: "legs", label: "Aplombs", kind: "choice", options: ["normaux", "pattes écartées", "boiterie"] }],
    routine: ["Fer injectable", "Coupe des dents", "Coupe de la queue", "Castration", "Identification", "Vermifuge"],
    heatSigns: ["réflexe d'immobilité", "vulve rouge et gonflée", "oreilles dressées", "agitation", "recherche le verrat"],
    cycleDays: 21, gestationDays: 114,
    cycleNote: "Repères usuels, à valider. Le retour en chaleur après sevrage se surveille dans les jours qui suivent.",
    advice: ["Mise bas de la truie et porcelets", "Diarrhée des porcelets", "Repérer les chaleurs en élevage"],
  },
  lapin: {
    key: "lapin", label: "Lapin", young: "Lapereau", youngPlural: "lapereaux", mode: "individuel", weightUnit: "g", maxWeightG: 6000,
    exam: [VIG, { key: "nest", label: "Au nid", kind: "choice", options: ["oui", "hors du nid"] }, { key: "belly", label: "Ventre", kind: "choice", options: ["plein", "creux"] }, HYD, DIAR],
    routine: ["Vermifuge", "Vaccin"],
    heatSigns: ["vulve rouge ou violacée", "agitée", "accepte le mâle"],
    gestationDays: 31,
    cycleNote: "Ovulation provoquée par l'accouplement : pas de cycle à prévoir, notez les saillies.",
    advice: ["Lapereaux au nid"],
  },
  volaille: {
    key: "volaille", label: "Volaille", young: "Poussin", youngPlural: "poussins", mode: "lot", weightUnit: "g", maxWeightG: 10000,
    exam: [],
    routine: ["Vaccin", "Vitamines", "Anticoccidien", "Débecquage"],
    heatSigns: [],
    cycleNote: "",
    advice: ["Couvée à la maison : poussins et canetons avec leur mère", "Arrivée d'une bande de poussins"],
  },
  autre: {
    key: "autre", label: "Autre espèce", young: "Petit", youngPlural: "petits", mode: "individuel", weightUnit: "g", maxWeightG: 400000,
    exam: [T, FC, FR, MUC, HYD, VIG],
    routine: ["Vermifuge", "Vaccin"],
    heatSigns: ["comportement de chaleurs", "accepte le mâle"],
    cycleNote: "Pas de repère pour cette espèce : saisissez ceux de la clinique.",
    advice: [],
  },
};

/** Espèce du dossier → profil. */
export function youngKey(species?: string): YoungKey {
  const s = species ?? "";
  if (/chien/i.test(s)) return "chien";
  if (/chat/i.test(s)) return "chat";
  if (/[ée]quid|cheval|jument|[âa]ne/i.test(s)) return "equide";
  if (/bovin|vache|z[ée]bu/i.test(s)) return "bovin";
  if (/ovin|mouton|brebis/i.test(s)) return "ovin";
  if (/caprin|ch[èe]vre/i.test(s)) return "caprin";
  if (/porc|truie/i.test(s)) return "porcin";
  if (/lapin/i.test(s)) return "lapin";
  if (/volaill|oiseau|poule|canard|pintade|dinde|oie|caille|perroquet/i.test(s)) return "volaille";
  return "autre";
}

export const profileOf = (p?: Pick<Patient, "species">) => YOUNG_PROFILES[youngKey(p?.species)];

/** Nom des petits de volaille d'après la race ou l'espèce de la mère (caneton, pintadeau…). */
export function youngNameOf(mother: Pick<Patient, "species" | "breed">): { one: string; many: string } {
  const prof = profileOf(mother);
  if (prof.key !== "volaille") return { one: prof.young, many: prof.youngPlural };
  const b = `${mother.breed ?? ""} ${mother.species}`;
  if (/canard/i.test(b)) return { one: "Caneton", many: "canetons" };
  if (/pintade/i.test(b)) return { one: "Pintadeau", many: "pintadeaux" };
  if (/dind/i.test(b)) return { one: "Dindonneau", many: "dindonneaux" };
  if (/oie|cygn/i.test(b)) return { one: "Oison", many: "oisons" };
  if (/caille/i.test(b)) return { one: "Cailleteau", many: "cailleteaux" };
  if (/paon/i.test(b)) return { one: "Paonneau", many: "paonneaux" };
  if (/faisan/i.test(b)) return { one: "Faisandeau", many: "faisandeaux" };
  if (/perroquet|perruche|canari|oiseau|inséparable|gris du gabon/i.test(b)) return { one: "Oisillon", many: "oisillons" };
  return { one: "Poussin", many: "poussins" };
}

/** Repères de cycle et de gestation de la clinique, sinon repères usuels (à valider). */
export function reproRefs(settings: Pick<Settings, "reproRefs">, key: YoungKey): { cycleDays?: number; gestationDays?: number; custom: boolean } {
  const own = settings.reproRefs?.[key];
  const base = YOUNG_PROFILES[key];
  return {
    cycleDays: own?.cycleDays ?? base.cycleDays,
    gestationDays: own?.gestationDays ?? base.gestationDays,
    custom: !!own && (own.cycleDays != null || own.gestationDays != null),
  };
}

/**
 * Valeur hors des bornes : celles de la clinique si elle en a saisi, sinon les repères publiés pour l'âge
 * (lib/newbornRefs.ts, à valider). « bas », « haut » ou rien.
 */
export function outOfBounds(settings: Pick<Settings, "youngBounds">, key: YoungKey, param: string, v: unknown, ageDays?: number): "bas" | "haut" | undefined {
  if (typeof v !== "number" || !Number.isFinite(v)) return undefined;
  const b = settings.youngBounds?.[key]?.[param] ?? (ageDays != null ? newbornRef(key, param, ageDays) : undefined);
  if (!b) return undefined;
  if (b.min != null && v < b.min) return "bas";
  if (b.max != null && v > b.max) return "haut";
  return undefined;
}

/** Pesée d'échantillon : moyenne et homogénéité (part des sujets à ±10 % de la moyenne). */
export function sampleStats(g?: number[]): { n: number; mean: number; homogeneity: number } | undefined {
  const xs = (g ?? []).filter((x) => x > 0);
  if (!xs.length) return undefined;
  const mean = xs.reduce((s, x) => s + x, 0) / xs.length;
  const inside = xs.filter((x) => Math.abs(x - mean) <= mean * 0.1).length;
  return { n: xs.length, mean, homogeneity: Math.round((inside / xs.length) * 100) };
}

/** Lot de volailles : vivants d'après les éclos (ou l'effectif de départ) et les morts relevés. */
export function broodAlive(start: number, records: BroodRecord[] = []) {
  const dead = records.reduce((s, r) => s + (r.dead || 0), 0);
  return { dead, alive: Math.max(0, start - dead), mortalityPct: start ? Math.round((dead / start) * 1000) / 10 : 0 };
}

/** Lecture d'une liste de poids saisie librement (« 42 45 40,5 »). */
export const parseWeights = (s: string) => s.split(/[\s;]+/).map((x) => Number(x.replace(",", "."))).filter((x) => x > 0);
