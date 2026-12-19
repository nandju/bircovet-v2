/**
 * Examen clinique par volets et examens complémentaires.
 * L'examen général est toujours là ; selon ce que rapporte le propriétaire, on ajoute un ou plusieurs volets
 * (peau, nutrition, digestif…) qui guident la saisie. Les examens complémentaires sont proposés d'après les volets
 * ouverts et les mots du motif ; le vétérinaire choisit. Aucune valeur clinique n'est inventée : ce sont des rubriques.
 */
import type { ExamType } from "./types";
import { normalize } from "./format";

export interface ExamField {
  key: string;
  label: string;
  /** Constats fréquents à ajouter d'un clic. */
  chips?: string[];
  placeholder?: string;
}

export interface ExamModule {
  key: string;
  label: string;
  /** Mots du motif ou de l'anamnèse qui font proposer ce volet. */
  words: string[];
  fields: ExamField[];
}

export const EXAM_MODULES: ExamModule[] = [
  {key:"dentaire",label:"Dentisterie · examen bucco-dentaire",words:["dent","bouche","bec","mastication","gingiv","halitose"],fields:[
    {key:"site",label:"Structures examinées",chips:[]},
    {key:"localisation",label:"Côté, arcade, numéro de dent ou zone du bec"},
    {key:"constat",label:"Observations et limites de l’examen",chips:["Douleur","Asymétrie","Lésion","Saignement","Examen incomplet"]},
    {key:"suite",label:"Schéma, soins envisagés et contrôle"}
  ]},
  {
    key: "dermato",
    label: "Dermatologie",
    words: ["peau", "demang", "prurit", "gratte", "poil", "alopec", "croute", "plaie", "puce", "tique", "gale", "teigne", "rougeur", "bouton"],
    fields: [
      { key: "lesions", label: "Lésions observées", chips: ["Prurit", "Alopécie", "Érythème", "Squames", "Croûtes", "Papules", "Pustules", "Hyperpigmentation", "Lichénification", "Ulcère", "Plaie"] },
      { key: "zones", label: "Localisation", chips: ["Tête", "Oreilles", "Cou", "Dos", "Flancs", "Ventre", "Membres", "Espaces interdigités", "Base de la queue", "Généralisé"] },
      { key: "parasites", label: "Parasites externes", chips: ["Puces", "Déjections de puces", "Tiques", "Aucun visible"] },
      { key: "notes", label: "Autres constats", placeholder: "Odeur, état du pelage, évolution…" },
    ],
  },
  {
    key: "otologie",
    label: "Oreilles",
    words: ["oreille", "otite", "secoue la tete", "conduit"],
    fields: [
      { key: "cote", label: "Côté", chips: ["Droite", "Gauche", "Les deux"] },
      { key: "aspect", label: "Aspect du conduit", chips: ["Cérumen abondant", "Écoulement brun", "Écoulement purulent", "Érythème", "Sténose", "Douleur à la palpation", "Tympan visible"] },
      { key: "notes", label: "Autres constats" },
    ],
  },
  {
    key: "digestif",
    label: "Digestif",
    words: ["vomi", "diarrh", "selle", "anorex", "mange plus", "ventre", "constip", "sang dans", "parvo"],
    fields: [
      { key: "signes", label: "Signes", chips: ["Vomissements", "Diarrhée", "Diarrhée hémorragique", "Méléna", "Ténesme", "Anorexie", "Dysphagie", "Ptyalisme"] },
      { key: "abdomen", label: "Palpation abdominale", chips: ["Souple, non douloureuse", "Douloureuse", "Ballonnée", "Masse palpable", "Anses épaissies"] },
      { key: "notes", label: "Autres constats", placeholder: "Fréquence, aspect des selles, dernier repas…" },
    ],
  },
  {
    key: "nutrition",
    label: "Nutrition",
    words: ["maigr", "obes", "poids", "aliment", "croquette", "appetit", "gros", "croissance"],
    fields: [
      { key: "ration", label: "Ration actuelle", placeholder: "Aliment, quantité par jour, nombre de repas, friandises…" },
      { key: "etat", label: "État corporel et musculaire", chips: ["Maigre", "Idéal", "Surpoids", "Obèse", "Fonte musculaire"] },
      { key: "notes", label: "Remarques", placeholder: "Eau, comportement alimentaire, changements récents…" },
    ],
  },
  {
    key: "respiratoire",
    label: "Respiratoire",
    words: ["tou", "eternu", "respir", "essouffl", "jetage", "nez"],
    fields: [
      { key: "signes", label: "Signes", chips: ["Toux sèche", "Toux grasse", "Éternuements", "Jetage nasal", "Dyspnée", "Polypnée", "Cornage"] },
      { key: "auscultation", label: "Auscultation pulmonaire", chips: ["Normale", "Crépitements", "Sifflements", "Bruits diminués"] },
      { key: "notes", label: "Autres constats" },
    ],
  },
  {
    key: "cardio",
    label: "Cardiologie",
    words: ["coeur", "souffle", "syncope", "malaise", "fatigue a l'effort"],
    fields: [
      { key: "auscultation", label: "Auscultation cardiaque", chips: ["Normale", "Souffle", "Arythmie", "Bruits assourdis"] },
      { key: "signes", label: "Signes", chips: ["Intolérance à l'effort", "Syncope", "Ascite", "Toux nocturne"] },
      { key: "notes", label: "Autres constats" },
    ],
  },
  {
    key: "locomoteur",
    label: "Locomoteur",
    words: ["boite", "boiterie", "patte", "fracture", "chute", "articul", "marche mal"],
    fields: [
      { key: "membre", label: "Membre", chips: ["Antérieur droit", "Antérieur gauche", "Postérieur droit", "Postérieur gauche"] },
      { key: "constats", label: "Constats", chips: ["Boiterie d'appui", "Suppression d'appui", "Douleur articulaire", "Gonflement", "Crépitation", "Instabilité"] },
      { key: "notes", label: "Autres constats" },
    ],
  },
  {
    key: "neuro",
    label: "Neurologie",
    words: ["convuls", "crise", "paraly", "tremble", "tete penchee", "desorient", "tourne en rond"],
    fields: [
      { key: "signes", label: "Signes", chips: ["Convulsions", "Ataxie", "Parésie", "Paralysie", "Tremblements", "Tête penchée", "Nystagmus"] },
      { key: "reflexes", label: "Réflexes et sensibilité", placeholder: "Réflexes, proprioception, douleur profonde…" },
      { key: "notes", label: "Autres constats" },
    ],
  },
  {
    key: "ophtalmo",
    label: "Yeux",
    words: ["oeil", "yeux", "larmoi", "conjonctiv", "cornee", "aveugle"],
    fields: [
      { key: "cote", label: "Œil", chips: ["Droit", "Gauche", "Les deux"] },
      { key: "constats", label: "Constats", chips: ["Écoulement", "Conjonctivite", "Blépharospasme", "Opacité cornéenne", "Ulcère (fluorescéine +)", "Uvéite"] },
      { key: "notes", label: "Autres constats" },
    ],
  },
  {
    key: "urinaire",
    label: "Urinaire et reproduction",
    words: ["urine", "pipi", "sang dans les urines", "boit beaucoup", "chaleur", "gestation", "mise bas", "pyometre", "ecoulement vulv"],
    fields: [
      { key: "signes", label: "Signes", chips: ["Polyuro-polydipsie", "Dysurie", "Hématurie", "Pollakiurie", "Écoulement vulvaire", "Gestation"] },
      { key: "palpation", label: "Palpation", chips: ["Vessie souple", "Vessie distendue", "Douleur rénale", "Utérus palpable"] },
      { key: "notes", label: "Autres constats" },
    ],
  },
  {
    key: "comportement",
    label: "Comportement",
    words: ["agress", "mord", "peur", "anxi", "aboie", "malpropre"],
    fields: [
      { key: "contexte", label: "Contexte", placeholder: "Quand, envers qui, depuis quand…" },
      { key: "signes", label: "Signes", chips: ["Agressivité", "Peur", "Anxiété de séparation", "Malpropreté", "Destructions"] },
      { key: "notes", label: "Autres constats" },
    ],
  },
];

