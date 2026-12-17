/**
 * Calendriers de synchronisation des chaleurs et de mise à la reproduction par lot.
 * Seulement les étapes et leurs jours, jamais les doses : le produit, la dose et la voie sont prescrits
 * par le vétérinaire selon l'AMM du médicament. À valider avant usage.
 */
export interface ReproStep { day: number; hours?: number; label: string }
export interface ReproProtocol {
  key: string;
  species: string;
  label: string;
  steps: ReproStep[];
  /** Jours après la mise à la reproduction pour contrôler la gestation, et durée moyenne de gestation. */
  checkDay: number;
  gestationDays: number;
  tips: string[];
  source: { label: string; url: string };
}

export const REPRO_PROTOCOLS: ReproProtocol[] = [
  {
    key: "ovsynch",
    species: "Bovin",
    label: "Vaches : Ovsynch (insémination à heure fixe)",
    steps: [
      { day: 0, label: "GnRH (1re injection)" },
      { day: 7, label: "Prostaglandine F2α" },
      { day: 9, label: "GnRH (2e injection)" },
      { day: 10, label: "Insémination 0 à 20 h après la 2e GnRH, chaleurs vues ou non" },
    ],
    checkDay: 35,
    gestationDays: 283,
    tips: [
      "Vaches cyclées, en bon état corporel ; noter la note d'état au jour 0.",
      "Respecter les heures : la réussite dépend du bon intervalle entre la prostaglandine, la 2e GnRH et l'insémination.",
      "Contrôle de gestation (échographie ou palpation) à partir de 30 à 35 jours ; les vides repartent dans un nouveau lot.",
    ],
    source: { label: "Merck Veterinary Manual, « Hormonal control of the estrous cycle in cattle » (Pursley et al., 1995)", url: "https://www.merckvetmanual.com/reproductive-system/hormonal-control-of-the-estrous-cycle/hormonal-control-of-the-estrous-cycle-in-cattle" },
  },
  {
    key: "pgf2_double",
    species: "Bovin",
    label: "Vaches : double prostaglandine (insémination sur chaleurs vues)",
    steps: [
      { day: 0, label: "Prostaglandine F2α (1re injection)" },
      { day: 14, label: "Prostaglandine F2α (2e injection, 12 à 14 jours après)" },
      { day: 16, label: "Surveiller les chaleurs et inséminer sur chaleurs vues" },
    ],
    checkDay: 35,
    gestationDays: 283,
    tips: ["Le délai jusqu'aux chaleurs varie davantage qu'avec Ovsynch : la détection des chaleurs est indispensable."],
    source: { label: "Merck Veterinary Manual, « Hormonal control of the estrous cycle in cattle »", url: "https://www.merckvetmanual.com/reproductive-system/hormonal-control-of-the-estrous-cycle/hormonal-control-of-the-estrous-cycle-in-cattle" },
  },
  {
    key: "sevrage_groupe",
    species: "Porcin",
    label: "Truies : sevrage groupé le même jour",
    steps: [
      { day: 0, label: "Sevrage de toutes les truies du lot" },
      { day: 3, label: "Détection des chaleurs 2 fois par jour, en présence du verrat" },
      { day: 4, label: "Chaleurs attendues entre le 4e et le 6e jour chez la plupart des truies" },
      { day: 7, label: "Truies non vues en chaleur : à signaler au vétérinaire" },
    ],
    checkDay: 24,
    gestationDays: 114,
    tips: [
      "Chaleurs au 3e jour : souvent 3 inséminations ; au 4e–5e jour : 2 ; au 6e jour : parfois une seule.",
      "Contact avec un verrat adulte : c'est le meilleur révélateur des chaleurs (réflexe d'immobilité).",
      "Saison chaude : plus de retards de chaleurs ; ombre, eau fraîche et ventilation.",
    ],
    source: { label: "Merck Veterinary Manual, « Breeding management of pigs » (R. V. Knox, 2026)", url: "https://www.merckvetmanual.com/management-and-nutrition/management-of-reproduction-pigs/breeding-management-of-pigs" },
  },
  {
    key: "lapine_42j",
    species: "Lapin",
    label: "Lapines : bande unique, rythme de 42 jours",
    steps: [
      { day: -7, label: "Stimulation lumineuse : passer à 16 h de lumière par jour (environ 7 jours avant l'IA)" },
      { day: 0, label: "Insémination (11 jours après la mise bas pour les lapines allaitantes)" },
      { day: 14, label: "Palpation : contrôle de gestation" },
      { day: 28, label: "Pose des boîtes à nid" },
      { day: 31, label: "Mises bas attendues" },
      { day: 42, label: "Insémination suivante (lapines allaitantes, 11 jours après la mise bas)" },
    ],
    checkDay: 14,
    gestationDays: 31,
    tips: [
      "Toutes les lapines du lot sont inséminées le même jour : vide sanitaire possible entre deux bandes.",
      "Les lapines à 10–11 jours après la mise bas sont plus fertiles qu'à 3–4 jours.",
      "Hormone d'induction de l'ovulation au moment de l'IA : produit et dose selon la prescription du vétérinaire.",
    ],
    source: { label: "Theau-Clément M., INRA, World Rabbit Science (biostimulation et rythme de 42 jours)", url: "https://riunet.upv.es/bitstream/10251/79153/3/5155-24296-1-PB.pdf" },
  },
  {
    key: "libre",
    species: "Autre",
    label: "Mise à la reproduction simple (saillie ou IA sur chaleurs vues)",
    steps: [{ day: 0, label: "Mise à la reproduction" }],
    checkDay: 30,
    gestationDays: 0,
    tips: ["Notez chaque saillie ou insémination, puis le résultat : Cliva calcule les taux du lot."],
    source: { label: "Calendrier libre défini par le vétérinaire", url: "" },
  },
];

/** Durées moyennes de gestation (jours) pour les espèces sans protocole dédié : à valider. */
export const GESTATION_DAYS: Record<string, number> = { Bovin: 283, Porcin: 114, Lapin: 31, Ovin: 150, Caprin: 150, Équidé: 340 };

export function batchStats(b: { females: { result?: string; services: string[]; bornAlive?: number; bornDead?: number; birthDate?: string }[] }) {
  const served = b.females.filter((f) => f.services.length > 0).length;
  const checked = b.females.filter((f) => f.result && f.result !== "non_controlee").length;
  const pregnant = b.females.filter((f) => f.result === "gestante").length;
  const births = b.females.filter((f) => f.birthDate).length;
  const alive = b.females.reduce((t, f) => t + (f.bornAlive ?? 0), 0);
  const dead = b.females.reduce((t, f) => t + (f.bornDead ?? 0), 0);
  return {
    total: b.females.length,
    served,
    checked,
    pregnant,
    /** Taux de gestation sur les femelles contrôlées. */
    pregnancyRate: checked ? pregnant / checked : undefined,
    births,
    /** Taux de mise bas sur les femelles mises à la reproduction. */
    birthRate: served ? births / served : undefined,
    alive,
    dead,
    perBirth: births ? alive / births : undefined,
  };
}

export const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
