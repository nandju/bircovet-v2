import { speciesOf } from "./farmProfile";

/**
 * v134 : textes de prophylaxie propres à chaque espèce (point de départ, exemples, conseils imprimés).
 * Les conseils sont généraux, sans dose, et modifiables dans chaque modèle : le vétérinaire les valide.
 */
export interface ProphyGuide {
  /** Points de départ proposés, le plus courant en premier. */
  starts: string[];
  help: string;
  name: string;
  category: string;
  action: string;
  /** Conseils remis au propriétaire ou à l'éleveur, un par ligne. */
  advice: string[];
  /** Repères publiés, pour l'équipe seulement (jamais imprimés). */
  refs?: { text: string; source: string; url: string }[];
}

const PROGRAM = "Début du programme (J0)";
const REACTION = "Après un vaccin, un peu de fatigue pendant un jour est possible. Si la face gonfle, si l'animal vomit ou devient très faible, appelez-nous tout de suite.";
const HERD = [
  "Respectez les dates. Traitez tous les animaux du groupe le même jour.",
  "Notez chaque traitement dans le cahier d'élevage : date, produit, animaux.",
];

const GUIDES: Record<string, ProphyGuide> = {
  Volaille: {
    starts: ["Arrivée des poussins (J1)", "Éclosion (J0)", PROGRAM],
    help: "J1 = jour d'arrivée des poussins. Semaine 1 = du 1er au 7e jour.",
    name: "Poulets de chair (45 jours)", category: "Poulets de chair, pondeuses…", action: "Vaccin Newcastle",
    advice: [
      "Respectez les dates, les doses et les délais d'attente pour la viande et les œufs.",
      "Vaccin dans l'eau : eau propre, sans désinfectant ni chlore, à boire dans le temps indiqué par votre vétérinaire.",
      "Vaccinez seulement des oiseaux en bonne santé. Gardez les vaccins au froid jusqu'à l'emploi.",
      "En cas de mortalité, de baisse d'appétit ou de ponte, appelez le cabinet sans attendre la prochaine action.",
    ],
  },
  Bovin: {
    starts: [PROGRAM, "Naissance du veau (J0)", "Arrivée des animaux (J0)"],
    help: "J0 = début du programme du troupeau, ou naissance du veau. Semaine 2 = deux semaines après (J14).",
    name: "Bovins : programme annuel", category: "Troupeau, veaux, vaches laitières…", action: "Déparasitage interne",
    advice: [...HERD, "Respectez les délais d'attente pour le lait et la viande.", "Gardez les animaux achetés à part avant de les mettre avec le troupeau.", "En cas d'avortement, de mort subite ou de fièvre chez plusieurs animaux, appelez le cabinet tout de suite. Ne touchez pas un cadavre suspect."],
  },
  Ovin: {
    starts: [PROGRAM, "Naissance de l'agneau (J0)", "Arrivée des animaux (J0)"],
    help: "J0 = début du programme du troupeau, ou naissance de l'agneau. Semaine 2 = deux semaines après (J14).",
    name: "Moutons : programme annuel", category: "Troupeau, agneaux, béliers…", action: "Vaccin PPR",
    advice: [...HERD, "Respectez les délais d'attente pour la viande et le lait.", "Signalez les brebis pleines avant tout traitement.", "En cas de toux, de diarrhée ou d'avortements chez plusieurs moutons, appelez le cabinet sans attendre."],
  },
  Caprin: {
    starts: [PROGRAM, "Naissance du chevreau (J0)", "Arrivée des animaux (J0)"],
    help: "J0 = début du programme du troupeau, ou naissance du chevreau. Semaine 2 = deux semaines après (J14).",
    name: "Chèvres : programme annuel", category: "Troupeau, chevreaux, boucs…", action: "Vaccin PPR",
    advice: [...HERD, "Respectez les délais d'attente pour la viande et le lait.", "Signalez les chèvres pleines avant tout traitement.", "En cas de toux, de diarrhée ou d'avortements chez plusieurs chèvres, appelez le cabinet sans attendre."],
  },
  Porcin: {
    starts: ["Naissance (J0)", "Sevrage (J0)", "Arrivée des porcelets (J1)", PROGRAM],
    help: "J0 = naissance ou sevrage des porcelets. Semaine 4 = quatre semaines après (J28).",
    name: "Porcelets : de la naissance à l'engraissement", category: "Porcelets, truies, engraissement…", action: "Déparasitage",
    advice: [...HERD, "Respectez les délais d'attente pour la viande.", "Limitez les visites, et faites changer de bottes et de tenue avant d'entrer.", "En cas de fièvre, de taches rouges ou de morts brutales, appelez le cabinet tout de suite et ne vendez aucun porc."],
  },
  Lapin: {
    starts: ["Naissance (J0)", "Sevrage (J0)", PROGRAM],
    help: "J0 = naissance ou sevrage des lapereaux. Semaine 5 = cinq semaines après (J35).",
    name: "Lapereaux : du sevrage à la vente", category: "Lapereaux, reproducteurs…", action: "Vaccin VHD",
    advice: ["Respectez les dates, et les délais d'attente si les lapins sont destinés à la viande.", "Changez l'aliment petit à petit, sur plusieurs jours.", "Un lapin qui ne mange plus ou ne fait plus de crottes : appelez le jour même.", "Ne donnez aucun médicament prévu pour une autre espèce sans notre accord."],
  },
  Poisson: {
    starts: ["Mise en charge du bassin (J0)", PROGRAM],
    help: "J0 = mise en charge du bassin (arrivée des alevins). Semaine 2 = deux semaines après (J14).",
    name: "Tilapia : suivi du bassin", category: "Tilapia, silure, alevins…", action: "Contrôle de la qualité de l'eau",
    advice: ["Contrôlez l'eau avant tout traitement : beaucoup de problèmes viennent d'elle.", "Notez chaque jour les morts, l'aliment donné et la température.", "Respectez les délais d'attente avant la vente.", "Des poissons qui viennent respirer en surface ou des morts en hausse : appelez-nous tout de suite."],
  },
  "Équidé": {
    starts: [PROGRAM, "Naissance du poulain (J0)", "Arrivée à l'écurie (J0)"],
    help: "J0 = début du programme, ou naissance du poulain. Semaine 4 = quatre semaines après (J28).",
    name: "Cheval : programme annuel", category: "Adulte, poulain, jument…", action: "Vaccin tétanos",
    advice: ["Gardez le carnet du cheval à jour et montrez-le à chaque visite.", "Prévoyez un travail léger après un vaccin.", "Signalez une jument pleine avant tout traitement.", REACTION, "Un cheval qui se roule, se regarde le flanc ou ne mange plus : appelez tout de suite."],
  },
  Chien: {
    starts: ["Naissance (J0)", "Première visite (J0)", "Arrivée à la maison (J0)"],
    help: "J0 = naissance du chiot, ou première visite. Semaine 6 = le chiot a 6 semaines (J42).",
    name: "Chiot : vaccins et déparasitages", category: "Chiot, adulte, senior…", action: "Vaccin CHPPiL",
    advice: ["Respectez les dates : un rappel en retard peut laisser votre chien mal protégé.", "Tant que les vaccins ne sont pas terminés, évitez les chiens inconnus et les lieux où ils font leurs besoins.", "Apportez le carnet de vaccination à chaque visite.", REACTION, "Ne donnez pas de vermifuge ni d'antipuces sans connaître le poids du jour."],
    refs: [
      { text: "Vermifuger dès l'âge de 2 semaines, puis toutes les 2 semaines jusqu'à 2 semaines après le sevrage, puis chaque mois jusqu'à 6 mois.", source: "ESCCAP", url: "https://www.esccap.org/uploads/docs/df8ba4rq_1337_ESCCAP_GL1_FR__Standalone_Deworming_Flow_Charts_v1_Dogs.pdf" },
      { text: "Vaccins essentiels : dernière injection du chiot à 16 semaines (J112) ou plus.", source: "WSAVA 2024", url: "https://wsava.org/wp-content/uploads/2024/05/2024-Guidelines-for-the-Vaccination-of-Dogs-and-Cats.pdf" },
    ],
  },
  Chat: {
    starts: ["Naissance (J0)", "Première visite (J0)", "Arrivée à la maison (J0)"],
    help: "J0 = naissance du chaton, ou première visite. Semaine 8 = le chaton a 8 semaines (J56).",
    name: "Chaton : vaccins et déparasitages", category: "Chaton, adulte, senior…", action: "Vaccin typhus + coryza",
    advice: ["Respectez les dates : un rappel en retard peut laisser votre chat mal protégé.", "Gardez le chaton à l'intérieur tant que les vaccins ne sont pas terminés.", "Transportez-le dans une caisse fermée, avec son carnet.", REACTION, "N'utilisez jamais sur un chat un antipuces prévu pour le chien : certains sont mortels pour lui."],
    refs: [
      { text: "Vermifuger dès l'âge de 3 semaines, puis toutes les 2 semaines jusqu'à 2 semaines après le sevrage, puis chaque mois jusqu'à 6 mois.", source: "ESCCAP", url: "https://www.esccap.org/uploads/docs/e5e5y7tc_1337_ESCCAP_GL1_FR__Standalone_Deworming_Flow_Charts_v1_Cats.pdf" },
      { text: "Vaccins essentiels : dernière injection du chaton à 16 semaines (J112) ou plus.", source: "WSAVA 2024", url: "https://wsava.org/wp-content/uploads/2024/05/2024-Guidelines-for-the-Vaccination-of-Dogs-and-Cats.pdf" },
    ],
  },
  Autre: {
    starts: [PROGRAM, "Naissance (J0)", "Première visite (J0)"],
    help: "J0 = début du programme. Semaine 2 = deux semaines après (J14).",
    name: "Programme de suivi", category: "Jeune, adulte…", action: "Contrôle",
    advice: ["Respectez les dates et les doses indiquées par votre vétérinaire.", "Ne donnez aucun médicament prévu pour une autre espèce sans notre accord.", "Si l'animal ne mange plus ou change de comportement, appelez le cabinet."],
  },
};

