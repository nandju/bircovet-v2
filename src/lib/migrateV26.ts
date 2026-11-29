/**
 * Schéma v26 : agendas individuels. Chaque membre de l'équipe peut ajouter ses événements
 * et choisir qui les voit (moi seul, toute l'équipe, certains rôles, certaines personnes).
 */
import { addDays } from "./format";
import type { AgendaEvent, DemoDB } from "./types";

function samples(today: string, now: string, users: Set<string>): AgendaEvent[] {
  const at = (d: number, h: string) => `${addDays(today, d)}T${h}`;
  const list: AgendaEvent[] = [
    { id: "evt-1", ownerId: "u-dg", kind: "perso", title: "Rendez-vous à la banque (démonstration)", start: at(1, "10:00"), end: at(1, "11:00"), location: "Agence du Plateau", participantIds: [], visibility: "prive", othersSee: "occupe", blocksAppointments: true, createdAt: now },
    { id: "evt-2", ownerId: "u-dg", kind: "reunion", title: "Point trésorerie et impayés", start: at(2, "15:00"), end: at(2, "16:00"), notes: "Relances clients, échéances fournisseurs.", participantIds: ["u-cpt"], visibility: "roles", roles: ["comptable"], othersSee: "occupe", blocksAppointments: true, createdAt: now },
    { id: "evt-3", ownerId: "u-dg", kind: "reunion", title: "Réunion d'équipe mensuelle", start: at(4, "08:00"), end: at(4, "09:00"), location: "Salle de pause", participantIds: ["u-vet1", "u-asst1", "u-acc"], visibility: "equipe", othersSee: "occupe", blocksAppointments: true, createdAt: now },
    { id: "evt-4", ownerId: "u-vet1", kind: "tache", title: "Préparer le protocole de stérilisation", start: at(1, "16:00"), end: at(1, "17:00"), participantIds: [], visibility: "personnes", userIds: ["u-asst1"], othersSee: "rien", blocksAppointments: false, createdAt: now },
    { id: "evt-5", ownerId: "u-asst1", kind: "perso", title: "Démarche administrative personnelle", start: at(3, "11:00"), end: at(3, "12:00"), participantIds: [], visibility: "prive", othersSee: "occupe", blocksAppointments: true, createdAt: now },
    { id: "evt-6", ownerId: "u-acc", kind: "rappel", title: "Inventaire de fin de mois", start: at(5, "14:00"), end: at(5, "17:00"), location: "Pharmacie", participantIds: ["u-asst1"], visibility: "roles", roles: ["dg", "assistant", "accueil"], othersSee: "occupe", blocksAppointments: false, createdAt: now },
  ];
  return list
    .filter((e) => users.has(e.ownerId))
    .map((e) => ({ ...e, participantIds: e.participantIds.filter((x) => users.has(x)), ...(e.userIds ? { userIds: e.userIds.filter((x) => users.has(x)) } : {}) }));
}

export function migrateToV26(db: DemoDB, now: string, demo = false): DemoDB {
  if (db.agendaEvents?.length) return { ...db, schemaVersion: 26 };
  // États réels : collection initialisée vide, sans événements d'exemple.
  if (!demo) return { ...db, schemaVersion: 26, agendaEvents: db.agendaEvents ?? [] };
  const users = new Set(db.users.map((u) => u.id));
  return { ...db, schemaVersion: 26, agendaEvents: samples(now.slice(0, 10), now, users) };
}