export const examModule = (key: string) => EXAM_MODULES.find((m) => m.key === key);

/** Volets suggérés d'après le motif et l'anamnèse. */
export function suggestModules(text: string, open: string[]): ExamModule[] {
  const t = ` ${normalize(text)} `;
  return EXAM_MODULES.filter((m) => !open.includes(m.key) && m.words.some((w) => t.includes(normalize(w))));
}

export interface ExamCatalogItem {
  key: string;
  label: string;
  type: ExamType;
  /** Volets pour lesquels l'examen est proposé. */
  modules: string[];
  /** Mots du motif qui le font proposer. */
  words?: string[];
  /** Espèces concernées (« chien », « chat »), toutes si absent. */
  species?: string[];
}

export const EXAM_CATALOG: ExamCatalogItem[] = [
  { key: "nfs", label: "NFS (numération formule sanguine)", type: "hematologie", modules: ["digestif", "respiratoire", "cardio", "neuro", "urinaire"], words: ["fievre", "abattu", "pale", "anemi"] },
  { key: "biochimie", label: "Biochimie sanguine", type: "biochimie", modules: ["digestif", "nutrition", "urinaire", "neuro", "cardio"], words: ["boit beaucoup", "vieux", "ictere", "jaune"] },
  { key: "glycemie", label: "Glycémie", type: "biochimie", modules: ["neuro", "urinaire", "nutrition"] },
  { key: "ionogramme", label: "Ionogramme", type: "biochimie", modules: ["digestif", "urinaire"] },
  { key: "frottis", label: "Frottis sanguin (hémoparasites)", type: "hematologie", modules: [], words: ["tique", "fievre", "pale", "urines foncees"] },
  { key: "urine", label: "Analyse d'urine (bandelette, densité)", type: "biochimie", modules: ["urinaire"] },
  { key: "copro", label: "Coproscopie", type: "autre", modules: ["digestif", "nutrition"] },
  { key: "parvo", label: "Test rapide parvovirose", type: "autre", modules: ["digestif"], words: ["parvo", "diarrhee hemorragique", "chiot"], species: ["chien"] },
  { key: "carre", label: "Test rapide maladie de Carré", type: "autre", modules: ["respiratoire", "neuro"], words: ["jetage", "convuls"], species: ["chien"] },
  { key: "ehrlichia", label: "Test rapide ehrlichiose / babésiose", type: "autre", modules: [], words: ["tique", "fievre", "saign"], species: ["chien"] },
  { key: "fivfelv", label: "Test FIV / FeLV", type: "autre", modules: ["respiratoire", "digestif"], species: ["chat"] },
  { key: "raclage", label: "Raclage cutané", type: "cytologie", modules: ["dermato"] },
  { key: "tricho", label: "Trichogramme", type: "cytologie", modules: ["dermato"] },
  { key: "scotch", label: "Cytologie cutanée (scotch test)", type: "cytologie", modules: ["dermato"] },
  { key: "otocyto", label: "Cytologie auriculaire", type: "cytologie", modules: ["otologie"] },
  { key: "fluo", label: "Test à la fluorescéine", type: "autre", modules: ["ophtalmo"] },
  { key: "radio", label: "Radiographie", type: "radiographie", modules: ["locomoteur", "respiratoire", "cardio", "digestif"] },
  { key: "echo", label: "Échographie", type: "echographie", modules: ["digestif", "urinaire", "cardio"] },
  { key: "ecg", label: "ECG", type: "autre", modules: ["cardio"] },
];

/** Examens proposés d'après les volets ouverts, le motif et l'espèce (sans ceux déjà demandés). */
export function suggestExams(modules: string[], text: string, species: string | undefined, already: string[]): ExamCatalogItem[] {
  const t = ` ${normalize(text)} `;
  return EXAM_CATALOG.filter(
    (e) => !already.includes(e.key) && (!e.species || !species || e.species.includes(normalize(species))) && (e.modules.some((m) => modules.includes(m)) || (e.words ?? []).some((w) => t.includes(normalize(w)))),
  );
}

/** Texte du volet pour le compte rendu (lignes « Libellé : valeur »). */
export function moduleText(entry: { key: string; values: Record<string, string> }): string {
  const m = examModule(entry.key);
  if (!m) return "";
  const lines = m.fields.map((f) => (entry.values[f.key]?.trim() ? `${f.label} : ${entry.values[f.key]!.trim()}` : "")).filter(Boolean);
  return lines.length ? `${m.label} — ${lines.join(" ; ")}` : "";
}

export const CONTEXT_LABELS = { clinique: "Au cabinet", urgence: "Urgence", domicile: "À domicile / sur le terrain", teleconsultation: "À distance (appel, vidéo)", campagne: "Campagne (vaccination, déparasitage…)" } as const;
