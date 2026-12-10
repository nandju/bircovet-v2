/**
 * Coordonnées imprimées sur les documents : celles du cabinet (ou de l'annexe qui édite le document),
 * jamais l'e-mail personnel d'un membre de l'équipe.
 */
import type { DemoDB, Establishment } from "./types";

export interface ClinicContacts {
  name: string;
  address: string;
  phone: string;
  email: string;
  /** Autres sites actifs (annexes), avec leur téléphone. */
  others: { name: string; phone: string }[];
}

export function clinicContacts(db: Pick<DemoDB, "settings" | "establishments" | "users">, est?: Pick<Establishment, "id" | "name" | "address" | "phone" | "email"> | null): ClinicContacts {
  const s = db.settings;
  const personal = new Set(db.users.map((u) => u.email.trim().toLowerCase()).filter(Boolean));
  // E-mail du site, sinon du cabinet ; jamais une adresse de connexion d'un membre (souvent personnelle).
  const email = [est?.email, s.email].map((x) => (x ?? "").trim()).find((x) => x && !personal.has(x.toLowerCase())) ?? "";
  return {
    name: est?.name ?? s.clinicName,
    address: est?.address || s.address,
    phone: est?.phone || s.phone,
    email,
    others: db.establishments.filter((e) => e.active && e.id !== est?.id && e.phone).map((e) => ({ name: e.name, phone: e.phone })),
  };
}

/** L'e-mail du cabinet est-il en fait l'adresse de connexion d'un membre ? */
export const isPersonalEmail = (db: Pick<DemoDB, "users">, email: string) => !!email.trim() && db.users.some((u) => u.email.trim().toLowerCase() === email.trim().toLowerCase());
