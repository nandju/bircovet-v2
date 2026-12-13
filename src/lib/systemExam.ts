/**
 * Examen clinique systématique, appareil par appareil, adapté à la famille d'espèce.
 * Chaque appareil : « Normal » en un clic, ou les anomalies cochées et une note.
 * Grilles rédigées pour Cliva à partir des rubriques classiques de l'examen clinique : À VALIDER par le vétérinaire
 * responsable avant usage. Aucune valeur chiffrée (les normes des constantes sont sur la page dédiée).
 */
import type { SystemExamEntry } from "./types";

export type SpeciesFamily = "carnivore" | "nac" | "equide" | "ruminant" | "porcin" | "oiseau";

export interface ExamSystem {
  key: string;
  label: string;
  /** Ce qu'on regarde, pour guider (affiché en petit). */
  look?: string;
  chips: string[];
  /** Réservé aux petits ruminants, etc. */
  only?: string[];
}

export const FAMILY_LABEL: Record<SpeciesFamily, string> = {
  carnivore: "Chien et chat",
  nac: "Lapin et NAC",
  equide: "Équidés",
  ruminant: "Ruminants",
  porcin: "Porcins",
  oiseau: "Oiseaux",
};

/** Oiseaux précisés pour les autopsies et les lots (en plus de « Volaille »). */
export const BIRDS = ["Dinde", "Pintade", "Canard", "Caille", "Pigeon", "Autruche"];

export function speciesFamily(species?: string): SpeciesFamily {
  switch (species) {
    case "Équidé":
      return "equide";
    case "Bovin":
    case "Ovin":
    case "Caprin":
      return "ruminant";
    case "Porcin":
      return "porcin";
    case "Volaille":
    case "Dinde":
    case "Pintade":
    case "Canard":
    case "Caille":
    case "Autruche":
    case "Pigeon":
    case "Oiseau":
    case "Perroquet":
      return "oiseau";
    case "Lapin":
    case "NAC":
      return "nac";
    default:
      return "carnivore";
  }
}

const GENERAL: ExamSystem = { key: "general", label: "État général", look: "Attitude, comportement, état corporel, hydratation", chips: ["Abattu", "Prostré", "Agité", "Maigre", "Cachectique", "Surpoids", "Déshydraté", "Hyperthermie", "Hypothermie"] };
const SKIN: ExamSystem = { key: "peau", label: "Peau et phanères", look: "Pelage, peau, parasites externes, plaies", chips: ["Alopécie", "Prurit", "Squames", "Croûtes", "Plaie", "Abcès", "Nodule ou masse", "Tiques", "Puces", "Myiase", "Œdème sous-cutané"] };
const NODES: ExamSystem = { key: "ganglions", label: "Nœuds lymphatiques", look: "Palpation des nœuds lymphatiques accessibles", chips: ["Hypertrophiés", "Douloureux", "Asymétriques", "Adhérents"] };
const EYES: ExamSystem = { key: "yeux", label: "Yeux", chips: ["Écoulement", "Conjonctivite", "Opacité cornéenne", "Ulcère", "Uvéite", "Blépharospasme", "Exophtalmie", "Muqueuses pâles", "Ictère"] };
const EARS: ExamSystem = { key: "oreilles", label: "Oreilles", chips: ["Cérumen abondant", "Écoulement", "Odeur", "Érythème", "Douleur", "Othématome", "Corps étranger"] };
const HEART: ExamSystem = { key: "cardio", label: "Cardiovasculaire", look: "Auscultation, pouls, temps de recoloration", chips: ["Souffle", "Arythmie", "Bruits assourdis", "Tachycardie", "Bradycardie", "Pouls faible", "TRC allongé", "Jugulaires turgescentes", "Œdèmes déclives"] };
const RESP: ExamSystem = { key: "respiratoire", label: "Respiratoire", look: "Narines, jetage, trachée, auscultation", chips: ["Jetage", "Toux", "Éternuements", "Dyspnée", "Polypnée", "Cornage", "Crépitements", "Sifflements", "Bruits diminués", "Épistaxis"] };
const URO: ExamSystem = { key: "urogenital", label: "Urinaire et génital", chips: ["Dysurie", "Hématurie", "Polyuro-polydipsie", "Vessie distendue", "Écoulement vulvaire", "Écoulement préputial", "Anomalie testiculaire", "Gestation", "Mamelles anormales"] };
const LOCO: ExamSystem = { key: "locomoteur", label: "Locomoteur", look: "Démarche, membres, articulations", chips: ["Boiterie", "Suppression d'appui", "Douleur articulaire", "Gonflement", "Crépitation", "Fonte musculaire", "Raideur", "Fracture suspectée"] };
const NEURO: ExamSystem = { key: "neuro", label: "Nerveux", look: "Vigilance, nerfs crâniens, réflexes, proprioception", chips: ["Convulsions", "Ataxie", "Parésie", "Paralysie", "Tremblements", "Tête penchée", "Nystagmus", "Hyperesthésie", "Cécité"] };

