/**
 * Repères des constantes des nouveau-nés, par espèce et par âge, tirés de références publiées (ci-dessous).
 * Ce sont des repères indicatifs, à valider par le vétérinaire : la clinique peut les remplacer par ses propres
 * bornes (examen de la portée → Repères). Sans repère publié retenu, rien n'est proposé.
 */
import type { YoungKey } from "./young";

export interface AgeRange { upToDays: number; min?: number; max?: number }
export interface NewbornRef { params: Record<string, AgeRange[]>; sources: string[] }

const DOG_CAT_T: AgeRange[] = [
  { upToDays: 7, min: 35, max: 37.2 },
  { upToDays: 21, min: 36.1, max: 37.8 },
  { upToDays: 35, min: 37.2, max: 38.3 },
];

export const NEWBORN_REFS: Partial<Record<YoungKey, NewbornRef>> = {
  chien: {
    params: {
      temperature: DOG_CAT_T,
      heartRate: [{ upToDays: 21, min: 200 }],
      respRate: [{ upToDays: 21, min: 15, max: 35 }],
    },
    sources: ["Merck Veterinary Manual, « Normal Rectal Temperature of Neonatal Dogs and Cats »", "dvm360, « The normal neonate puppies and kittens » (fréquences cardiaque et respiratoire)"],
  },
  chat: {
    params: {
      temperature: DOG_CAT_T,
      heartRate: [{ upToDays: 14, min: 220, max: 260 }],
      respRate: [{ upToDays: 3, min: 10, max: 18 }, { upToDays: 21, min: 15, max: 35 }],
    },
    sources: ["Merck Veterinary Manual, « Normal Rectal Temperature of Neonatal Dogs and Cats »", "Journal of Feline Medicine and Surgery, tableau des paramètres du chaton (fréquences)"],
  },
  bovin: {
    params: {
      temperature: [{ upToDays: 60, min: 37.8, max: 39.2 }],
      heartRate: [{ upToDays: 60, min: 100, max: 140 }],
      respRate: [{ upToDays: 60, min: 36, max: 60 }],
    },
    sources: ["Ozarks Farm & Neighbor, « Knowing normal vital signs in young animals » (veau)"],
  },
  caprin: {
    params: { temperature: [{ upToDays: 60, min: 38.6, max: 40 }] },
    sources: ["Ozarks Farm & Neighbor, « Knowing normal vital signs in young animals » (chevreau)"],
  },
  ovin: {
    params: { temperature: [{ upToDays: 35, min: 38.5, max: 40 }] },
    sources: ["Acta Scientiae Veterinariae, agneaux Bergamasca (température rectale moyenne 39,1 ± 0,6 °C)"],
  },
};

/** Repère d'un paramètre à un âge donné (jours), ou rien. */
export function newbornRef(key: YoungKey, param: string, ageDays: number): AgeRange | undefined {
  const list = NEWBORN_REFS[key]?.params[param];
  return list?.find((r) => ageDays <= r.upToDays);
}

export const rangeText = (r?: AgeRange, unit = "") => (!r ? "" : r.min != null && r.max != null ? `${String(r.min).replace(".", ",")}–${String(r.max).replace(".", ",")}${unit ? ` ${unit}` : ""}` : r.min != null ? `plus de ${r.min}${unit ? ` ${unit}` : ""}` : `moins de ${r.max}${unit ? ` ${unit}` : ""}`);
