/**
 * Saisie des nombres à la française : virgule ou point, espaces de milliers.
 * « 0,5 » → 0.5 ; « 1 500 » → 1500 ; « ,5 » → 0.5 ; « » → NaN.
 */
const SPACES = /[\s  ]/g;

/** Texte que l'on peut encore être en train de taper (« 0, », « - », « 20,5 »). */
export function isDecimalDraft(raw: string, allowNegative = true): boolean {
  const s = raw.replace(SPACES, "");
  return (allowNegative ? /^-?\d*([.,]\d*)?$/ : /^\d*([.,]\d*)?$/).test(s);
}

/** Garde les chiffres, le premier séparateur et un signe moins en tête (copier-coller « 20 mg/kg » → « 20 »). */
export function cleanDecimalDraft(raw: string, allowNegative = true): string {
  let out = "";
  let sep = false;
  for (const ch of raw.replace(SPACES, "")) {
    if (/\d/.test(ch)) out += ch;
    else if ((ch === "," || ch === ".") && !sep) {
      out += ch;
      sep = true;
    } else if (ch === "-" && allowNegative && out === "") out += ch;
    else if (/[a-zA-Zµ/%]/.test(ch) && out !== "") break; // unité collée : on s'arrête
  }
  return out;
}

/** Texte normalisé avec un point (« 0,5 » → « 0.5 »), prêt pour Number(). */
export function normalizeDecimal(raw: string): string {
  return raw.replace(SPACES, "").replace(",", ".");
}

export function parseDecimal(raw: string | number | null | undefined): number {
  if (typeof raw === "number") return raw;
  if (raw == null) return NaN;
  const s = normalizeDecimal(String(raw));
  if (s === "" || s === "-" || s === "." || s === "-.") return NaN;
  return Number(s);
}

/** Affichage dans un champ : virgule décimale, rien si vide. */
export function formatDecimalInput(v: string | number | null | undefined): string {
  if (v == null) return "";
  if (typeof v === "number") return Number.isFinite(v) ? String(v).replace(".", ",") : "";
  return v.replace(".", ",");
}
