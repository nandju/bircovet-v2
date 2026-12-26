import type { Client } from "./types";

/**
 * v111 : icône d'un client. Le genre vient de la civilité (M., Mme, Mlle) : une seule information à tenir à jour.
 * Rien n'est deviné d'après le prénom. `icon` ajoute le profil (éleveur, famille, ferme…).
 */
export type ClientIconKind = "eleveur" | "famille" | "entreprise" | "ferme" | "refuge";
export type ClientGender = "homme" | "femme" | "";
export const GENDERS: { key: ClientGender; label: string; emoji: string }[] = [
  { key: "homme", label: "Homme", emoji: "👨" },
  { key: "femme", label: "Femme", emoji: "👩" },
  { key: "", label: "Non précisé", emoji: "👤" },
];
export const PROFILES: { key: ClientIconKind | ""; label: string; emoji: string }[] = [
  { key: "", label: "Personne", emoji: "👤" },
  { key: "eleveur", label: "Éleveur", emoji: "🧑‍🌾" },
  { key: "famille", label: "Famille", emoji: "👪" },
  { key: "entreprise", label: "Entreprise", emoji: "🏢" },
  { key: "ferme", label: "Ferme", emoji: "🏡" },
  { key: "refuge", label: "Refuge ou association", emoji: "🐾" },
];
type C = Pick<Client, "type" | "civility" | "icon">;
export const genderOf = (c?: C | null): ClientGender => (!c || c.type === "entreprise" || !c.civility ? "" : c.civility === "M." ? "homme" : "femme");

/** Emoji et nom lus à voix haute ; rien si ni le genre ni le profil ne sont renseignés. */
export function clientIcon(c?: C | null): { emoji: string; label: string } | undefined {
  if (!c) return undefined;
  const g = genderOf(c);
  if (c.icon === "eleveur") return g === "homme" ? { emoji: "👨‍🌾", label: "Éleveur" } : g === "femme" ? { emoji: "👩‍🌾", label: "Éleveuse" } : { emoji: "🧑‍🌾", label: "Éleveur" };
  const p = c.icon && PROFILES.find((x) => x.key === c.icon);
  if (p) return { emoji: p.emoji, label: p.label };
  if (c.type === "entreprise") return { emoji: "🏢", label: "Entreprise" };
  const x = g && GENDERS.find((y) => y.key === g);
  return x ? { emoji: x.emoji, label: x.label } : undefined;
}
