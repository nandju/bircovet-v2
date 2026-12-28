import { matingCountOk } from "../repro";
import {necError} from "../condition";
/** v100 : relevés d'aliment, d'eau et de poids ; pesées du cheptel ; lots de reproduction (synchronisation, IA). */
import { uid } from "../format";
import type { FeedLog, HerdWeighing, ReproBatch, ReproFemale } from "../types";
import { audit, fail, must, produce, today, type Service } from "./core";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const num = (v: number | undefined, label: string, max: number) => {
  if (v === undefined || v === null || Number.isNaN(v)) return undefined;
  if (v < 0 || v > max) fail(`${label} : valeur hors limites.`);
  return v;
};

export type FeedLogInput = Omit<FeedLog, "id" | "byId" | "at">;

export const addFeedLog: Service<FeedLogInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    if (!input.subject.trim()) fail("Indiquez le lot ou l'animal suivi.");
    if (!DAY.test(input.date) || input.date > today(ctx)) fail("Date du relevé invalide.");
    const log: FeedLog = {
      ...input,
      subject: input.subject.trim(),
      headcount: num(input.headcount, "Effectif", 1_000_000),
      feedKg: num(input.feedKg, "Aliment", 1_000_000),
      waterL: num(input.waterL, "Eau", 10_000_000),
      avgWeightKg: num(input.avgWeightKg, "Poids moyen", 2000),
      morts: num(input.morts, "Morts", 1_000_000),
      note: input.note?.trim() || undefined,
      id: uid("flog"),
      byId: ctx.user.id,
      at: ctx.now,
    };
    if (log.feedKg === undefined && log.waterL === undefined && log.avgWeightKg === undefined && !log.morts) fail("Saisissez au moins l'aliment, l'eau, le poids ou les morts.");
    (d.feedLogs ??= []).push(log);
    audit(d, ctx, { module: "Exploitations", action: "Relevé aliment / eau / poids", target: log.subject, newValue: log.date });
    return { data: log.id, message: "Relevé enregistré." };
  });

export const removeFeedLog: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    const i = (d.feedLogs ?? []).findIndex((x) => x.id === id);
    if (i < 0) fail("Relevé introuvable.");
    const [x] = d.feedLogs!.splice(i, 1);
    audit(d, ctx, { module: "Exploitations", action: "Relevé supprimé", target: x.subject, oldValue: x.date });
    return { message: "Relevé supprimé." };
  });

/** Totaux d'une pesée : moyenne par catégorie extrapolée à l'effectif. */
export function weighingTotals(w: Pick<HerdWeighing, "groups">) {
  const groups = w.groups.map((g) => {
    const s = g.sample.filter((x) => x > 0);
    const mean = s.length ? s.reduce((a, b) => a + b, 0) / s.length : 0;
    const sd = s.length > 1 ? Math.sqrt(s.reduce((a, b) => a + (b - mean) ** 2, 0) / (s.length - 1)) : 0;
    return { ...g, n: s.length, mean, sd, total: mean * g.count, min: s.length ? Math.min(...s) : 0, max: s.length ? Math.max(...s) : 0 };
  });
  const count = groups.reduce((t, g) => t + g.count, 0);
  const total = groups.reduce((t, g) => t + g.total, 0);
  return { groups, count, total, mean: count ? total / count : 0 };
}

export const saveHerdWeighing: Service<Omit<HerdWeighing, "id" | "byId" | "at">, string> = (db, ctx, input) =>
  produce(db, (d) => {
    if (!DAY.test(input.date) || input.date > today(ctx)) fail("Date de pesée invalide.");
    const groups = input.groups
      .map((g) => ({ label: g.label.trim(), count: Math.round(g.count), condition:g.condition,sample: g.sample.filter((x) => Number.isFinite(x) && x > 0) }))
      .filter((g) => g.label && g.count > 0);
    if (!groups.length) fail("Indiquez au moins une catégorie avec son effectif.");
    for (const g of groups) {
      const issue=necError(g.condition,input.species,g.count);if(issue)fail(issue);
      if (!g.sample.length) fail(`${g.label} : pesez ou estimez au moins un animal.`);
      if (g.sample.length > g.count) fail(`${g.label} : plus d'animaux pesés que l'effectif.`);
      if (g.sample.some((x) => x > 2000)) fail(`${g.label} : un poids dépasse 2 000 kg.`);
    }
    const w: HerdWeighing = { ...input, groups, note: input.note?.trim() || undefined, id: uid("hw"), byId: ctx.user.id, at: ctx.now };
    (d.herdWeighings ??= []).push(w);
    const t = weighingTotals(w);
    audit(d, ctx, { module: "Exploitations", action: "Pesée du cheptel", target: input.species, newValue: `${t.count} têtes, ${Math.round(t.total)} kg` });
    return { data: w.id, message: `Pesée enregistrée : ${t.count} têtes, ${Math.round(t.total).toLocaleString("fr-FR")} kg de poids vif estimé.` };
  });

