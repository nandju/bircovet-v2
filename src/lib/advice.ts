/**
 * Conseils aux propriétaires : catégories et exemples fournis avec Cliva.
 * Les exemples sont des textes de départ, généraux, à relire et adapter par le vétérinaire avant usage.
 */
import { fitsSpecies } from "./speciesTag";
import { FARM_ADVICE_EXAMPLES, type AdviceExample } from "./adviceFarm";
import { YOUNG_ADVICE_EXAMPLES } from "./adviceYoung";
import { normalize } from "./format";
import type { AdviceCategory, AdviceTemplate } from "./types";

export const ADVICE_CATEGORIES: Record<AdviceCategory, string> = {
  consultation: "Après la consultation",
  pathologie: "Maladie ou affection",
  adoption: "Nouvelle adoption",
  avant_chirurgie: "Avant une chirurgie",
  apres_chirurgie: "Après une chirurgie",
  alimentation: "Alimentation",
  prevention: "Prévention (vaccins, parasites)",
  elevage: "Élevage",
  naissance: "Naissance et nouveau-nés",
  biosecurite: "Biosécurité et maladies contagieuses",
  reproduction: "Reproduction",
  ration: "Rations et méthodes d'alimentation (élevage)",
  autre: "Autre",
};

const PET_EXAMPLES: AdviceExample[] = [
  {
    title: "Voyager avec son animal",
    category: "prevention",
    species: ["Chien", "Chat", "Oiseau"],
    keywords: ["voyage", "avion", "passeport", "certificat", "rage", "titrage", "demenagement"],
    body: "À préparer plusieurs semaines avant le départ :\n- Renseignez-vous sur les règles du pays d'arrivée et de la compagnie de transport (ambassade, services vétérinaires, transporteur) : elles changent d'un pays à l'autre.\n- Identification par puce électronique, posée avant le vaccin contre la rage si le pays le demande.\n- Vaccin contre la rage à jour ; certains pays exigent une prise de sang (titrage des anticorps) et un délai avant le départ.\n- Déparasitage interne et externe récent.\n- Certificat de bonne santé, établi après examen par le vétérinaire, peu de jours avant le départ.\n\nLe jour du voyage :\n- Repas léger quelques heures avant, eau disponible.\n- Caisse de transport aérée, à laquelle l'animal est habitué.\n- Gardez sur vous le carnet de santé, les certificats et la fiche de voyage remise par le cabinet.",
  },
  {
    title: "Avant la castration ou la stérilisation",
    category: "avant_chirurgie",
    species: ["Chien", "Chat"],
    keywords: ["castration", "sterilisation", "ovariectomie", "chirurgie programmee"],
    body: "La veille de l'intervention :\n- Dernier repas la veille au soir (au plus tard 20 h), puis plus de nourriture.\n- L'eau reste disponible jusqu'au matin.\n- Donnez un bain la veille si l'animal est sale.\n\nLe jour de l'intervention :\n- Venez à l'heure indiquée, animal en laisse ou en caisse.\n- Signalez tout traitement en cours, toux, vomissement ou diarrhée.\n- Prévoyez de venir le récupérer à l'heure qui vous sera indiquée.",
  },
  {
    title: "Après la castration ou la stérilisation",
    category: "apres_chirurgie",
    species: ["Chien", "Chat"],
    keywords: ["castration", "sterilisation", "ovariectomie", "post-op", "plaie chirurgicale"],
    body: "- Gardez l'animal au calme et au chaud le soir de l'intervention.\n- Petit repas le soir, puis alimentation normale le lendemain.\n- Empêchez-le de lécher la plaie : collerette ou body jusqu'au contrôle.\n- Vérifiez la plaie chaque jour : rougeur, gonflement, écoulement ou plaie ouverte = appelez-nous.\n- Pas de bain ni de jeux brusques pendant 10 jours.\n- Contrôle et retrait des fils à la date indiquée.",
  },
  {
    title: "Nouveau chiot",
    category: "adoption",
    species: ["Chien"],
    keywords: ["chiot", "adoption", "primovaccination"],
    body: "Bienvenue à votre chiot !\n- Vaccins : suivez le calendrier remis, sans sauter de rappel. Évitez les sorties avec d'autres chiens avant la fin de la primovaccination.\n- Vermifuge : toutes les 2 semaines jusqu'à 3 mois, puis chaque mois jusqu'à 6 mois.\n- Alimentation : aliment pour chiot, 3 à 4 repas par jour, eau propre à volonté. Pas d'os cuits, de chocolat ni de restes épicés.\n- Éducation : récompensez les bons comportements ; habituez-le doucement aux bruits et aux visites.\n- Venez au cabinet au moindre abattement, vomissement ou diarrhée.",
  },
  {
    title: "Nouveau chaton",
    category: "adoption",
    species: ["Chat"],
    keywords: ["chaton", "adoption"],
    body: "Bienvenue à votre chaton !\n- Vaccins et vermifuges selon le calendrier remis.\n- Aliment pour chaton, plusieurs petits repas par jour, eau propre à volonté.\n- Litière propre, dans un endroit calme, loin de la gamelle.\n- Pas de lait de vache : il donne souvent la diarrhée.\n- Pensez à la stérilisation : parlons-en à la prochaine visite.",
  },
  {
    title: "Gastro-entérite (vomissements, diarrhée)",
    category: "pathologie",
    species: ["Chien", "Chat"],
    keywords: ["gastro", "vomiss", "diarrhee", "enterite"],
    body: "- Donnez le traitement prescrit jusqu'au bout, même si l'animal va mieux.\n- Eau fraîche en petites quantités, souvent.\n- Reprenez l'alimentation progressivement : petits repas légers selon nos indications.\n- Revenez rapidement si : vomissements répétés, sang dans les selles, animal abattu ou qui ne boit plus.",
  },
  {
    title: "Plaie et pansement",
    category: "consultation",
    keywords: ["plaie", "pansement", "morsure", "abces", "blessure"],
    body: "- Gardez le pansement propre et sec ; ne le retirez pas sans avis.\n- Empêchez l'animal de lécher ou de mordiller la plaie.\n- Odeur, écoulement, gonflement ou douleur qui augmente = appelez-nous.\n- Revenez au cabinet pour le changement de pansement à la date indiquée.",
  },
  {
    title: "Bien donner un traitement",
    category: "consultation",
    body: "- Respectez les doses, les horaires et la durée inscrits sur l'ordonnance.\n- Ne donnez jamais un médicament pour humain sans avis vétérinaire.\n- En cas d'oubli, ne doublez pas la dose suivante.\n- Si l'animal vomit le comprimé ou refuse le traitement, appelez-nous.",
  },
  {
    title: "Vaccination et déparasitage du chien adulte",
    category: "prevention",
    species: ["Chien"],
    keywords: ["vaccin", "rappel", "vermifug", "tique", "puce"],
    body: "- Rappel des vaccins chaque année, rage comprise.\n- Vermifuge tous les 3 mois.\n- Traitement contre les tiques et les puces toute l'année.\n- Gardez le carnet de vaccination : il vous sera demandé pour les voyages et les pensions.",
  },
  {
    title: "Arrivée d'une bande de poussins",
    category: "elevage",
    species: ["Volaille"],
    keywords: ["poussin", "demarrage", "nouvelle bande", "mise en place"],
    body: "- Bâtiment nettoyé, désinfecté et vide depuis au moins 15 jours.\n- Chauffage allumé 24 h avant l'arrivée ; litière sèche.\n- Eau sucrée et vitamines les premiers jours, selon le programme.\n- Notez chaque jour la mortalité, la consommation d'eau et d'aliment.\n- Appelez-nous dès une mortalité anormale ou des poussins tassés sous la source de chaleur.",
  },
  {
    title: "Alimentation de l'animal en surpoids",
    category: "alimentation",
    species: ["Chien", "Chat"],
    keywords: ["surpoids", "obes", "embonpoint", "nec 7", "nec 8", "nec 9", "trop gros"],
    body: "- Pesez la ration chaque jour avec la quantité conseillée.\n- Pas de restes de table ni de friandises en dehors des récompenses prévues.\n- Promenade ou jeu chaque jour.\n- Pesée de contrôle au cabinet tous les mois.",
  },
];

