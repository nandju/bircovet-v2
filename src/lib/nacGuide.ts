/**
 * NAC et oiseaux : espèce précise et points à ne pas oublier en consultation (anamnèse, conditions de vie, examen).
 * Points tirés des chapitres « Exotic and laboratory animals » et « Nutrition » du Merck Veterinary Manual.
 * Aucune dose. À VALIDER par le vétérinaire.
 */
export interface NacKind {
  key: string;
  label: string;
  /** Espèce de la fiche patient à laquelle il se rattache. */
  species: "NAC" | "Oiseau" | "Lapin";
  history: string[];
  exam: string[];
  source: { label: string; url: string };
  /** v102 : mensurations à prendre pour cette espèce (unité), et ce qu'il faut savoir sur la pesée. */
  measures?: { key: string; label: string; unit: string }[];
  weighing?: string;
}

const MERCK_REPTILE_PROC = { label: "Merck Veterinary Manual, « Clinical procedures for reptiles »", url: "https://www.merckvetmanual.com/exotic-and-laboratory-animals/reptiles/clinical-procedures-for-reptiles" };
/** Indice de condition des tortues : masse ÷ volume de la carapace (longueur × largeur × hauteur). Nagy et al., 2002. */
export const TORTOISE_CI_SOURCE = { label: "Nagy et al., 2002, « A condition index for the desert tortoise », Chelonian Conservation and Biology", url: "https://chelonian.org/wp-content/uploads/file/CCB_Vol_4_Nos1-4(2001-2005)/Nagy_etal_2002.pdf" };
export function tortoiseCondition(m: { weight?: number; length?: number; width?: number; height?: number }) {
  if (!(m.weight! > 0 && m.length! > 0 && m.width! > 0 && m.height! > 0)) return undefined;
  const volCm3 = (m.length! / 10) * (m.width! / 10) * (m.height! / 10);
  return Math.round((m.weight! / volCm3) * 1000) / 1000;
}
const CHELONIAN_MEASURES = [
  { key: "weight", label: "Poids total, carapace comprise", unit: "g" },
  { key: "length", label: "Longueur droite de la carapace", unit: "mm" },
  { key: "width", label: "Largeur de la carapace", unit: "mm" },
  { key: "height", label: "Hauteur de la carapace", unit: "mm" },
];
const CHELONIAN_WEIGHING = "On pèse la tortue entière, carapace comprise : c'est ce poids qui sert au calcul des doses. On ne retire pas la carapace par une formule ; l'état corporel se juge en rapportant ce poids total à la longueur droite de la carapace ou à son volume (longueur × largeur × hauteur), à suivre d'une visite à l'autre sur le même animal.";

const MERCK_REPTILES = { label: "Merck Veterinary Manual, « Management and husbandry of reptiles » et « Nutrition in reptiles »", url: "https://www.merckvetmanual.com/exotic-and-laboratory-animals/reptiles/management-and-husbandry-of-reptiles" };

