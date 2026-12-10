import type { BirthPrecision } from "./types";

/**
 * Date de naissance souple : jour exact, mois et année, année seule, ou âge donné par le propriétaire.
 * La date enregistrée reste une date complète (utile aux calculs) ; la précision dit ce qui est vraiment connu.
 */
export interface BirthValue {
  precision: BirthPrecision;
  /** jour : AAAA-MM-JJ ; mois : AAAA-MM ; annee : AAAA. */
  value: string;
  /** Âge déclaré (précision « age »). */
  years?: number;
  months?: number;
}

export const BIRTH_PRECISIONS: { key: BirthPrecision; label: string }[] = [
  { key: "jour", label: "Date exacte" },
  { key: "mois", label: "Mois et année" },
  { key: "annee", label: "Année" },
  { key: "age", label: "Âge" },
];

const pad = (n: number) => String(n).padStart(2, "0");

/** Date enregistrée : milieu du mois ou de l'année quand le jour n'est pas connu. */
export function birthDateOf(v: BirthValue, today: string): string {
  if (v.precision === "jour") return /^\d{4}-\d{2}-\d{2}$/.test(v.value) ? v.value : "";
  if (v.precision === "mois") return /^\d{4}-\d{2}$/.test(v.value) ? `${v.value}-15` : "";
  if (v.precision === "annee") return /^\d{4}$/.test(v.value) && Number(v.value) > 1980 ? `${v.value}-07-01` : "";
  const y = Math.max(0, Math.floor(v.years ?? 0));
  const m = Math.max(0, Math.floor(v.months ?? 0));
  if (!y && !m) return "";
  const d = new Date(`${today}T12:00:00`);
  d.setMonth(d.getMonth() - (y * 12 + m));
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Valeur de saisie à partir de ce qui est enregistré. */
export function birthValueOf(birthDate: string, precision: BirthPrecision | undefined, today: string): BirthValue {
  const p = precision ?? "jour";
  if (!birthDate) return { precision: p, value: "" };
  if (p === "mois") return { precision: p, value: birthDate.slice(0, 7) };
  if (p === "annee") return { precision: p, value: birthDate.slice(0, 4) };
  if (p === "age") {
    const months = Math.max(0, Math.round((new Date(`${today}T12:00:00`).getTime() - new Date(`${birthDate.slice(0, 10)}T12:00:00`).getTime()) / (30.44 * 864e5)));
    return { precision: p, value: "", years: Math.floor(months / 12), months: months % 12 };
  }
  return { precision: "jour", value: birthDate.slice(0, 10) };
}

/** Texte lisible : « né le 12/03/2021 », « né en mars 2021 », « né vers 2021 », « environ 3 ans ». */
export function birthText(birthDate: string, precision: BirthPrecision | undefined): string {
  if (!birthDate) return "";
  const [y, m, d] = birthDate.slice(0, 10).split("-");
  if (precision === "mois") return `né(e) en ${new Date(`${birthDate.slice(0, 7)}-15T12:00:00`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}`;
  if (precision === "annee") return `né(e) vers ${y}`;
  if (precision === "age") return "âge estimé";
  return `né(e) le ${d}/${m}/${y}`;
}

export { isMapsUrl } from "./farmProfile";

/** Lien de recherche Google Maps pour une adresse ou des coordonnées. */
export const mapsSearchUrl = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
