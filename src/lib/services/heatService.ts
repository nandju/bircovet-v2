/** Suivi des chaleurs : épisodes, saillies ou IA, diagnostic de gestation ; repères de l'espèce. */
import { uid } from "../format";
import { matingCountOk } from "../repro";
import { dropPlans } from "../reproCase";
import type { HeatRecord } from "../types";
import { YOUNG_PROFILES, youngKey } from "../young";
import { audit, fail, must, produce, requireRole, today, type Service } from "./core";

const ROLES = ["dg", "vet", "assistant", "accueil"] as const;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const addHeat: Service<{ patientId: string; date: string; endDate?: string; signs: string[]; method: HeatRecord["method"]; result?: string; note?: string }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "chaleurs");
    const p = must(d.patients.find((x) => x.id === input.patientId), "Animal introuvable.");
    if (p.sex !== "femelle") fail("Le suivi des chaleurs concerne une femelle non stérilisée.");
    if (!DAY.test(input.date) || input.date > today(ctx)) fail("Date de début invalide.");
    if (input.endDate && (!DAY.test(input.endDate) || input.endDate < input.date)) fail("La fin des chaleurs précède le début.");
    const id = uid("heat");
    (p.heats = p.heats ?? []).unshift({ id, date: input.date, endDate: input.endDate || undefined, signs: input.signs.map((s) => s.trim()).filter(Boolean), method: input.method, result: input.result?.trim() || undefined, matings: [], note: input.note?.trim() || undefined, authorId: ctx.user.id, createdAt: ctx.now });
    audit(d, ctx, { module: "Patients", action: "Chaleurs notées", target: p.name, newValue: input.date });
    return { message: `Chaleurs de ${p.name} notées.`, data: id };
  });

export const addMating: Service<{ patientId: string; heatId: string; date: string; kind: "saillie" | "ia"; male?: string; time?: string; count?: number }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "saillie");
    const p = must(d.patients.find((x) => x.id === input.patientId), "Animal introuvable.");
    const h = must(p.heats?.find((x) => x.id === input.heatId), "Épisode de chaleurs introuvable.");
    if (!DAY.test(input.date) || input.date > today(ctx)) fail("Date invalide.");
    if (input.date < h.date) fail("La saillie précède le début des chaleurs.");
    if (input.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time)) fail("Heure invalide.");
    if (!matingCountOk(input.count)) fail("Nombre de saillies : de 1 à 50.");
    h.matings.push({ id: uid("mat"), date: input.date, time: input.time || undefined, count: input.count && input.count > 1 ? input.count : undefined, kind: input.kind, male: input.male?.trim() || undefined });
    h.matings.sort((a, b) => `${a.date}${a.time ?? ""}`.localeCompare(`${b.date}${b.time ?? ""}`));
    return { message: input.kind === "ia" ? "Insémination notée." : "Saillie notée." };
  });

/** Corrige le nombre de saillies d'une ligne, chez toutes les espèces. */
export const setMatingCount: Service<{ patientId: string; heatId: string; matingId: string; count: number }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "saillie");
    if (!matingCountOk(input.count)) fail("Nombre de saillies : de 1 à 50.");
    const h = must(d.patients.find((x) => x.id === input.patientId)?.heats?.find((x) => x.id === input.heatId), "Épisode de chaleurs introuvable.");
    must(h.matings.find((m) => m.id === input.matingId), "Saillie introuvable.").count = input.count > 1 ? input.count : undefined;
    if ((d.reproCases ?? []).some((c) => c.heatId === h.id && c.closed)) fail("Ce dossier de reproduction est clos.");
  });

export const setPregnancy: Service<{ patientId: string; heatId: string; date: string; result: "gestante" | "vide" | "douteux"; method?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "assistant"], "diagnostic de gestation");
    const p = must(d.patients.find((x) => x.id === input.patientId), "Animal introuvable.");
    const h = must(p.heats?.find((x) => x.id === input.heatId), "Épisode de chaleurs introuvable.");
    if (!DAY.test(input.date) || input.date > today(ctx) || input.date < h.date) fail("Date du diagnostic invalide.");
    // Contrôle fait : les accouplements encore prévus n'ont plus lieu d'être.
    if (input.result !== "douteux") for (const c of d.reproCases ?? []) if (c.femaleId === p.id && c.heatId === h.id) dropPlans(d, c);
    h.pregnancy = { date: input.date, result: input.result, method: input.method?.trim() || undefined };
    audit(d, ctx, { module: "Patients", action: "Diagnostic de gestation", target: p.name, newValue: input.result });
    return { message: input.result === "gestante" ? `${p.name} est notée gestante.` : input.result === "vide" ? `${p.name} est notée vide.` : "Diagnostic noté comme douteux : à refaire." };
  });

export const deleteHeat: Service<{ patientId: string; heatId: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet"], "chaleurs");
    const p = must(d.patients.find((x) => x.id === input.patientId), "Animal introuvable.");
    const before = p.heats?.length ?? 0;
    p.heats = (p.heats ?? []).filter((h) => h.id !== input.heatId);
    if (p.heats.length === before) fail("Épisode introuvable.");
    audit(d, ctx, { module: "Patients", action: "Chaleurs supprimées", target: p.name });
    return { message: "Épisode supprimé." };
  });

/** Repères de la clinique pour une espèce : durée du cycle et de la gestation (jours). Vide = repère usuel. */
export const saveReproRefs: Service<{ species: string; cycleDays?: number; gestationDays?: number }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet"], "repères");
    const key = youngKey(input.species);
    const ok = (v?: number) => v == null || (Number.isFinite(v) && v >= 5 && v <= 400);
    if (!ok(input.cycleDays) || !ok(input.gestationDays)) fail("Durée invalide (entre 5 et 400 jours).");
    d.settings.reproRefs = { ...(d.settings.reproRefs ?? {}), [key]: { cycleDays: input.cycleDays || undefined, gestationDays: input.gestationDays || undefined } };
    audit(d, ctx, { module: "Paramètres", action: "Repères de reproduction", target: YOUNG_PROFILES[key].label });
    return { message: "Repères enregistrés." };
  });
