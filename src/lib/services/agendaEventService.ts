/** Événements d'agenda personnels ou partagés : création, modification, suppression, avec contrôle de visibilité. */
import { isInternal } from "../agendaEvents";
import { uid } from "../format";
import type { AgendaEvent } from "../types";
import { audit, fail, produce, type Service } from "./core";

export type AgendaEventInput = Omit<AgendaEvent, "id" | "ownerId" | "createdAt" | "updatedAt"> & { id?: string };

const clean = (i: AgendaEventInput, ownerId: string): Omit<AgendaEventInput, "id"> => {
  if (!i.title.trim()) fail("Titre requis.");
  if (!i.start || !i.end || i.end <= i.start) fail("La fin doit être après le début.");
  if (i.visibility === "roles" && !(i.roles ?? []).length) fail("Choisissez au moins un rôle qui verra l'événement.");
  if (i.visibility === "personnes" && !(i.userIds ?? []).filter((x) => x !== ownerId).length) fail("Choisissez au moins une personne qui verra l'événement.");
  return {
    kind: i.kind,
    title: i.title.trim(),
    start: i.start,
    end: i.end,
    location: i.location?.trim() || undefined,
    notes: i.notes?.trim() || undefined,
    participantIds: [...new Set(i.participantIds.filter((x) => x !== ownerId))],
    visibility: i.visibility,
    roles: i.visibility === "roles" ? [...new Set(i.roles)] : undefined,
    userIds: i.visibility === "personnes" ? [...new Set((i.userIds ?? []).filter((x) => x !== ownerId))] : undefined,
    othersSee: i.visibility === "equipe" ? "occupe" : i.othersSee,
    blocksAppointments: i.blocksAppointments,
    patientId: i.patientId || undefined,
    clientId: i.clientId || undefined,
  };
};

/** Seul le propriétaire modifie son événement, la direction comprise : un événement privé reste privé. */
export const saveAgendaEvent: Service<AgendaEventInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    if (!isInternal(ctx.user)) fail("L'agenda de la clinique est réservé à l'équipe.");
    const list = (d.agendaEvents = d.agendaEvents ?? []);
    if (input.id) {
      const ev = list.find((x) => x.id === input.id);
      if (!ev) fail("Événement introuvable.");
      if (ev.ownerId !== ctx.user.id) fail("Seul l'auteur de l'événement peut le modifier.");
      Object.assign(ev, clean(input, ev.ownerId), { updatedAt: ctx.now });
      for (const k of ["roles", "userIds", "location", "notes"] as const) if (ev[k] === undefined) delete ev[k];
      return { message: "Événement mis à jour.", data: ev.id };
    }
    const id = uid("evt");
    const ev: AgendaEvent = { id, ownerId: ctx.user.id, createdAt: ctx.now, ...clean(input, ctx.user.id) };
    for (const k of ["roles", "userIds", "location", "notes", "patientId", "clientId"] as const) if (ev[k] === undefined) delete ev[k];
    list.unshift(ev);
    // Le journal ne reprend pas le titre d'un événement privé.
    audit(d, ctx, { module: "Agenda", action: "Événement ajouté", target: ev.visibility === "equipe" ? ev.title : "Événement à visibilité restreinte" });
    return { message: "Événement ajouté à votre agenda.", data: id };
  });

export const deleteAgendaEvent: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    const ev = (d.agendaEvents ?? []).find((x) => x.id === id);
    if (!ev) fail("Événement introuvable.");
    if (ev.ownerId !== ctx.user.id) fail("Seul l'auteur de l'événement peut le supprimer.");
    d.agendaEvents = (d.agendaEvents ?? []).filter((x) => x.id !== id);
    return { message: "Événement supprimé." };
  });

/** Un invité peut se retirer d'un événement. */
export const leaveAgendaEvent: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    const ev = (d.agendaEvents ?? []).find((x) => x.id === id);
    if (!ev || !ev.participantIds.includes(ctx.user.id)) fail("Vous n'êtes pas invité à cet événement.");
    ev.participantIds = ev.participantIds.filter((x) => x !== ctx.user.id);
    return { message: "Vous ne participez plus à cet événement." };
  });
