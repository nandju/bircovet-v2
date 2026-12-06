/**
 * Aliments d'exemple : constituants analytiques publiés par les fabricants (sites consultés en décembre 2026).
 * Les compositions changent selon les pays et les lots : vérifiez toujours l'étiquette du sac avant de conseiller.
 * Les valeurs absentes de la source sont laissées vides (l'humidité est alors estimée à 9 % pour un aliment sec).
 */
import type { PetFood } from "./types";

type Ex = Omit<PetFood, "id" | "active" | "authorId" | "updatedAt" | "example">;

export const PET_FOOD_EXAMPLES: Ex[] = [
  {
    name: "Medium Adult",
    brand: "Royal Canin",
    species: "chien",
    form: "sec",
    stages: ["adulte"],
    sizes: "Moyen (11 à 25 kg)",
    values: { proteines: 25, matieres_grasses: 14, cendres: 6.3, cellulose: 1.4 },
    source: "royalcanin.com/fr, fiche Medium Adult (constituants analytiques)",
  },
  {
    name: "Medium Puppy",
    brand: "Royal Canin",
    species: "chien",
    form: "sec",
    stages: ["croissance"],
    sizes: "Moyen (11 à 25 kg adulte)",
    values: { proteines: 32, matieres_grasses: 20.4, cendres: 8.3, cellulose: 1.6, epa_dha: 0.18 },
    knownMe: 4125,
    note: "La source indique 0,18 % de DHA (pas d'EPA séparé).",
    source: "royalcanin.com/fr, fiche Puppy Medium",
  },
  {
    name: "Medium Adult Everyday Nutrition, poulet",
    brand: "Purina Pro Plan",
    species: "chien",
    form: "sec",
    stages: ["adulte"],
    sizes: "Moyen",
    values: { proteines: 26, matieres_grasses: 16, cendres: 7.5, cellulose: 2, humidite: 8, calcium: 1.32, phosphore: 0.87, omega3: 0.3, omega6: 2.1 },
    knownMe: 3895,
    source: "vetcenter.purina.fr (énergie NRC 2006 annoncée : 3 895 kcal/kg)",
  },
  {
    name: "Adult bœuf et légumes",
    brand: "Pedigree",
    species: "chien",
    form: "sec",
    stages: ["adulte"],
    values: { proteines: 20, matieres_grasses: 9, cendres: 7, cellulose: 2.5 },
    knownMe: 3530,
    source: "zooplus.fr, fiche Pedigree Adult bœuf et légumes",
  },
  {
    name: "Sterilised 37",
    brand: "Royal Canin",
    species: "chat",
    form: "sec",
    stages: ["adulte", "sterilise"],
    values: { proteines: 37, matieres_grasses: 12, cendres: 8.2, cellulose: 6.2 },
    source: "royalcanin.com/fr, fiche Sterilised 37",
  },
  {
    name: "1+ poulet",
    brand: "Whiskas",
    species: "chat",
    form: "sec",
    stages: ["adulte"],
    values: { proteines: 30, matieres_grasses: 11.5, cendres: 9.1, cellulose: 1.9, calcium: 1.5, phosphore: 0.97 },
    source: "zooplus.fr, fiche Whiskas 1+ poulet",
  },
];
