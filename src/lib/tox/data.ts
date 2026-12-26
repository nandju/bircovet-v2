/**
 * v118 : intoxications du chien et du chat : produits, antidotes, posologies.
 * Chaque dose porte sa source ; sans source nette, elle n'est pas ajoutée (ex. pralidoxime).
 * Toute modification annule la validation des cliniques (voir toxHash).
 */
export type ToxSpecies = "chien" | "chat" | "bovin" | "ovin" | "caprin" | "porcin" | "cheval" | "volaille";
export type ToxDomain = "compagnie" | "elevage";
export type ToxUnit = "mg/kg" | "µg/kg" | "g/kg" | "ml/kg" | "l/animal";
export const TOX_SOURCES = {
  msdTox: { label: "MSD Veterinary Manual, traitement des intoxications, 2024", url: "https://www.msdvetmanual.com/toxicology/toxicology-introduction/principles-of-toxicosis-treatment-in-animals" },
  msdRodent: { label: "MSD Veterinary Manual, raticides anticoagulants", url: "https://www.msdvetmanual.com/toxicology/rodenticide-poisoning/anticoagulant-rodenticide-poisoning-in-animals" },
  aspca: { label: "ASPCA Animal Poison Control Center, fiche toxicologie, 2016", url: "https://www.aspcapro.org/sites/default/files/apcc-toxcard.pdf" },
  recover: { label: "RECOVER, recommandations 2024 de réanimation du chien et du chat (doi 10.1111/vec.13391)", url: "https://pubmed.ncbi.nlm.nih.gov/38924627/" },
  aliments: { label: "Cortinovis et Caloni, aliments toxiques pour le chien et le chat, 2016 (doi 10.3389/fvets.2016.00026)", url: "https://doi.org/10.3389/fvets.2016.00026" },
  msdOp: { label: "MSD Veterinary Manual, organophosphorés", url: "https://www.msdvetmanual.com/toxicology/insecticide-and-acaricide-organic-toxicity/organophosphate-toxicosis-in-animals" },
  msdCn: { label: "MSD Veterinary Manual, cyanure, juin 2026", url: "https://www.msdvetmanual.com/toxicology/cyanide-poisoning/cyanide-poisoning-in-animals" },
  msdNo3: { label: "MSD Veterinary Manual, nitrates et nitrites, 2026", url: "https://www.msdvetmanual.com/toxicology/nitrate-and-nitrite-poisoning/nitrate-and-nitrite-poisoning-in-animals" },
  msdUree: { label: "MSD Veterinary Manual, azote non protéique (urée), 2026", url: "https://www.msdvetmanual.com/toxicology/nonprotein-nitrogen-poisoning/nonprotein-nitrogen-poisoning-in-animals" },
  msdPb: { label: "MSD Veterinary Manual, plomb, 2026", url: "https://www.msdvetmanual.com/toxicology/lead-poisoning/lead-poisoning-in-animals" },
  msdCu: { label: "MSD Veterinary Manual, cuivre", url: "https://www.msdvetmanual.com/toxicology/copper-poisoning/copper-poisoning-in-animals" },
  msdSel: { label: "MSD Veterinary Manual, sel", url: "https://www.msdvetmanual.com/toxicology/salt-toxicosis/salt-toxicosis-in-animals" },
  msdIono: { label: "MSD Veterinary Manual, ionophores", url: "https://www.msdvetmanual.com/pharmacology/antibacterial-agents/ionophores-use-in-animals" },
  vitkLabel: { label: "Vitamine K1 10 mg/ml, résumé des caractéristiques du produit (base européenne des médicaments vétérinaires)", url: "https://medicines.health.europa.eu/veterinary/en/node/389517/printable/pdf" },
} as const;
export type ToxSource = keyof typeof TOX_SOURCES;

