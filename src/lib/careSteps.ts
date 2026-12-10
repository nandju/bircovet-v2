/**
 * Plan de consignes : à partir des consignes écrites (« pendant 48 h diète hydrique, puis 5 jours après reprendre
 * l'alimentation ; revoir dans 10 jours »), repérer les étapes datées pour en faire un plan suivi jour par jour
 * (suivi des traitements à domicile) et un message clair pour le propriétaire. Le vétérinaire relit et choisit.
 */
import { addDays, uid } from "./format";
import type { CareStep } from "./types";

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const NUM: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, quinze: 15, vingt: 20 };
const num = (w: string) => (/^\d+$/.test(w) ? Number(w) : NUM[w] ?? NaN);
const UNIT = "(heures?|h|jours?|j|semaines?|sem|mois)";
const toDays = (n: number, unit: string) => (unit.startsWith("h") ? Math.max(1, Math.ceil(n / 24)) : unit.startsWith("sem") ? n * 7 : unit === "mois" ? n * 30 : n);
const N = "(\\d+|une?|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|quinze|vingt)";

/** Découpe en phrases d'action : retours à la ligne, points, points-virgules, « puis », « ensuite ». */
function segments(text: string) {
  return text
    .split(/\n|;|\.(?=\s|$)|\s(?:puis|ensuite|apres quoi)\s/i)
    .map((s) => s.replace(/^[\s\-•*]+/, "").trim())
    .filter((s) => s.length > 3);
}

/**
 * Étapes datées trouvées dans le texte. Jour 0 = jour de la consultation.
 * Une phrase sans repère de temps qui suit une étape datée la prolonge (même jour), sinon elle est ignorée.
 */
export function parseCareSteps(text: string): CareStep[] {
  const out: CareStep[] = [];
  let cursor = 0; // fin de l'étape précédente (« puis »)
  for (const raw of segments(text)) {
    const t = norm(raw);
    let day: number | null = null;
    let days = 1;
    let m: RegExpMatchArray | null;
    // Durée : « pendant 48 h », « durant 3 jours », « 5 jours de … »
    if ((m = t.match(new RegExp(`(?:pendant|durant|sur)\\s+${N}\\s*${UNIT}`)))) days = toDays(num(m[1]!), m[2]!);
    // Moment : « dans 48 h », « apres 2 jours », « au bout de 5 jours », « 5 jours apres », « a j5 », « j+5 », « dans une semaine »
    if ((m = t.match(new RegExp(`(?:dans|apres|au bout de|d'ici)\\s+${N}\\s*${UNIT}`)))) day = toDays(num(m[1]!), m[2]!);
    else if ((m = t.match(new RegExp(`${N}\\s*${UNIT}\\s+(?:apres|plus tard)`)))) day = cursor + toDays(num(m[1]!), m[2]!);
    else if ((m = t.match(/\bj\s*\+?\s*(\d+)\b/))) day = Number(m[1]);
    else if (/\b(demain|le lendemain)\b/.test(t)) day = 1;
    else if (/\b(aujourd'hui|des maintenant|ce soir|immediatement|tout de suite)\b/.test(t) || (days > 1 && day === null)) day = out.length ? cursor : 0;
    if (day === null || !Number.isFinite(day) || day > 365) continue;
    if (!Number.isFinite(days) || days < 1) days = 1;
    const control = /\b(revoir|controle|recontrole|rappel|revenir|consultation de suivi|rendez-vous|rdv)\b/.test(t);
    out.push({ id: uid("cst"), day, days: Math.min(days, 60), text: raw.replace(/\s+/g, " ").trim().replace(/^./, (c) => c.toUpperCase()), kind: control ? "controle" : "consigne" });
    cursor = day + days;
  }
  // Une seule étape par texte identique.
  return out.filter((s, i) => out.findIndex((x) => x.text === s.text) === i).sort((a, b) => a.day - b.day);
}

/** Plan lisible pour le propriétaire (WhatsApp, impression). */
export function careStepsMessage(steps: CareStep[], start: string, petName: string, clinic: string) {
  const fr = (d: string) => d.split("-").reverse().slice(0, 2).join("/");
  const lines = steps.map((s) => {
    const from = addDays(start.slice(0, 10), s.day);
    const span = s.days > 1 ? `du ${fr(from)} au ${fr(addDays(from, s.days - 1))}` : `le ${fr(from)}`;
    return `• ${span} : ${s.text}`;
  });
  return `Plan de soins pour ${petName} :\n${lines.join("\n")}\nÀ la moindre inquiétude, appelez-nous. — ${clinic}`;
}

export const stepLabel = (s: CareStep) => (s.days > 1 ? `J${s.day} à J${s.day + s.days - 1}` : `J${s.day}`);
