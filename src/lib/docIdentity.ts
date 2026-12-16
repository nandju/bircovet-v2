import type { Settings } from "./types";

/** Ligne des identifiants légaux de la clinique (RCCM, NCC, Ordre…), pour l'en-tête et le pied des documents. */
export function legalLine(s: Pick<Settings, "docTemplate">): string {
  const t = s.docTemplate ?? {};
  return [t.rccm?.trim() && `RCCM ${t.rccm.trim()}`, t.ncc?.trim() && `NCC ${t.ncc.trim()}`, t.ordre?.trim() && `Ordre des vétérinaires : ${t.ordre.trim()}`, t.extraLegal?.trim()].filter(Boolean).join(" · ");
}

export const websiteOf = (s: Pick<Settings, "social">) => (s.social?.website ?? "").trim().replace(/^https?:\/\/(www\.)?/, "");
