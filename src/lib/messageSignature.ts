import { humanize } from "./humanText";
import { signatureOf } from "./followup";
import type { DemoDB } from "./types";

/** Signature des messages envoyés aux clients : toujours le nom du cabinet ou de la clinique. */
export const clinicSignature = (db: DemoDB, vetName?: string) => signatureOf(db, vetName);

/** Ajoute la signature du cabinet à un message qui ne la porte pas déjà. */
export function signed(db: DemoDB, text: string, vetName?: string): string {
  const clinic = (db.settings.clinicName || "").trim();
  if (clinic && text.includes(clinic)) return humanize(text);
  return humanize(`${text.trimEnd()}\n\n${clinicSignature(db, vetName)}`);
}
