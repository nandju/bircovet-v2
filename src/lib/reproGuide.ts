/**
 * v120 : repères du dossier de reproduction (gestation, mise bas, suites) par espèce.
 * Chaque repère porte sa source ; « usage » = pratique courante sans source publiée retenue, à valider par le vétérinaire.
 * Aucune dose ici : vaccins, vermifuges et compléments restent au choix du vétérinaire.
 */
import type { YoungKey } from "./young";

export type ReproKey = Exclude<YoungKey, "volaille" | "autre">;
const MSD = "https://www.msdvetmanual.com/", MERCK = "https://www.merckvetmanual.com/";
export const REPRO_SOURCES = {
  usage: { label: "Usage courant, à valider", url: "" },
  timing: { label: "MSD Veterinary Manual, conduite de la reproduction chien et chat", url: `${MSD}management-and-nutrition/management-of-reproduction-dogs-and-cats/breeding-management-of-dogs-and-cats` },
  preg: { label: "Merck Veterinary Manual, diagnostic de gestation chienne et chatte", url: `${MERCK}management-and-nutrition/management-of-reproduction-dogs-and-cats/pregnancy-determination-in-bitches-and-queens` },
  labor: { label: "Merck Veterinary Manual, mise bas chienne et chatte", url: `${MERCK}management-and-nutrition/management-of-reproduction-dogs-and-cats/labor-delivery-and-postpartum-care-in-bitches-and-queens` },
  whelp: { label: "Merck Veterinary Manual, whelping and queening", url: `${MERCK}management-and-nutrition/management-of-reproduction-small-animals/whelping-and-queening` },
  purdueDog: { label: "Purdue Extension VA-29-W, chienne gestante", url: "https://www.extension.purdue.edu/extmedia/VA/VA-29-W.pdf" },
  mare: { label: "MSD Veterinary Manual, soins de la jument et du poulain", url: `${MSD}en-au/management-and-nutrition/health-management-interaction-horses/perinatal-mare-and-foal-care` },
  mareVac: { label: "MSD Veterinary Manual, vaccination de la poulinière", url: `${MSD}multimedia/table/example-of-vaccination-schedule-for-broodmares` },
  mareOwn: { label: "Merck Veterinary Manual, reproduction du cheval", url: `${MERCK}en-pr/horse-owners/reproductive-disorders-of-horses/management-of-reproduction-in-horses` },
  mareUs: { label: "Université de la Saskatchewan, poulinage", url: "https://vmc.usask.ca/documents/fact-sheet-foaling.pdf" },
  mareRange: { label: "Purdue Extension VA-26-W, jument gestante", url: "https://www.extension.purdue.edu/extmedia/VA/VA-26-W.pdf" },
  cowPreg: { label: "Merck Veterinary Manual, diagnostic de gestation bovin", url: `${MERCK}veterinary/management-and-nutrition/management-of-reproduction-cattle/pregnancy-determination-in-cattle` },
  cowPalp: { label: "Université du Tennessee, diagnostic de gestation", url: "https://vetmed.tennessee.edu/wp-content/uploads/sites/4/FactSheet_LACS-PregnancyDiagnosis_v2.pdf" },
  cowLab: { label: "Université du Minnesota, quand aider un vêlage", url: "https://extension.umn.edu/agriculture/animals-and-livestock/beef/when-to-help-a-cow-or-heifer-that-is-calving" },
  cowStages: { label: "Université du Minnesota, étapes du vêlage", url: "https://extension.umn.edu/node/118201" },
  ewe: { label: "MSD Veterinary Manual, reproduction du mouton", url: `${MSD}management-and-nutrition/preventative-health-care-and-husbandry-of-sheep/breeding,-parturition,-and-common-lamb-diseases-of-sheep` },
  goat: { label: "Merck Veterinary Manual, reproduction de la chèvre", url: `${MERCK}management-and-nutrition/preventative-health-care-and-husbandry-of-goats/breeding-and-parturition-of-goats` },
  smallRum: { label: "Université de l'Illinois, quand intervenir", url: "https://vetmed.illinois.edu/?p=5359" },
  sowPreg: { label: "Penn State Extension, gestation du porc", url: "https://extension.psu.edu/how-gestation-shapes-piglet-outcomes" },
  sowNsw: { label: "Local Land Services NSW, gestation et mise bas de la truie", url: "https://www.lls.nsw.gov.au/__data/assets/pdf_file/0009/1377666/Pig-Newsletter-16-Pregnancy-and-Farrowing.pdf" },
  sowLab: { label: "Université du Minnesota, soins à la mise bas", url: "https://conservancy.umn.edu/server/api/core/bitstreams/b9041cfa-ae97-4e2f-973d-37c9631b0fb8/content" },
  sowIron: { label: "Université du Missouri G2500, fer du porcelet", url: "https://extension.missouri.edu/publications/g2500" },
  rabbit: { label: "Merck Veterinary Manual, reproduction du lapin", url: `${MERCK}en-ca/all-other-pets/rabbits/breeding-and-reproduction-of-rabbits` },
  rabbitNest: { label: "Fiche d'élevage du lapin (core.ac.uk)", url: "https://core.ac.uk/download/62788381.pdf" },
  cycle: { label: "Merck Veterinary Manual, tableau du cycle de reproduction", url: `${MERCK}multimedia/table/features-of-the-reproductive-cycle` },
  mareBreed: { label: "Merck Veterinary Manual, saillie du cheval", url: `${MERCK}management-and-nutrition/management-of-reproduction-horses/breeding-in-horses` },
  catMate: { label: "Étude sur le nombre de saillies chez la chatte (PubMed 19754540)", url: "https://pubmed.ncbi.nlm.nih.gov/19754540" },
  sowAi: { label: "Gouvernement du Queensland, moment de l'insémination de la truie", url: "https://www.business.qld.gov.au/industries/farms-fishing-forestry/agriculture/animal/industries/pigs/breed/inseminate/timing" },
  rabbitUsu: { label: "Utah State University, élevage du lapin", url: "https://extension.usu.edu/small-acreage-livestock/research/rabbit-breeding-and-management-a-guide-for-producers" },
} as const;
export type ReproSource = keyof typeof REPRO_SOURCES;

