/**
 * v131 : une posologie est-elle préventive ou curative ?
 * Ordre de confiance : classement d'un vétérinaire référent, fiche du produit, mots du texte source (à valider).
 * Rien d'écrit : aucune étiquette. Cliva ne devine jamais.
 */
import type { DemoDB, DosePurpose } from "../types";
import type { Posology } from "./model";

export const PURPOSES: { value: DosePurpose; label: string }[] = [
  { value: "traitement", label: "Curatif" },
  { value: "prevention", label: "Préventif" },
  { value: "les_deux", label: "Préventif et curatif" },
];
export const purposeLabel = (p?: DosePurpose) => PURPOSES.find((x) => x.value === p)?.label ?? "";

const PREV = /pr[ée]venti|pr[ée]ventif|prophyla/i;
const CURE = /traitement|curati|curatif/i;
/** Usage écrit en toutes lettres dans un texte (schéma, indication). */
export function purposeFromText(text?: string): DosePurpose | undefined {
  if (!text) return undefined;
  const t = text.replace(/traitements? (pr[ée]ventifs?|prophylactiques?)/gi, "préventif");
  if (!PREV.test(t)) return CURE.test(t) ? "traitement" : undefined;
  // « Anaplasmose / prévention » : la même dose sert aux deux.
  return CURE.test(t) || /\/|\bou\b/.test(t) ? "les_deux" : "prevention";
}

/** Empreinte de la dose : un classement ne vaut que pour la dose qui a été relue. */
export const posologySig = (p: Pick<Posology, "species" | "min" | "max" | "unit" | "route">) => [p.species, p.min, p.max, p.unit, p.route].join("|");

export interface PurposeInfo {
  purpose?: DosePurpose;
  /** Classé par un vétérinaire référent, ou écrit sur la fiche du produit. */
  sure: boolean;
  byId?: string;
}
export function purposeOf(db: Pick<DemoDB, "pharma">, p: Posology): PurposeInfo {
  const mark = db.pharma?.purposes?.[p.id];
  if (mark && mark.sig === posologySig(p)) return { purpose: mark.purpose, sure: true, byId: mark.byId };
  if (p.id.startsWith("prd-")) return { purpose: p.purpose, sure: true };
  return { purpose: purposeFromText(p.scheme), sure: false };
}