export function guideKey(species: string): string {
  if (GUIDES[species]) return species;
  if (/chien|chiot|canin/i.test(species)) return "Chien";
  if (/\bchat|f[ée]lin/i.test(species)) return "Chat";
  const s = speciesOf(species);
  return GUIDES[s] ? s : "Autre";
}
export const guideOf = (species: string): ProphyGuide => GUIDES[guideKey(species)]!;
export const defaultAdvice = (species: string) => guideOf(species).advice.join("\n");
/** Conseils à imprimer : ceux du modèle s'ils ont été écrits, sinon ceux de l'espèce. */
export const adviceLines = (species: string, advice?: string) => (advice ?? defaultAdvice(species)).split("\n").map((x) => x.trim()).filter(Boolean);

const YOUNG: [RegExp, string[]][] = [
  [/poussin|poulette|éclosion|bande/i, ["Volaille"]], [/chiot/i, ["Chien"]], [/chaton/i, ["Chat"]], [/veau/i, ["Bovin"]], [/agneau/i, ["Ovin"]], [/chevreau/i, ["Caprin"]],
  [/porcelet/i, ["Porcin"]], [/lapereau/i, ["Lapin"]], [/alevin|bassin/i, ["Poisson"]], [/poulain|écurie/i, ["Équidé"]],
];
/** Le point de départ parle d'une autre espèce (« arrivée des poussins » dans une fiche de chiot). */
export function wrongStart(species: string, label: string): boolean {
  const k = guideKey(species);
  return YOUNG.some(([re, ok]) => re.test(label) && !ok.includes(k));
}