export interface ReproStep {
  key: string;
  /** m : jours après la saillie ; d : jours par rapport à la date prévue ; n : jours après la naissance. */
  from: "m" | "d" | "n";
  day: number;
  label: string;
  src: ReproSource;
  /** Consigne envoyée au propriétaire, si l'étape le concerne. */
  owner?: string;
}
/** Attente à ne pas dépasser, en heures. */
export type LimitKey = "prep" | "first" | "next" | "total" | "placenta";
export interface ReproLimit { key: LimitKey; hours: number; src: ReproSource; note?: string }
export interface ReproGuide {
  key: ReproKey;
  act: string;
  /** Intervalle normal, en jours après la saillie. */
  range?: { min: number; max: number; src: ReproSource };
  steps: ReproStep[];
  limits: ReproLimit[];
  signs: string[];
  call: string[];
}
export const LIMIT_LABEL: Record<LimitKey, string> = {
  prep: "Préparation sans efforts d'expulsion",
  first: "Efforts forts sans premier petit",
  next: "Attente entre deux petits",
  total: "Durée totale de la mise bas",
  placenta: "Délivrance (placenta) après le dernier petit",
};

const CALL = ["pertes de sang abondantes ou malodorantes", "un petit visible qui ne sort pas", "mère très abattue ou qui tremble"];
const litterAfter = (moment: string): ReproStep[] => [
  { key: "n1", from: "n", day: 1, label: `Contrôle de la mère et ${moment} : mamelles, pertes, température, tétée`, src: "usage", owner: "Contrôle de la mère et des petits par la clinique." },
  { key: "n2", from: "n", day: 2, label: "Pesées deux fois par jour la première semaine ; un gain sous 10 % par jour après 24 h est un signal", src: "labor", owner: "Pesez chaque petit matin et soir pendant une semaine et envoyez-nous les poids." },
  { key: "n14", from: "n", day: 14, label: "Premier vermifuge des petits, selon le protocole de la clinique", src: "usage" },
  { key: "n28", from: "n", day: 28, label: "Début du sevrage, socialisation", src: "usage" },
  { key: "n56", from: "n", day: 56, label: "Visite de départ : examen, identification, premiers vaccins", src: "usage" },
];
const PET_LIMITS: ReproLimit[] = [
  { key: "prep", hours: 24, src: "labor" },
  { key: "first", hours: 1, src: "labor", note: "La source donne 1 à 2 h : la valeur prudente est retenue." },
  { key: "next", hours: 2, src: "labor", note: "Habituellement 30 à 60 minutes." },
  { key: "total", hours: 9, src: "labor" },
];

