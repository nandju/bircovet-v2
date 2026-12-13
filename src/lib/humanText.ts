import type { Client } from "./types";

const CIVILITY: Record<NonNullable<Client["civility"]>, string> = { "M.": "Monsieur", Mme: "Madame", Mlle: "Mademoiselle" };

/**
 * Nom à mettre après « Bonjour » : « Monsieur Kouassi » si la civilité est connue (premier mot du nom, le nom de
 * famille), sinon les deux premiers mots du nom. Une entreprise garde sa raison sociale.
 */
export function greetName(c: Pick<Client, "name" | "civility" | "type"> | undefined | null): string {
  if (!c) return "";
  const words = c.name.trim().split(/\s+/).filter(Boolean);
  if (c.type === "entreprise") return c.name.trim();
  if (c.civility && words[0]) {
    const last = words[0] === words[0].toUpperCase() && words[0].length > 1 ? words[0].charAt(0) + words[0].slice(1).toLowerCase() : words[0];
    return `${CIVILITY[c.civility]} ${last}`;
  }
  return words.slice(0, 2).join(" ");
}

/**
 * Texte envoyé à un client écrit comme par une personne : pas de tiret cadratin (« — ») ni demi-cadratin entre
 * deux idées, pas de tiret devant la signature, pas d'espaces doublés.
 */
export function humanize(text: string): string {
  return text
    .replace(/(^|\n)\s*[—–]\s*/g, "$1")
    .replace(/\s+[—–]\s+(?=[^\n]*$)/gm, ", ")
    .replace(/\s*[—–]\s*/g, ", ")
    .replace(/,\s*,/g, ",")
    .replace(/,\s*([.!?])/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

/** Texte prêt pour un lien WhatsApp. */
export const waText = (text: string) => encodeURIComponent(humanize(text));