export const removeHerdWeighing: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    const i = (d.herdWeighings ?? []).findIndex((x) => x.id === id);
    if (i < 0) fail("Pesée introuvable.");
    d.herdWeighings!.splice(i, 1);
    audit(d, ctx, { module: "Exploitations", action: "Pesée supprimée", target: id });
    return { message: "Pesée supprimée." };
  });

export type ReproBatchInput = Omit<ReproBatch, "id" | "byId" | "at" | "females" | "closed"> & { females: string[] };

export const createReproBatch: Service<ReproBatchInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    if (!DAY.test(input.startDate)) fail("Date de début invalide.");
    const labels = input.females.map((x) => x.trim()).filter(Boolean);
    if (!labels.length) fail("Ajoutez au moins une femelle (numéro, nom ou boucle).");
    if (new Set(labels.map((x) => x.toLowerCase())).size !== labels.length) fail("Deux femelles ont le même numéro.");
    const farm = input.farmId ? d.farms.find((f) => f.id === input.farmId) : undefined;
    const b: ReproBatch = {
      ...input,
      semen: input.semen?.trim() || undefined,
      note: input.note?.trim() || undefined,
      females: labels.map((label) => ({ id: uid("rf"), label, animalId: farm?.animals?.find((a) => a.tag.toLowerCase() === label.toLowerCase())?.id, services: [] })),
      id: uid("rb"),
      byId: ctx.user.id,
      at: ctx.now,
    };
    (d.reproBatches ??= []).push(b);
    audit(d, ctx, { module: "Exploitations", action: "Lot de reproduction créé", target: input.protocol, newValue: `${labels.length} femelle(s)` });
    return { data: b.id, message: `Lot créé : ${labels.length} femelle(s).` };
  });

export const updateReproFemale: Service<{ batchId: string; femaleId: string; patch: Partial<Omit<ReproFemale, "id" | "label">> }> = (db, ctx, { batchId, femaleId, patch }) =>
  produce(db, (d) => {
    const b = must(d.reproBatches?.find((x) => x.id === batchId), "Lot introuvable.");
    if (b.closed) fail("Lot clôturé : rouvrez-le pour le modifier.");
    const f = must(b.females.find((x) => x.id === femaleId), "Femelle introuvable.");
    if (patch.services) {
      if (patch.services.some((x) => !DAY.test(x) || x > today(ctx))) fail("Date d'insémination ou de saillie invalide.");
      patch.services = [...new Set(patch.services)].sort();
    }
    if (patch.serviceCounts || patch.services) {
      const dates = patch.services ?? f.services;
      const counts = patch.serviceCounts ?? f.serviceCounts ?? {};
      if (Object.values(counts).some((n) => !matingCountOk(n))) fail("Nombre de saillies : de 1 à 50.");
      patch.serviceCounts = Object.fromEntries(Object.entries(counts).filter(([k, n]) => dates.includes(k) && n > 1));
    }
    for (const k of ["resultDate", "birthDate"] as const) if (patch[k] && (!DAY.test(patch[k]!) || patch[k]! > today(ctx))) fail("Date invalide.");
    if (patch.bornAlive !== undefined && (patch.bornAlive < 0 || patch.bornAlive > 40)) fail("Nés vivants : nombre invalide.");
    if (patch.bornDead !== undefined && (patch.bornDead < 0 || patch.bornDead > 40)) fail("Nés morts : nombre invalide.");
    if (patch.birthDate && f.result !== "gestante" && patch.result !== "gestante") patch.result = "gestante";
    Object.assign(f, patch);
    audit(d, ctx, { module: "Exploitations", action: "Lot de reproduction : suivi", target: f.label });
    return { message: `${f.label} : suivi enregistré.` };
  });

export const closeReproBatch: Service<{ id: string; closed: boolean }> = (db, ctx, { id, closed }) =>
  produce(db, (d) => {
    const b = must(d.reproBatches?.find((x) => x.id === id), "Lot introuvable.");
    b.closed = closed || undefined;
    audit(d, ctx, { module: "Exploitations", action: closed ? "Lot de reproduction clôturé" : "Lot de reproduction rouvert", target: b.protocol });
    return { message: closed ? "Lot clôturé." : "Lot rouvert." };
  });
