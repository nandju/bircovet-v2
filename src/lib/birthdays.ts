/**
 * Anniversaires des animaux : qui fête bientôt son anniversaire, ce qui a déjà été fait cette année,
 * et le message prêt à envoyer. Seulement les animaux dont le propriétaire a accepté (case cochée sur la fiche).
 */
import { greetName } from "./humanText";
import type { BirthdaySettings, DemoDB, Patient } from "./types";

export const DEFAULT_BIRTHDAY: BirthdaySettings = {
  daysBefore: 7,
  discountPct: 10,
  offer: "10 % sur la prochaine consultation ou le prochain soin",
  validDays: 30,
  message: "Joyeux anniversaire à {animal} qui fête ses {age} ! 🎉 Toute l'équipe de {clinique} vous souhaite plein de bonheur, {client}. Pour l'occasion : {offre}, valable jusqu'au {jusquau}. À bientôt !",
  postPhoto: true,
};

export const birthdaySettings = (db: DemoDB): BirthdaySettings => ({ ...DEFAULT_BIRTHDAY, ...(db.settings.birthday ?? {}) });

export interface UpcomingBirthday {
  patient: Patient;
  /** Date de l'anniversaire cette fois-ci (AAAA-MM-JJ). */
  date: string;
  /** Jours avant (0 : aujourd'hui, négatif : passé de peu). */
  inDays: number;
  /** Âge atteint. */
  age: number;
  year: number;
  done: { voeux: boolean; offre: boolean; publication: boolean; appel: boolean };
}

const DAY = 864e5;
const at = (s: string) => new Date(`${s.slice(0, 10)}T12:00:00`).getTime();

/** Prochain anniversaire (ou celui des derniers jours) et âge atteint. */
export function nextBirthday(birth: string, today: string, lookBack = 3): { date: string; inDays: number; age: number; year: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}/.test(birth ?? "")) return null;
  const [by, bm, bd] = birth.slice(0, 10).split("-").map(Number);
  const ty = Number(today.slice(0, 4));
  for (const y of [ty - 1, ty, ty + 1]) {
    const day = bm === 2 && bd === 29 && !(y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 28 : bd;
    const date = `${y}-${String(bm).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const inDays = Math.round((at(date) - at(today)) / DAY);
    if (inDays >= -lookBack && y > by) return { date, inDays, age: y - by, year: y };
  }
  return null;
}

/** Anniversaires à venir dans la fenêtre (et ceux des 3 derniers jours pour rattraper un oubli). */
export function upcomingBirthdays(db: DemoDB, today: string, days?: number, opts: { all?: boolean } = {}): UpcomingBirthday[] {
  const win = days ?? birthdaySettings(db).daysBefore;
  const actions = db.birthdayActions ?? [];
  return db.patients
    .filter((p) => !p.archived && p.vitalStatus === "vivant" && p.birthDate && (opts.all || p.birthdayWish))
    .map((p) => {
      const n = nextBirthday(p.birthDate, today);
      if (!n || n.inDays > win) return null;
      const mine = actions.filter((a) => a.patientId === p.id && a.year === n.year);
      return { patient: p, ...n, done: { voeux: mine.some((a) => a.kind === "voeux"), offre: mine.some((a) => a.kind === "offre"), publication: mine.some((a) => a.kind === "publication"), appel: mine.some((a) => a.kind === "appel") } };
    })
    .filter((x): x is UpcomingBirthday => !!x)
    .sort((a, b) => a.inDays - b.inDays);
}

export const ageText = (age: number) => (age === 1 ? "1 an" : `${age} ans`);

/** Message d'anniversaire rempli. */
export function birthdayMessage(db: DemoDB, b: UpcomingBirthday, until: string): string {
  const s = birthdaySettings(db);
  const client = db.clients.find((c) => c.id === b.patient.ownerId);
  const fr = (d: string) => d.slice(0, 10).split("-").reverse().join("/");
  return s.message
    .split("{animal}").join(b.patient.name)
    .split("{age}").join(ageText(b.age))
    .split("{client}").join(greetName(client))
    .split("{clinique}").join(db.settings.clinicName)
    .split("{offre}").join(s.offer || (s.discountPct ? `${s.discountPct} % de remise` : "une petite attention"))
    .split("{jusquau}").join(fr(until));
}

/** Offre d'anniversaire en cours pour un client (affichée au comptoir et sur la fiche). */
export function activeBirthdayOffer(db: DemoDB, clientId: string, today: string) {
  const pets = new Set(db.patients.filter((p) => p.ownerId === clientId).map((p) => p.id));
  const a = (db.birthdayActions ?? []).filter((x) => x.kind === "offre" && pets.has(x.patientId) && x.until && x.until >= today).sort((x, y) => y.at.localeCompare(x.at))[0];
  if (!a) return null;
  return { action: a, patient: db.patients.find((p) => p.id === a.patientId)!, settings: birthdaySettings(db) };
}