/** Tous les conseils d'exemple fournis avec Cliva (compagnie, élevage, naissances, méthodes). */
export const ADVICE_EXAMPLES: AdviceExample[] = [...PET_EXAMPLES, ...FARM_ADVICE_EXAMPLES, ...YOUNG_ADVICE_EXAMPLES];

/** Espèces d'élevage (animaux de rente). */
export const FARM_SPECIES = ["Bovin", "Ovin", "Caprin", "Porcin", "Volaille", "Lapin", "Équidé", "Poisson"];
export const isFarmAdvice = (a: Pick<AdviceTemplate, "species" | "category">) => a.category === "ration" || (!!a.species?.length && a.species.every((s) => FARM_SPECIES.includes(s)));
export const isPetAdvice = (a: Pick<AdviceTemplate, "species">) => !!a.species?.length && a.species.some((s) => !FARM_SPECIES.includes(s));

/** Nettoie une liste de mots-clés (minuscules, sans accents, sans doublons). */
export const cleanKeywords = (list: string[] | undefined) => [...new Set((list ?? []).map((k) => normalize(k).trim()).filter((k) => k.length >= 3))].slice(0, 20);

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Conseils proposés d'après ce qui a été noté (motif, examen, constatations, diagnostic) :
 * un conseil remonte quand un de ses mots-clés apparaît en début de mot dans le texte.
 */
export function suggestAdvice(list: AdviceTemplate[], text: string, species?: string, max = 6): { advice: AdviceTemplate; matched: string[] }[] {
  const t = normalize(text ?? "");
  if (t.trim().length < 3) return [];
  return adviceFor(list, species)
    .map((a) => ({ advice: a, matched: (a.keywords ?? []).filter((k) => new RegExp(`(^|[^a-z0-9])${escapeRe(normalize(k))}`).test(t)) }))
    .filter((x) => x.matched.length)
    .sort((x, y) => y.matched.length - x.matched.length || (y.advice.species?.length ? 1 : 0) - (x.advice.species?.length ? 1 : 0))
    .slice(0, max);
}

/** Conseils qui conviennent à une espèce (ceux sans espèce conviennent à toutes). */
export const adviceFor = (list: AdviceTemplate[], species?: string) => list.filter((a) => a.active && (!species || fitsSpecies(a.species, species)));