export const NAC_KINDS: NacKind[] = [
  {
    key: "perroquet",
    label: "Perroquet (gris du Gabon, ara, perruche, inséparable…)",
    species: "Oiseau",
    history: ["Alimentation : graines seules, mélange graines et granulés, ou granulés ; fruits et légumes", "Poids suivi chaque semaine ?", "Cage, perchoirs, sorties, exposition au soleil", "Autres oiseaux, achat récent, quarantaine"],
    exam: [
      "Observer d'abord dans la cage : respiration, mouvement de la queue, posture, fientes",
      "Note d'état (bréchet) et poids en grammes",
      "Bec et ongles : longueur, forme ; plumage : picage, barres de stress",
      "Régime tout graines : risque de carence en vitamine A, en calcium, en lysine et méthionine",
      "Gris du Gabon : sensibles au manque de calcium et de vitamine D3 (faiblesse, tremblements, convulsions)",
    ],
    source: { label: "Merck Veterinary Manual, « Nutritional diseases of pet birds » et « Nutrition in psittacines »", url: "https://www.merckvetmanual.com/exotic-and-laboratory-animals/pet-birds/nutritional-diseases-of-pet-birds" },
    measures: [{ key: "weight", label: "Poids", unit: "g" }, { key: "keel", label: "Note du bréchet (1 à 5)", unit: "/5" }],
    weighing: "Pesée en grammes, idéalement chaque semaine à la maison ; une note de bréchet de 4 sur 5 correspond déjà à l'obésité.",
  },
  {
    key: "tortue_terrestre",
    label: "Tortue terrestre",
    species: "NAC",
    history: ["Espèce exacte et âge", "Enclos : sol, abri, zone chaude et zone fraîche", "Soleil direct (non filtré par une vitre) ou lampe UVB, et depuis quand la lampe est changée", "Alimentation : végétaux, fruits, granulés ; calcium", "Dernière ponte, hibernation ou estivation"],
    exam: [
      "Poids et longueur de la carapace, à comparer aux pesées précédentes",
      "Carapace et plastron : ramollissement, déformation, pyramidage (maladie osseuse métabolique)",
      "Yeux, narines (jetage), bouche (stomatite)",
      "Cloaque, urates, palpation des fosses inguinales (œufs)",
    ],
    source: MERCK_REPTILES,
    measures: CHELONIAN_MEASURES,
    weighing: CHELONIAN_WEIGHING,
  },
  {
    key: "tortue_aquatique",
    label: "Tortue aquatique",
    species: "NAC",
    history: ["Volume d'eau, filtration, fréquence de changement de l'eau", "Zone sèche chauffée et UVB", "Alimentation (granulés, poissons, végétaux)", "Seule ou en groupe (blessures à la prise de nourriture)"],
    exam: ["Flottaison (penche d'un côté ?)", "Yeux gonflés, paupières (carence en vitamine A)", "Carapace : zones molles, ulcères", "Peau : mues, champignons"],
    source: MERCK_REPTILES,
    measures: CHELONIAN_MEASURES,
    weighing: CHELONIAN_WEIGHING,
  },
  {
    key: "serpent",
    label: "Serpent",
    species: "NAC",
    history: ["Espèce, taille, terrarium (dimensions, chauffage, gradient de température, humidité)", "Proies : vivantes, tuées ou congelées ; dernier repas", "Dernière mue complète ou non", "Qualité de l'eau du bac"],
    exam: ["Bouche : stomatite (souvent liée à de mauvaises conditions)", "Mue incomplète, lunettes oculaires retenues", "Respiration bouche ouverte, bruits", "Parasites externes (acariens)"],
    source: MERCK_REPTILE_PROC,
    measures: [{ key: "weight", label: "Poids", unit: "g" }, { key: "svl", label: "Longueur museau-cloaque", unit: "cm" }, { key: "total", label: "Longueur totale", unit: "cm" }],
    weighing: "Chaque reptile est pesé avec précision : le poids évite les surdosages (anesthésiques, aminosides). La longueur museau-cloaque permet de situer les organes et de suivre la croissance.",
  },
  {
    key: "lezard",
    label: "Lézard (iguane, agame, caméléon, gecko)",
    species: "NAC",
    history: ["Espèce, terrarium, gradient de chaleur, humidité", "UVB : type de lampe, distance, âge de la lampe ; accès au soleil", "Alimentation : insectes saupoudrés de calcium, végétaux", "Caméléons : gardés seuls ?"],
    exam: ["Mâchoire et membres : ramollissement, fractures (maladie osseuse métabolique)", "Tremblements, faiblesse", "Mues, doigts et queue (anneaux de mue)", "Cloaque, urates"],
    source: MERCK_REPTILE_PROC,
    measures: [{ key: "weight", label: "Poids", unit: "g" }, { key: "svl", label: "Longueur museau-cloaque", unit: "cm" }, { key: "total", label: "Longueur totale (queue comprise)", unit: "cm" }],
    weighing: "Pesée précise à chaque visite ; la longueur museau-cloaque se suit mieux que la longueur totale (queue parfois cassée ou régénérée).",
  },
  {
    key: "herisson",
    label: "Hérisson africain (à quatre doigts)",
    species: "NAC",
    history: ["Cage : taille, roue pleine (pas de grillage), cachette, litière", "Température ambiante (torpeur s'il a trop froid ou trop chaud)", "Alimentation : quantité, insectes ; pas de lait ni de viande crue", "Pesé chaque semaine ?"],
    exam: [
      "Observer avant de manipuler : un hérisson en forme marche le ventre décollé du sol",
      "L'examen complet demande souvent une sédation (il se met en boule)",
      "Peau et piquants : perte de piquants, croûtes, squames (acariens)",
      "Poids et état corporel (obésité fréquente) ; après 3 ans, penser au cœur (essoufflement, perte de poids)",
    ],
    source: { label: "Merck Veterinary Manual, « Management of four-toed (African pygmy) hedgehogs »", url: "https://www.merckvetmanual.com/exotic-and-laboratory-animals/hedgehogs/management-of-hedgehogs" },
    measures: [{ key: "weight", label: "Poids", unit: "g" }],
    weighing: "Pesée chaque semaine pour suivre le poids sur la durée ; chez la femelle, une prise de 50 g ou plus en 3 semaines après la mise au mâle évoque une gestation.",
  },
  {
    key: "cobaye",
    label: "Cobaye (cochon d'Inde)",
    species: "NAC",
    history: ["Foin à volonté ?", "Source de vitamine C : granulés pour cobayes (récents), légumes et fruits frais", "Gestation, nombre d'animaux", "Appétit, selles, bave"],
    exam: [
      "Le cobaye ne fabrique pas de vitamine C : carence = douleurs articulaires, saignements, dents mal implantées",
      "Dents : incisives et molaires (malocclusion, bave)",
      "Peau, pelage, plantes des pieds (pododermatite)",
      "Respiration (pneumonie fréquente chez les jeunes)",
    ],
    source: { label: "Merck Veterinary Manual, « Noninfectious diseases of guinea pigs »", url: "https://www.merckvetmanual.com/exotic-and-laboratory-animals/guinea-pigs/noninfectious-diseases-of-guinea-pigs" },
    measures: [{ key: "weight", label: "Poids", unit: "g" }],
  },
  {
    key: "lapin_compagnie",
    label: "Lapin de compagnie",
    species: "Lapin",
    history: ["Foin à volonté ?", "Granulés : quantité ; légumes ; friandises sucrées", "Selles (taille, quantité), cæcotrophes", "Stérilisé ou non"],
    exam: ["Dents : incisives et molaires", "Transit : abdomen, bruits digestifs, selles", "Poids et état corporel", "Peau, oreilles (gale), plantes des pieds"],
    source: { label: "Lebas et al., « The rabbit: husbandry, health and production », FAO", url: "https://www.fao.org/4/X5082E/X5082E06.htm" },
  },
];

export const nacKind = (key?: string) => NAC_KINDS.find((k) => k.key === key);
export const nacKindsFor = (species?: string) => NAC_KINDS.filter((k) => k.species === species);