/** match : retrouve le produit dans le stock. conc : concentrations courantes, proposées, jamais supposées. */
export const TOX_DRUGS: Record<string, { name: string; match: RegExp; concUnit?: "mg/ml" | "µg/ml"; conc?: number[] }> = {
  atropine: { name: "Atropine", match: /atropin/, concUnit: "mg/ml", conc: [0.25, 0.5, 1] },
  vitk1: { name: "Vitamine K1", match: /vitamine k|phytomenadion/, concUnit: "mg/ml", conc: [10] },
  atipamezole: { name: "Atipamézole", match: /atipamezol|antisedan/, concUnit: "mg/ml", conc: [5] },
  naloxone: { name: "Naloxone", match: /naloxon|narcan/, concUnit: "mg/ml", conc: [0.4] },
  flumazenil: { name: "Flumazénil", match: /flumazenil|anexate/, concUnit: "mg/ml", conc: [0.1] },
  apomorphine: { name: "Apomorphine", match: /apomorphin/, concUnit: "mg/ml", conc: [10, 1] },
  h2o2: { name: "Eau oxygénée 3 % (10 volumes)", match: /eau oxygenee|peroxyde d'hydrogene/ },
  xylazine: { name: "Xylazine", match: /xylazin|rompun/, concUnit: "mg/ml", conc: [20] },
  dexmedetomidine: { name: "Dexmédétomidine", match: /dexmedetomidin|dexdomitor/, concUnit: "µg/ml", conc: [500, 100] },
  charbon: { name: "Charbon activé", match: /charbon/ },
  pralidoxime: { name: "Pralidoxime (5 %)", match: /pralidoxim|contrathion/, concUnit: "mg/ml", conc: [50] },
  nitrite: { name: "Nitrite de sodium (10 %)", match: /nitrite de sodium/, concUnit: "mg/ml", conc: [100] },
  thiosulfate: { name: "Thiosulfate de sodium (20 %)", match: /thiosulfate|hyposulfite/, concUnit: "mg/ml", conc: [200, 250] },
  bleu: { name: "Bleu de méthylène (1 à 2 %)", match: /bleu de methylene/, concUnit: "mg/ml", conc: [10, 20] },
  vinaigre: { name: "Vinaigre à 5 %", match: /vinaigre|acide acetique/ },
  thiamine: { name: "Thiamine (vitamine B1)", match: /thiamin|vitamine b1\b/, concUnit: "mg/ml", conc: [100, 50] },
  edta: { name: "Calcium édétate de sodium (EDTA calcique)", match: /edetate|edta/, concUnit: "mg/ml", conc: [50] },
  sulfate: { name: "Sulfate de magnésium ou de sodium", match: /sulfate de (magnesium|sodium)/ },
};

export interface ToxDose { id: string; drug: string; kind: "antidote" | "vomir" | "charbon"; species: ToxSpecies[]; min: number; max: number; unit: ToxUnit; route: string; use: string; how?: string; cap?: number; caution?: string; /** Délai d'attente, animaux de consommation. */ wait?: string; source: ToxSource }
const BOTH: ToxSpecies[] = ["chien", "chat"], DOG: ToxSpecies[] = ["chien"], CAT: ToxSpecies[] = ["chat"];
const REANIM = "Dose de la réanimation. Chez un animal stable, suivez la notice du produit.";
export const TOX_DOSES: ToxDose[] = [
  { id: "atropine", drug: "atropine", kind: "antidote", species: BOTH, min: 0.1, max: 0.2, unit: "mg/kg", route: "Un quart IV, le reste IM", use: "Insecticides organophosphorés et carbamates", how: "Le but est d'assécher les bronches, pas de dilater la pupille.", caution: "Dose bien plus forte que d'habitude : réservée à cette intoxication.", source: "aspca" },
  { id: "vitk1", drug: "vitk1", kind: "antidote", species: BOTH, min: 2.5, max: 2.5, unit: "mg/kg", route: "Par la bouche", use: "Raticides anticoagulants", how: "Toutes les 12 heures pendant 28 jours, avec un repas gras. Contrôler la coagulation 2 à 3 jours après l'arrêt.", caution: "Éviter la voie IV : choc allergique possible.", source: "msdRodent" },
  { id: "atipamezole", drug: "atipamezole", kind: "antidote", species: BOTH, min: 100, max: 100, unit: "µg/kg", route: "IV ou IO", use: "Médétomidine, dexmédétomidine, xylazine", caution: REANIM, source: "recover" },
  { id: "naloxone", drug: "naloxone", kind: "antidote", species: BOTH, min: 0.04, max: 0.04, unit: "mg/kg", route: "IV ou IO", use: "Morphiniques", caution: REANIM, source: "recover" },
  { id: "flumazenil", drug: "flumazenil", kind: "antidote", species: BOTH, min: 0.01, max: 0.01, unit: "mg/kg", route: "IV ou IO", use: "Benzodiazépines (diazépam, midazolam)", caution: REANIM, source: "recover" },
  { id: "apo-im", drug: "apomorphine", kind: "vomir", species: DOG, min: 0.04, max: 0.04, unit: "mg/kg", route: "IM", use: "Faire vomir le chien", source: "msdTox" },
  { id: "apo-iv", drug: "apomorphine", kind: "vomir", species: DOG, min: 0.03, max: 0.03, unit: "mg/kg", route: "IV", use: "Faire vomir le chien", source: "msdTox" },
  { id: "h2o2", drug: "h2o2", kind: "vomir", species: DOG, min: 1, max: 2, unit: "ml/kg", route: "Par la bouche", use: "Faire vomir le chien, seulement si rien d'autre", cap: 45, caution: "Irrite l'estomac. Uniquement à 3 %, jamais plus concentrée. Interdit chez le chat.", source: "msdTox" },
  { id: "xylazine", drug: "xylazine", kind: "vomir", species: CAT, min: 0.44, max: 0.44, unit: "mg/kg", route: "IM", use: "Faire vomir le chat", caution: "Endort : antagoniser après les vomissements.", source: "msdTox" },
  { id: "dexmed", drug: "dexmedetomidine", kind: "vomir", species: CAT, min: 5, max: 10, unit: "µg/kg", route: "IM ou SC", use: "Faire vomir le chat", caution: "Endort et ralentit le cœur.", source: "msdTox" },
  { id: "charbon", drug: "charbon", kind: "charbon", species: BOTH, min: 1, max: 2, unit: "g/kg", route: "Par la bouche, en suspension", use: "Fixer le toxique", how: "Peut être répété toutes les 4 à 6 heures selon le toxique.", caution: "Pas si l'animal vomit, est déshydraté, somnolent, ou risque la fausse route. Inutile sur les métaux, l'alcool et les corrosifs.", source: "msdTox" },
];

export interface ToxProduct { key: string; name: string; examples: string; signs: string; todo: string; antidote?: string; /** Élevage : une dose par espèce. */ antidotes?: string[]; species?: ToxSpecies[]; source: ToxSource }
export const TOX_PRODUCTS: ToxProduct[] = [
  { key: "op", name: "Insecticides organophosphorés et carbamates", examples: "Produits agricoles, poudres et bains contre les tiques et les puces", signs: "Bave, larmes, vomissements, pupilles serrées, tremblements, bronches pleines, cœur lent", todo: "Produit sur la peau : laver au liquide vaisselle et à l'eau, avec des gants.", antidote: "atropine", source: "aspca" },
  { key: "avk", name: "Raticides anticoagulants", examples: "Appâts à rats : bromadiolone, brodifacoum, diféthialone", signs: "Rien pendant quelques jours, puis pâleur, toux, saignements, boiterie", todo: "Demander l'emballage. Transfuser si l'animal saigne ou est très anémié.", antidote: "vitk1", source: "msdRodent" },
  { key: "alpha2", name: "Sédatifs alpha-2", examples: "Xylazine, médétomidine, dexmédétomidine en excès", signs: "Sommeil profond, cœur lent, muqueuses pâles", todo: "Oxygène, chaleur, surveiller le cœur.", antidote: "atipamezole", source: "recover" },
  { key: "opioide", name: "Morphiniques", examples: "Fentanyl, morphine, tramadol, méthadone", signs: "Somnolence, respiration lente ; agitation possible chez le chat", todo: "Oxygène, aider la respiration.", antidote: "naloxone", source: "recover" },
  { key: "bzd", name: "Benzodiazépines", examples: "Diazépam, midazolam, médicaments du propriétaire", signs: "Somnolence, démarche titubante, parfois agitation", todo: "Surveiller la respiration et la température.", antidote: "flumazenil", source: "recover" },
  { key: "chocolat", name: "Chocolat, cacao, café, thé", examples: "Le chocolat noir et le cacao sont les plus dangereux", signs: "Agitation, vomissements, cœur rapide, tremblements, convulsions", todo: "Faire vomir si c'est récent, charbon, surveiller le cœur.", source: "aliments" },
  { key: "raisin", name: "Raisin frais ou sec", examples: "Raisins, gâteaux aux raisins", signs: "Vomissements, puis reins atteints en 1 à 3 jours", todo: "Faire vomir si c'est récent, charbon, perfuser et suivre les reins. Pas de dose sûre connue.", source: "aliments" },
  { key: "allium", name: "Oignon, ail, poireau, ciboulette", examples: "Crus, cuits, en poudre, sauces et restes de repas", signs: "Faiblesse, muqueuses pâles ou jaunes, urine foncée quelques jours après", todo: "Suivre l'hématocrite plusieurs jours, transfuser si besoin.", source: "aliments" },
  { key: "xylitol", name: "Xylitol (chien)", examples: "Chewing-gums, bonbons et dentifrices sans sucre", signs: "Hypoglycémie rapide : faiblesse, tremblements, convulsions ; foie atteint ensuite", todo: "Mesurer la glycémie tout de suite et la suivre, donner du glucose si elle baisse, suivre le foie.", species: DOG, source: "aliments" },
  { key: "alcool", name: "Alcool, pâte à pain crue", examples: "Boissons, fruits fermentés, pâte levée", signs: "Démarche ivre, somnolence, froid, ventre gonflé avec la pâte", todo: "Réchauffer, surveiller la respiration et la glycémie. Le charbon est inutile.", source: "aliments" },
  { key: "corrosif", name: "Corrosifs et produits pétroliers", examples: "Soude, javel concentrée, déboucheur, essence, pétrole, white-spirit", signs: "Bave, brûlures de la gueule, toux", todo: "NE PAS faire vomir. Rincer la gueule, protéger l'estomac, surveiller les poumons.", source: "msdTox" },
];

export const TOX_STEPS = [
  "Traiter l'animal avant le poison : respiration, circulation, convulsions, température.",
  "Identifier : nom du produit, quantité, heure, poids. Demander l'emballage.",
  "Produit sur la peau : laver au liquide vaisselle et à l'eau, avec des gants.",
  "Avant de faire vomir, vérifier : avalé il y a peu, animal bien réveillé, produit ni corrosif ni pétrolier.",
  "Faire vomir, puis charbon activé si le produit s'y fixe.",
  "Donner l'antidote s'il existe. Garder l'emballage et les vomissures pour analyse.",
];
export const TOX_AVOID = [
  "Faire vomir un animal somnolent ou qui convulse, ou après essence, soude ou javel concentrée",
  "Eau oxygénée ou apomorphine chez le chat",
  "Sel, lait, huile ou doigts dans la gorge pour faire vomir",
];
