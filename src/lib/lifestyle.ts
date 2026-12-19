/**
 * Mode de vie de l'animal : hygiène (bains, produits), alimentation, milieu de vie et comportement.
 * Les choix proposés servent à saisir vite ; tout reste modifiable en texte libre.
 */
import type { Lifestyle } from "./types";

export const BATH_FREQUENCIES = ["Jamais", "Moins d'une fois par mois", "1 fois par mois", "2 fois par mois", "1 fois par semaine", "Plusieurs fois par semaine", "Tous les jours"];
export const BATH_PRODUCTS = ["Shampooing pour chien ou chat", "Shampooing humain", "Savon de ménage", "Savon antiseptique", "Shampooing antiparasitaire", "Eau seule", "Produit vétérinaire prescrit"];
export const HOME_PRODUCTS = ["Antiparasitaire externe (pipette, collier)", "Vermifuge", "Compléments alimentaires", "Remède traditionnel", "Médicament humain", "Rien"];
export const HOUSING = ["Dans la maison", "Dans la cour", "Attaché", "En liberté dans le quartier", "En cage ou enclos", "Avec d'autres animaux", "Avec des enfants", "Sort en promenade"];
export const BEHAVIOR_HOME = ["Calme", "Joueur", "Stressé", "Craintif", "Anxieux quand il est seul", "Agressif avec les inconnus", "Agressif avec les autres animaux", "Protecteur", "Obéissant"];
export const BEHAVIOR_ISSUES = ["Aboiements ou miaulements excessifs", "Destructions", "Malpropreté", "Morsures", "Fugues", "Léchage excessif", "Peur des bruits", "Tire en laisse", "Mange ses excréments", "Aucun trouble signalé"];
export const TRAINING_LABELS: Record<NonNullable<Lifestyle["training"]>, string> = { non: "Pas prévu", souhaite: "Le propriétaire le souhaite", en_cours: "En cours", fait: "Déjà éduqué" };
export const PHOTO_KINDS: Record<string, string> = { produit: "Produit utilisé", aliment: "Aliment", composition: "Composition de l'aliment", milieu: "Milieu de vie", autre: "Autre" };

const has = (l?: Lifestyle) => !!l && Object.entries(l).some(([, v]) => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== ""));
export const lifestyleFilled = has;

/** Résumé en une ou quelques lignes, pour le dossier, l'impression et la liste. */
export function lifestyleText(l?: Lifestyle): string[] {
  if (!has(l)) return [];
  const out: string[] = [];
  for(const m of l?.meals??[])if(m.food||m.amount||m.frequency)out.push([m.food,m.amount,m.frequency].filter(Boolean).join(" · "));
  if(l?.waterIntake)out.push("Eau · "+l.waterIntake);
  if (l!.bathFrequency || l!.bathProducts) out.push(`Bains : ${[l!.bathFrequency, l!.bathProducts].filter(Boolean).join(", avec ")}`);
  if (l!.homeProducts) out.push(`Produits à la maison : ${l!.homeProducts}`);
  if (l!.foodName || l!.foodQuantity || l!.mealsPerDay) out.push(`Alimentation : ${[l!.foodName, l!.foodQuantity, l!.mealsPerDay ? `${l!.mealsPerDay} repas par jour` : ""].filter(Boolean).join(" · ")}${l!.foodNotes ? ` (${l!.foodNotes})` : ""}`);
  if (l!.housing?.length) out.push(`Milieu de vie : ${l!.housing.join(", ").toLowerCase()}`);
  if (l!.behaviorHome?.length) out.push(`Comportement à la maison : ${l!.behaviorHome.join(", ").toLowerCase()}`);
  if (l!.behaviorIssues?.length) out.push(`Troubles signalés : ${l!.behaviorIssues.join(", ").toLowerCase()}`);
  if (l!.training) out.push(`Éducation ou dressage : ${TRAINING_LABELS[l!.training].toLowerCase()}`);
  if (l!.behaviorNotes) out.push(`Comportement : ${l!.behaviorNotes}`);
  return out;
}

/** Ce qui mérite l'attention du vétérinaire (hygiène inadaptée, troubles, stress). */
export function lifestyleFlags(l?: Lifestyle): string[] {
  if (!l) return [];
  const f: string[] = [];
  if (/humain|menage/i.test((l.bathProducts ?? "").normalize("NFD").replace(/[̀-ͯ]/g, ""))) f.push("Produit de bain non adapté à la peau de l'animal");
  if (["Tous les jours", "Plusieurs fois par semaine"].includes(l.bathFrequency ?? "")) f.push("Bains très fréquents : risque d'irritation de la peau");
  if (/medicament humain/i.test((l.homeProducts ?? "").normalize("NFD").replace(/[̀-ͯ]/g, ""))) f.push("Médicament humain donné à la maison : demander lequel");
  const issues = (l.behaviorIssues ?? []).filter((x) => x !== "Aucun trouble signalé");
  if (issues.length) f.push(`Trouble du comportement signalé : ${issues.join(", ").toLowerCase()}`);
  if ((l.behaviorHome ?? []).some((x) => /stress|craintif|anxieux|agressif/i.test(x))) f.push("Stress ou agressivité à la maison");
  if (l.training === "souhaite") f.push("Éducation souhaitée : proposer un conseil ou une orientation");
  return f;
}