export const REPRO_GUIDE: Record<ReproKey, ReproGuide> = {
  chien: {
    key: "chien", act: "mise bas", range: { min: 57, max: 72, src: "purdueDog" },
    steps: [
      { key: "echo", from: "m", day: 28, label: "Échographie de gestation, battements cardiaques", src: "purdueDog", owner: "Échographie pour confirmer la gestation." },
      { key: "ration", from: "m", day: 42, label: "Adapter la ration de fin de gestation, vermifuge selon la clinique", src: "usage", owner: "Passage à l'alimentation de fin de gestation." },
      { key: "radio", from: "m", day: 56, label: "Radiographie après 55 jours pour compter les petits", src: "preg", owner: "Radiographie pour compter les petits." },
      { key: "nid", from: "d", day: -10, label: "Préparer un lieu de mise bas calme et propre", src: "usage", owner: "Installez la caisse de mise bas dans un endroit calme." },
      { key: "temp", from: "d", day: -7, label: "Prendre la température chaque jour : elle baisse avant la mise bas (autour de 37,1 °C en moyenne)", src: "whelp", owner: "Prenez la température matin et soir et notez-la. Une baisse nette annonce la mise bas : prévenez-nous." },
      ...litterAfter("des chiots"),
    ],
    limits: PET_LIMITS, signs: ["agitation, halètement", "refus de manger", "prépare son nid", "baisse de température"], call: CALL,
  },
  chat: {
    key: "chat", act: "mise bas", range: { min: 64, max: 66, src: "whelp" },
    steps: [
      { key: "echo", from: "m", day: 28, label: "Échographie de gestation", src: "usage", owner: "Échographie pour confirmer la gestation." },
      { key: "ration", from: "m", day: 42, label: "Alimentation de fin de gestation, à volonté en petites prises", src: "usage", owner: "Passage à l'alimentation de fin de gestation." },
      { key: "radio", from: "m", day: 56, label: "Radiographie après 55 jours pour compter les petits", src: "preg", owner: "Radiographie pour compter les petits." },
      { key: "nid", from: "d", day: -10, label: "Préparer un lieu de mise bas calme et propre", src: "usage", owner: "Installez une caisse garnie dans un endroit calme, porte fermée." },
      ...litterAfter("des chatons"),
    ],
    limits: PET_LIMITS, signs: ["cherche un coin calme", "miaule, se lèche beaucoup", "refus de manger"], call: CALL,
  },
  equide: {
    key: "equide", act: "poulinage", range: { min: 315, max: 365, src: "mareRange" },
    steps: [
      { key: "echo14", from: "m", day: 14, label: "Échographie précoce : gestation et recherche de jumeaux (décision avant 16 jours)", src: "mareUs", owner: "Échographie précoce, importante pour voir s'il y a des jumeaux." },
      { key: "echo25", from: "m", day: 28, label: "Échographie : battements du cœur de l'embryon", src: "mareUs", owner: "Échographie de confirmation." },
      { key: "ehv5", from: "m", day: 150, label: "Vaccin inactivé EHV-1 (rhinopneumonie), 5e mois, si disponible et indiqué", src: "mareVac", owner: "Vaccin du 5e mois." },
      { key: "ehv7", from: "m", day: 210, label: "Vaccin inactivé EHV-1, 7e mois, si disponible et indiqué", src: "mareVac", owner: "Vaccin du 7e mois." },
      { key: "ration", from: "d", day: -90, label: "Augmenter peu à peu la ration sur les 3 derniers mois", src: "mare", owner: "Augmentez peu à peu la ration, avec nos conseils." },
      { key: "ehv9", from: "m", day: 270, label: "Vaccin inactivé EHV-1, 9e mois, si disponible et indiqué", src: "mareVac", owner: "Vaccin du 9e mois." },
      { key: "vac", from: "d", day: -35, label: "Rappel tétanos et autres vaccins indiqués, 4 à 6 semaines avant ; vérifier si la vulve a été suturée (Caslick)", src: "mareVac", owner: "Rappels de vaccins avant le poulinage." },
      { key: "box", from: "d", day: -28, label: "Installer la jument sur le lieu du poulinage, au moins 4 semaines avant", src: "mareOwn", owner: "Installez la jument dans son box de poulinage : grand, propre, paille fraîche." },
      { key: "mamelle", from: "d", day: -14, label: "Surveiller la mamelle chaque jour : colostrum et cire aux trayons annoncent le poulinage", src: "mareOwn", owner: "Regardez la mamelle chaque jour. Des gouttes ou de la cire aux trayons : prévenez-nous et surveillez la nuit." },
      { key: "poulain", from: "n", day: 1, label: "Examen du poulain vers 12 h : IgG (sous 800 mg/dL, transfusion de plasma à discuter), nombril, méconium ; placenta complet", src: "mare", owner: "Visite du poulain et de la jument le jour même. Gardez le placenta dans un seau." },
      { key: "verm", from: "n", day: 2, label: "Vermifuge de la jument dans les 48 h, selon la clinique", src: "mare" },
      { key: "n7", from: "n", day: 7, label: "Fin de la surveillance rapprochée de la première semaine", src: "mare", owner: "Surveillez de près la tétée, les crottins et le nombril toute la semaine." },
      { key: "n30", from: "n", day: 30, label: "Contrôle de la jument et du poulain, croissance", src: "usage" },
    ],
    limits: [
      { key: "prep", hours: 4, src: "mare" },
      { key: "first", hours: 0.33, src: "mare", note: "La sortie du poulain prend normalement 5 à 15 minutes : au-delà, c'est une urgence." },
      { key: "placenta", hours: 3, src: "mare" },
    ],
    signs: ["mamelle gonflée, cire aux trayons", "sueurs, agitation, se regarde le flanc", "se couche et se relève"],
    call: ["une poche rouge veloutée apparaît à la place de la poche blanche", "le poulain ne tient pas debout à 2 h ou ne tète pas à 3 h", "placenta non sorti à 3 h"],
  },
  bovin: {
    key: "bovin", act: "vêlage",
    steps: [
      { key: "echo", from: "m", day: 30, label: "Échographie de gestation (28 à 32 jours)", src: "cowPreg", owner: "Échographie de gestation." },
      { key: "palp", from: "m", day: 45, label: "Palpation transrectale (possible dès 35 jours)", src: "cowPalp", owner: "Contrôle de gestation." },
      { key: "tar", from: "d", day: -60, label: "Tarissement de la vache laitière, bilan de la mamelle", src: "usage", owner: "Tarissement : on arrête la traite, avec nos conseils." },
      { key: "prepa", from: "d", day: -21, label: "Ration de préparation au vêlage, lieu propre et surveillé", src: "usage", owner: "Installez la vache dans un lieu propre et facile à surveiller." },
      { key: "colo", from: "n", day: 0, label: "Colostrum au veau dans les premières heures, soin du nombril", src: "usage", owner: "Le veau doit boire le premier lait dans les premières heures." },
      { key: "n1", from: "n", day: 1, label: "Contrôle : placenta sorti, fièvre, mamelle, relevé de la vache, veau", src: "cowStages", owner: "Visite de la vache et du veau." },
      { key: "n30", from: "n", day: 30, label: "Contrôle de l'utérus avant remise à la reproduction", src: "usage" },
    ],
    limits: [
      { key: "prep", hours: 6, src: "cowLab" },
      { key: "first", hours: 0.5, src: "cowLab", note: "Sans progrès : 30 minutes chez la vache, 60 minutes chez la génisse." },
      { key: "placenta", hours: 24, src: "cowStages" },
    ],
    signs: ["s'isole du troupeau", "queue relevée", "se couche et se relève", "poche des eaux visible"], call: ["seule la queue ou une seule patte est visible", "vache couchée qui ne se relève plus", ...CALL.slice(0, 1)],
  },
  ovin: {
    key: "ovin", act: "agnelage",
    steps: [
      { key: "echo", from: "m", day: 50, label: "Échographie avec comptage (idéal entre 40 et 70 jours)", src: "ewe", owner: "Échographie pour savoir combien d'agneaux sont attendus." },
      { key: "ration", from: "d", day: -49, label: "Augmenter la ration du dernier tiers : prévenir la toxémie de gestation", src: "ewe", owner: "Augmentez la ration, surtout si plusieurs agneaux sont attendus." },
      { key: "vac", from: "d", day: -35, label: "Rappel des vaccins de la mère (clostridies) pour enrichir le colostrum", src: "usage", owner: "Rappel de vaccin de la mère." },
      { key: "box", from: "d", day: -7, label: "Case d'agnelage propre et sèche", src: "usage", owner: "Préparez une case propre et sèche." },
      { key: "n0", from: "n", day: 0, label: "Colostrum, nombril, réchauffer les agneaux faibles", src: "usage", owner: "Vérifiez que chaque agneau tète tout de suite." },
      { key: "n1", from: "n", day: 1, label: "Contrôle : placenta sorti, mamelle, agneaux", src: "usage" },
      { key: "n60", from: "n", day: 60, label: "Sevrage, vaccins et vermifuge des agneaux selon la clinique", src: "usage" },
    ],
    limits: [{ key: "first", hours: 0.5, src: "smallRum" }, { key: "next", hours: 0.5, src: "smallRum" }, { key: "placenta", hours: 12, src: "goat", note: "Valeur donnée pour la chèvre." }],
    signs: ["s'isole, gratte le sol", "mamelle tendue", "se couche et se relève"], call: ["tête sans pattes, ou une seule patte visible", ...CALL.slice(0, 1), "brebis couchée qui ne mange plus avant terme"],
  },
  caprin: {
    key: "caprin", act: "chevrotage",
    steps: [
      { key: "echo", from: "m", day: 50, label: "Échographie avec comptage (idéal entre 40 et 70 jours)", src: "goat", owner: "Échographie pour savoir combien de chevreaux sont attendus." },
      { key: "ration", from: "d", day: -50, label: "Augmenter la ration du dernier tiers", src: "goat", owner: "Augmentez la ration, surtout si plusieurs chevreaux sont attendus." },
      { key: "vac", from: "d", day: -35, label: "Vaccins de la mère 4 à 6 semaines avant (clostridies)", src: "goat", owner: "Rappel de vaccin de la mère." },
      { key: "box", from: "d", day: -7, label: "Case propre et sèche, tonte de l'arrière-train si besoin", src: "goat", owner: "Préparez une case propre et sèche." },
      { key: "n0", from: "n", day: 0, label: "Les chevreaux se lèvent et tètent dans les 30 minutes ; soin du nombril", src: "goat", owner: "Chaque chevreau doit téter dans la demi-heure. Sinon, appelez-nous." },
      { key: "n1", from: "n", day: 1, label: "Contrôle : placenta sorti, mamelle, chevreaux", src: "usage" },
      { key: "n60", from: "n", day: 60, label: "Sevrage, vaccins et vermifuge des chevreaux selon la clinique", src: "usage" },
    ],
    limits: [{ key: "first", hours: 0.5, src: "smallRum", note: "Merck admet jusqu'à 1 heure d'efforts forts : la valeur prudente est retenue." }, { key: "next", hours: 0.5, src: "smallRum" }, { key: "placenta", hours: 12, src: "goat" }],
    signs: ["s'isole, bêle, gratte le sol", "mamelle tendue", "se couche et se relève"], call: ["tête sans pattes, ou une seule patte visible", ...CALL.slice(0, 1)],
  },
  porcin: {
    key: "porcin", act: "mise bas", range: { min: 111, max: 120, src: "sowNsw" },
    steps: [
      { key: "echo", from: "m", day: 30, label: "Échographie de gestation (28 à 35 jours)", src: "sowPreg", owner: "Échographie de gestation." },
      { key: "vac", from: "d", day: -21, label: "Vermifuge et vaccins de la truie, 2 à 4 semaines avant", src: "sowNsw", owner: "Vermifuge et vaccins de la truie." },
      { key: "loge", from: "d", day: -10, label: "Loge de mise bas propre, truie séparée 1 à 2 semaines avant", src: "sowNsw", owner: "Mettez la truie seule dans une loge propre, avec de la paille courte." },
      { key: "n0", from: "n", day: 0, label: "Colostrum et chaleur pour tous les porcelets", src: "usage", owner: "Chaque porcelet doit téter et rester au chaud." },
      { key: "n3", from: "n", day: 3, label: "Fer des porcelets, à la dose fixée par la clinique", src: "sowIron", owner: "Injection de fer aux porcelets." },
      { key: "n28", from: "n", day: 28, label: "Sevrage, retour en chaleur de la truie à surveiller", src: "usage" },
    ],
    limits: [{ key: "next", hours: 0.5, src: "sowLab" }],
    signs: ["prépare son nid", "agitation", "lait à la mamelle"], call: ["la truie pousse sans porcelet", "la truie ne mange plus ou n'a pas de lait", ...CALL.slice(0, 1)],
  },
  lapin: {
    key: "lapin", act: "mise bas", range: { min: 31, max: 33, src: "rabbit" },
    steps: [
      { key: "palp", from: "m", day: 12, label: "Palpation de l'abdomen", src: "rabbit", owner: "Palpation pour confirmer la gestation." },
      { key: "nid", from: "m", day: 28, label: "Boîte à nid garnie, 2 à 3 jours avant", src: "rabbitNest", owner: "Mettez la boîte à nid garnie de paille ou de foin propre." },
      { key: "j32", from: "m", day: 32, label: "Pas de mise bas au 32e jour : examen, déclenchement à discuter", src: "rabbit", owner: "Si la lapine n'a pas mis bas ce jour, appelez-nous." },
      { key: "n1", from: "n", day: 1, label: "Contrôler le nid : lapereaux au chaud, retirer les morts", src: "usage", owner: "Vérifiez le nid une fois par jour, vite et sans bruit." },
      { key: "n30", from: "n", day: 30, label: "Sevrage selon la conduite d'élevage", src: "usage" },
    ],
    limits: [], signs: ["arrache ses poils", "garnit son nid"], call: ["aucune mise bas au 32e jour", ...CALL.slice(0, 1)],
  },
};

