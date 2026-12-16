/** Analyses de sang (hématologie, biochimie) : saisie des valeurs du bulletin, photos du bulletin papier. */
import { paramOf } from "../labRefs";
import { uid } from "../format";
import type { LabResult } from "../types";
import { audit, fail, must, nextCode, produce, requireRole, type Service } from "./core";

export type LabResultInput = Omit<LabResult, "id" | "code" | "clientId" | "authorId" | "createdAt"> & { id?: string };

const MAX_PHOTOS = 6;
const ROLES = ["dg", "vet", "assistant", "associe", "gerant"] as const;

export const saveLabResult: Service<LabResultInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "analyses de sang");
    const p = must(d.patients.find((x) => x.id === input.patientId), "Animal introuvable.");
    if (!/^\d{4}-\d{2}-\d{2}/.test(input.date)) fail("Date invalide.");
    if (input.consultationId) must(d.consultations.find((c) => c.id === input.consultationId && c.patientId === p.id), "Consultation introuvable pour cet animal.");
    const values: LabResult["values"] = {};
    for (const [k, e] of Object.entries(input.values ?? {})) {
      const prm = paramOf(k);
      if (!prm) fail(`Paramètre inconnu : ${k}.`);
      if (!Number.isFinite(e.value) || e.value < 0) fail(`Valeur invalide pour ${prm!.label}.`);
      if (e.unit && e.unit !== prm!.unit && !(e.unit === "%" && prm!.differential) && !prm!.alt?.some((a) => a.unit === e.unit)) fail(`Unité non reconnue pour ${prm!.label}.`);
      values[k] = { value: e.value, unit: e.unit && e.unit !== prm!.unit ? e.unit : undefined };
    }
    const photos = (input.photos ?? []).slice();
    if (!Object.keys(values).length && !photos.length) fail("Saisissez au moins une valeur ou ajoutez la photo du bulletin.");
    if (photos.length > MAX_PHOTOS) fail(`${MAX_PHOTOS} photos au plus.`);
    if (photos.some((i) => !i.dataUrl.startsWith("data:image/"))) fail("Image invalide.");
    const labRefs: LabResult["labRefs"] = {};
    for (const [k, r] of Object.entries(input.labRefs ?? {})) {
      if (!paramOf(k)) continue;
      if (!(Number.isFinite(r[0]) && Number.isFinite(r[1]) && r[0] <= r[1])) fail("Intervalle du laboratoire invalide.");
      labRefs[k] = [r[0], r[1]];
    }
    const clean = { patientId: p.id, consultationId: input.consultationId || undefined, date: input.date, lab: input.lab?.trim() || undefined, values, labRefs: Object.keys(labRefs).length ? labRefs : undefined, photos: photos.map((i) => ({ ...i, caption: i.caption.trim() })), comment: input.comment?.trim() || undefined };
    const list = (d.labResults = d.labResults ?? []);
    if (input.id) {
      const r = must(list.find((x) => x.id === input.id), "Résultat introuvable.");
      Object.assign(r, clean);
      audit(d, ctx, { module: "Consultations", action: "Analyses de sang modifiées", target: `${r.code} — ${p.name}` });
      return { message: "Résultats enregistrés.", data: r.id };
    }
    const r: LabResult = { ...clean, id: uid("lab"), code: nextCode(d, "labResult", "ANA"), clientId: p.ownerId, authorId: ctx.user.id, createdAt: ctx.now };
    list.unshift(r);
    audit(d, ctx, { module: "Consultations", action: "Analyses de sang saisies", target: `${r.code} — ${p.name}` });
    return { message: "Résultats enregistrés dans le dossier.", data: r.id };
  });

export const deleteLabResult: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet"], "supprimer des analyses");
    const list = d.labResults ?? [];
    const r = must(list.find((x) => x.id === id), "Résultat introuvable.");
    d.labResults = list.filter((x) => x.id !== id);
    audit(d, ctx, { module: "Consultations", action: "Analyses de sang supprimées", target: r.code });
    return { message: "Résultats supprimés." };
  });