/** L'appareil digestif est examiné de la bouche à l'anus. */
const DIGEST_SMALL: ExamSystem[] = [
  { key: "bouche", label: "Cavité buccale et dents", look: "Muqueuses, gencives, dents, langue, haleine", chips: ["Tartre", "Gingivite", "Dent mobile ou fracturée", "Ulcères buccaux", "Halitose", "Ptyalisme", "Corps étranger", "Masse buccale"] },
  { key: "deglutition", label: "Pharynx et œsophage", chips: ["Dysphagie", "Régurgitations", "Douleur à la déglutition"] },
  { key: "abdomen", label: "Abdomen (estomac, intestins, foie)", look: "Palpation abdominale", chips: ["Vomissements", "Douleur abdominale", "Ballonnement", "Masse palpable", "Anses épaissies", "Hépatomégalie", "Épanchement"] },
  { key: "selles", label: "Selles", chips: ["Diarrhée", "Diarrhée hémorragique", "Méléna", "Constipation", "Mucus", "Parasites visibles"] },
  { key: "anus", label: "Région périanale", chips: ["Sacs anaux pleins", "Fistule", "Prolapsus", "Ténesme", "Masse périanale"] },
];

const GRIDS: Record<SpeciesFamily, ExamSystem[]> = {
  carnivore: [GENERAL, SKIN, NODES, EYES, EARS, ...DIGEST_SMALL, HEART, RESP, URO, LOCO, NEURO],
  nac: [
    GENERAL,
    { ...DIGEST_SMALL[0]!, look: "Incisives et molaires (pousse continue)", chips: ["Malocclusion", "Pointes dentaires", "Incisives trop longues", "Abcès dentaire", "Ptyalisme", "Anorexie"] },
    SKIN, EYES, EARS,
    { key: "abdomen", label: "Abdomen et transit", chips: ["Stase digestive", "Ballonnement", "Douleur abdominale", "Absence de crottes", "Crottes petites ou rares", "Diarrhée", "Souillure périnéale"] },
    HEART, RESP, URO, LOCO, NEURO,
  ],
  equide: [
    { ...GENERAL, chips: [...GENERAL.chips, "Signes de coliques (grattage, se roule, regarde son flanc)"] },
    { key: "bouche", label: "Bouche et dents", chips: ["Surdents", "Crochets", "Dent de loup", "Plaie des barres", "Mastication anormale", "Halitose"] },
    { key: "digestif", label: "Digestif", look: "Auscultation des 4 quadrants, crottins, palpation transrectale si indiquée", chips: ["Borborygmes diminués", "Silence digestif", "Borborygmes augmentés", "Douleur abdominale", "Distension", "Crottins secs", "Crottins mous", "Diarrhée", "Absence de crottins", "Reflux nasogastrique"] },
    RESP,
    { ...NODES, look: "Nœuds sous-glandulaires et rétropharyngiens" },
    HEART, SKIN, EYES,
    { key: "pied", label: "Pieds et ferrure", look: "Sabot, sole, fourchette, ferrure, pouls digités, pince exploratrice", chips: ["Pouls digités augmentés", "Chaleur du sabot", "Sensibilité à la pince", "Seime (fissure)", "Abcès de pied", "Fourchette pourrie", "Ferrure à revoir", "Fourbure suspectée"] },
    { ...LOCO, look: "Boiterie au pas et au trot, tendons, articulations", chips: ["Boiterie (préciser le membre et le grade)", "Tendon chaud ou gonflé", "Molette", "Douleur à la flexion", "Raideur"] },
    URO, NEURO,
  ],
  ruminant: [
    GENERAL,
    { key: "muqueuses", label: "Muqueuses et anémie", look: "Conjonctive (FAMACHA chez les petits ruminants), muqueuse buccale", chips: ["Pâles", "Très pâles (anémie)", "Ictériques", "Congestionnées", "Œdème sous-glossien (bouteille)"] },
    { key: "bouche", label: "Bouche", chips: ["Ulcères ou érosions", "Ptyalisme", "Rumination absente", "Lésions des lèvres", "Dents usées"] },
    { key: "rumen", label: "Rumen et pré-estomacs", look: "Flanc gauche : remplissage, motricité, ballonnement", chips: ["Motricité diminuée", "Rumen atone", "Météorisation", "Rumen vide", "Flanc gauche distendu", "Douleur au garrot (réticulite)"] },
    { key: "abdomen", label: "Abdomen (côté droit, caillette, intestins)", chips: ["Flanc droit distendu", "Ping à la percussion", "Douleur abdominale", "Coliques"] },
    { key: "feces", label: "Bouses ou crottes", chips: ["Diarrhée", "Diarrhée hémorragique", "Constipation", "Fibres longues non digérées", "Absence de défécation", "Parasites visibles"] },
    RESP, HEART, NODES, SKIN,
    { key: "mamelle", label: "Mamelle et lait", chips: ["Quartier chaud ou dur", "Lait anormal (grumeaux, sang)", "Test CMT positif", "Blessure du trayon", "Agalaxie"] },
    { ...URO, chips: ["Écoulement vulvaire", "Rétention placentaire", "Métrite", "Avortement", "Gestation", "Dysurie", "Calculs (petits ruminants mâles)"] },
    { key: "pieds", label: "Pieds", chips: ["Boiterie", "Panaris", "Piétin", "Dermatite interdigitée", "Onglons trop longs", "Fourbure"] },
    LOCO, NEURO, EYES,
  ],
  porcin: [GENERAL, SKIN, { key: "digestif", label: "Digestif", chips: ["Diarrhée", "Vomissements", "Constipation", "Ballonnement", "Prolapsus rectal"] }, RESP, HEART, NODES, URO, { ...LOCO, chips: [...LOCO.chips, "Lésions des onglons"] }, NEURO, EYES],
  oiseau: [
    { ...GENERAL, chips: ["Abattu", "Plumes ébouriffées", "Maigre (bréchet saillant)", "Isolé du groupe", "Somnolent"] },
    { key: "plumage", label: "Plumage et peau", chips: ["Picage", "Perte de plumes", "Poux ou acariens", "Lésions de la crête ou des barbillons", "Croûtes (variole)", "Plaies"] },
    { key: "tete", label: "Tête, yeux, narines", chips: ["Jetage", "Gonflement de la tête", "Conjonctivite", "Sinus gonflés", "Crête cyanosée"] },
    { key: "jabot", label: "Bec, bouche, jabot", look: "Le jabot est absent chez les ratites (autruche)", chips: ["Jabot plein dur", "Jabot aigre", "Plaques blanches buccales", "Bec abîmé"] },
    { key: "respiratoire", label: "Respiratoire", chips: ["Bec ouvert", "Râles", "Toux", "Éternuements", "Dyspnée"] },
    { key: "fientes", label: "Fientes", chips: ["Diarrhée blanche", "Diarrhée verte", "Sang dans les fientes", "Fientes liquides", "Cloaque souillé"] },
    { key: "abdomen", label: "Abdomen et ponte", chips: ["Abdomen distendu", "Œuf retenu", "Chute de ponte", "Œufs déformés", "Prolapsus de l'oviducte"] },
    { key: "pattes", label: "Pattes et articulations", chips: ["Boiterie", "Articulations gonflées", "Pododermatite", "Écailles soulevées (gale)", "Paralysie"] },
    { key: "neuro", label: "Nerveux", chips: ["Torticolis", "Paralysie", "Tremblements", "Incoordination"] },
  ],
};

/** Les ratites (autruche) n'ont pas de jabot. */
export const withoutCrop = (list: ExamSystem[], species?: string) => (species === "Autruche" ? list.filter((s) => s.key !== "jabot") : list);

export function examSystems(species?: string): ExamSystem[] {
  return withoutCrop(GRIDS[speciesFamily(species)], species);
}

/** Résumé lisible (pour la fiche imprimée, la recherche par cas clinique et l'assistant) : les anomalies seulement. */
export function systemExamSummary(entries: SystemExamEntry[] | undefined, species?: string): string {
  if (!entries?.length) return "";
  const sys = examSystems(species);
  const ab = entries.filter((e) => !e.normal && (e.chips.length || e.note?.trim()));
  const normal = entries.filter((e) => e.normal).map((e) => sys.find((s) => s.key === e.key)?.label ?? e.key);
  const lines = ab.map((e) => `${sys.find((s) => s.key === e.key)?.label ?? e.key} : ${[...e.chips, e.note?.trim()].filter(Boolean).join(", ")}`);
  if (normal.length) lines.push(`Sans anomalie : ${normal.join(", ")}`);
  return lines.join("\n");
}