/** v122 : répéter l'accouplement. `hours` : intervalle proposé d'abord, toujours modifiable. */
export const REPRO_REPEAT: Record<ReproKey, { hours: number; text: string; src: ReproSource }> = {
  chien: { hours: 48, text: "En général deux saillies, entre le 3e et le 6e jour après le jour zéro. Semence réfrigérée : 3e et 5e, ou 4e et 6e jour.", src: "timing" },
  chat: { hours: 4, text: "C'est l'accouplement qui déclenche l'ovulation : trois saillies le même jour ont mieux réussi qu'une seule.", src: "catMate" },
  equide: { hours: 48, text: "À partir du 2e ou 3e jour des chaleurs, un jour sur deux, jusqu'à l'ovulation ou la fin des chaleurs.", src: "mareBreed" },
  bovin: { hours: 12, text: "Chaleurs courtes, environ 18 h : inséminer de leur milieu jusqu'à 6 h après leur fin. L'intervalle de 12 h est un usage, à valider.", src: "cycle" },
  ovin: { hours: 12, text: "Meilleur moment : 18 à 20 h après le début des chaleurs. L'intervalle de 12 h est un usage, à valider.", src: "cycle" },
  caprin: { hours: 24, text: "Une fois par jour pendant les chaleurs.", src: "cycle" },
  porcin: { hours: 12, text: "Deux inséminations : la première 8 à 12 h après l'immobilité, la seconde 8 à 16 h plus tard.", src: "sowAi" },
  lapin: { hours: 12, text: "Plusieurs saillies sont possibles, de préférence dans les deux premiers jours.", src: "rabbitUsu" },
};

const short = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
export const guideHash = (k: ReproKey) => short(JSON.stringify(REPRO_GUIDE[k]));
export const isReproKey = (k: YoungKey): k is ReproKey => k in REPRO_GUIDE;
