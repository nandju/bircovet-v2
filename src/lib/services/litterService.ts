/** Portées : déclaration avec les petits (dossiers provisoires), pesée de groupe, soins de groupe. */
import { pickLotsFEFO } from "../calc";
import { uid } from "../format";
import type { BroodRecord, Patient } from "../types";
import { YOUNG_PROFILES, profileOf, youngKey, youngNameOf } from "../young";
import { audit, fail, must, nextCode, positive, produce, requireRole, today, type Service } from "./core";
import { applyMovement } from "./inventoryService";

export interface PuppyInput {
  sex: "male" | "femelle" | "inconnu";
  /** Marque d'identification provisoire : couleur du collier, de la robe… */
  mark: string;
  color?: string;
  weightG?: number;
  photo?: string;
}

const CARE_ROLES = ["dg", "vet", "assistant", "accueil"] as const;

export const createLitter: Service<{ motherId: string; birthDate: string; puppies: PuppyInput[]; stillborn?: number; father?: string; note?: string; hatched?: number }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...CARE_ROLES], "portée");
    const mother = must(d.patients.find((p) => p.id === input.motherId), "Mère introuvable.");
    if (mother.sex !== "femelle" && mother.sex !== "femelle_sterilisee") fail("La mère doit être une femelle.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.birthDate) || input.birthDate > today(ctx)) fail("Date de naissance invalide.");
    const prof = profileOf(mother);
    if (prof.mode === "lot") {
      const n = Math.round(input.hatched ?? 0);
      if (!(n >= 1 && n <= 100000)) fail("Indiquez le nombre de petits éclos.");
      const id = uid("lit");
      const code = nextCode(d, "litter", "PORT");
      const name = youngNameOf(mother);
      (d.litters = d.litters ?? []).unshift({ id, code, motherId: mother.id, birthDate: input.birthDate, stillborn: Math.max(0, Math.round(input.stillborn ?? 0)), father: input.father?.trim() || undefined, note: input.note?.trim() || undefined, status: "en_cours", createdAt: ctx.now, createdById: ctx.user.id, mode: "lot", hatched: n, records: [] });
      audit(d, ctx, { module: "Patients", action: "Couvée déclarée", target: `${code} (${mother.name})`, newValue: `${n} ${name.many}` });
      return { message: `Couvée ${code} : ${n} ${name.many} suivis en lot avec ${mother.name}.`, data: id };
    }
    if (!input.puppies.length) fail("Ajoutez au moins un petit.");
    if (input.puppies.length > 20) fail("20 petits au plus.");
    const marks = input.puppies.map((p) => p.mark.trim().toLowerCase()).filter(Boolean);
    if (new Set(marks).size !== marks.length) fail("Deux petits ont la même marque : donnez à chacun une couleur ou un signe distinct.");
    const id = uid("lit");
    const code = nextCode(d, "litter", "PORT");
    const young = youngNameOf(mother).one;
    input.puppies.forEach((pu, i) => {
      if (pu.weightG != null && !(pu.weightG > 0 && pu.weightG < prof.maxWeightG)) fail(`Petit ${i + 1} : poids de naissance invalide (en grammes).`);
      const pid = uid("pat");
      const mark = pu.mark.trim();
      const p: Patient = {
        id: pid,
        code: nextCode(d, "patient", "PAT"),
        name: `${young} ${i + 1}${mark ? ` (${mark})` : ""}`,
        avatar: pu.photo,
        species: mother.species,
        breed: mother.breed,
        sex: pu.sex,
        birthDate: input.birthDate,
        birthDateEstimated: false,
        chip: "",
        passport: "",
        insurance: "",
        color: pu.color?.trim() ?? "",
        ownerId: mother.ownerId,
        ownerHistory: [{ clientId: mother.ownerId, from: input.birthDate, reason: "Né dans l'élevage du propriétaire" }],
        allergies: [],
        alerts: [],
        vitalStatus: "vivant",
        vitals: pu.weightG ? [{ id: uid("vit"), date: `${input.birthDate}T12:00:00`, weightKg: pu.weightG / 1000, authorId: ctx.user.id }] : [],
        vaccinations: [],
        notes: [],
        photos: pu.photo ? [{ id: uid("ph"), dataUrl: pu.photo, date: ctx.now, caption: "Photo à la naissance" }] : [],
        exams: [],
        archived: false,
        litterId: id,
        motherId: mother.id,
        mark: mark || undefined,
        createdAt: ctx.now,
      };
      d.patients.unshift(p);
    });
    (d.litters = d.litters ?? []).unshift({ id, code, motherId: mother.id, birthDate: input.birthDate, stillborn: Math.max(0, Math.round(input.stillborn ?? 0)), father: input.father?.trim() || undefined, note: input.note?.trim() || undefined, status: "en_cours", createdAt: ctx.now, createdById: ctx.user.id });
    audit(d, ctx, { module: "Patients", action: "Portée déclarée", target: `${code} (${mother.name})`, newValue: `${input.puppies.length} petit(s)` });
    return { message: `Portée ${code} : ${input.puppies.length} dossier(s) créé(s), rattachés à ${mother.name}.`, data: id };
  });

/** Pesée de toute la portée (grammes) : une constante par petit, à la même date. */
export const weighLitter: Service<{ litterId: string; date: string; weightsG: Record<string, number> }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...CARE_ROLES], "pesée");
    const litter = must((d.litters ?? []).find((l) => l.id === input.litterId), "Portée introuvable.");
    const max = profileOf(d.patients.find((p) => p.id === litter.motherId)).maxWeightG;
    const entries = Object.entries(input.weightsG).filter(([, g]) => g > 0);
    if (!entries.length) fail("Saisissez au moins un poids.");
    if (input.date > today(ctx)) fail("Date dans le futur.");
    const at = input.date === today(ctx) ? ctx.now : `${input.date}T12:00:00`;
    for (const [pid, g] of entries) {
      const p = must(d.patients.find((x) => x.id === pid && x.litterId === input.litterId), "Petit introuvable dans cette portée.");
      if (!(g < max)) fail(`${p.name} : poids invalide (en grammes).`);
      p.vitals.push({ id: uid("vit"), date: at, weightKg: g / 1000, authorId: ctx.user.id });
    }
    return { message: `Pesée enregistrée pour ${entries.length} petit(s).` };
  });

/**
 * Soin de groupe (vermifuge, vaccin…) donné aux petits cochés, et à la mère si demandé : une ligne au carnet
 * de chacun ; si un article du stock est choisi, la quantité par animal sort du stock (lot qui périme le premier).
 */
export const litterGroupCare: Service<{ litterId: string; patientIds: string[]; label: string; date: string; productId?: string; qtyEach?: number; nextDue?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...CARE_ROLES], "soin de groupe");
    const litter = must((d.litters ?? []).find((l) => l.id === input.litterId), "Portée introuvable.");
    if (!input.label.trim()) fail("Indiquez le soin (ex. vermifuge, vaccin).");
    if (!input.patientIds.length) fail("Cochez au moins un animal.");
    const pts = input.patientIds.map((id) => must(d.patients.find((p) => p.id === id && (p.litterId === litter.id || p.id === litter.motherId)), "Animal hors de la portée."));
    let lotRef: string | undefined;
    if (input.productId) {
      positive(input.qtyEach ?? 0, "La quantité par animal");
      const total = (input.qtyEach ?? 0) * pts.length;
      const pick = pickLotsFEFO(d, input.productId, ctx.establishmentId, total, today(ctx));
      if (!pick.ok) fail(pick.error);
      const refs: string[] = [];
      for (const a of pick.allocations) {
        applyMovement(d, ctx, { lotId: a.lotId, type: "administration", qty: -a.qty, ref: { kind: "patient", id: litter.motherId }, note: `${input.label} : portée ${litter.code} (${pts.length} animaux)`, opKey: `lit-${litter.id}-${a.lotId}-${uid("k")}` });
        refs.push(d.lots.find((l) => l.id === a.lotId)?.ref ?? "");
      }
      lotRef = refs.filter(Boolean).join(", ") || undefined;
    }
    for (const p of pts) p.vaccinations.unshift({ id: uid("vac"), name: input.label.trim(), date: input.date, nextDue: input.nextDue || undefined, authorId: ctx.user.id, lotRef, productId: input.productId });
    audit(d, ctx, { module: "Patients", action: "Soin de groupe", target: litter.code, newValue: `${input.label} × ${pts.length}` });
    return { message: `${input.label} noté pour ${pts.length} animal(aux)${input.productId ? ", sorti du stock" : ""}.` };
  });

export const setLitterStatus: Service<{ litterId: string; status: "en_cours" | "sevree" | "close" }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...CARE_ROLES], "portée");
    const l = must((d.litters ?? []).find((x) => x.id === input.litterId), "Portée introuvable.");
    l.status = input.status;
    return { message: input.status === "sevree" ? "Portée notée comme sevrée." : input.status === "close" ? "Portée close." : "Portée rouverte." };
  });

/** Examen de la portée : une ligne par petit, les paramètres de l'espèce ; chaque examen va au dossier du petit. */
export const examLitter: Service<{ litterId: string; date: string; values: Record<string, Record<string, number | string>> }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...CARE_ROLES], "examen de portée");
    const litter = must((d.litters ?? []).find((l) => l.id === input.litterId), "Portée introuvable.");
    if (input.date > today(ctx)) fail("Date dans le futur.");
    const prof = profileOf(d.patients.find((p) => p.id === litter.motherId));
    const keys = new Set(prof.exam.map((e) => e.key));
    const at = input.date === today(ctx) ? ctx.now : `${input.date}T12:00:00`;
    let n = 0;
    for (const [pid, vals] of Object.entries(input.values)) {
      const clean = Object.fromEntries(Object.entries(vals).filter(([k, v]) => keys.has(k) && v !== "" && v != null && !(typeof v === "number" && !Number.isFinite(v))));
      if (!Object.keys(clean).length) continue;
      const p = must(d.patients.find((x) => x.id === pid && x.litterId === litter.id), "Petit introuvable dans cette portée.");
      const t = clean.temperature;
      if (typeof t === "number" && !(t > 25 && t < 45)) fail(`${p.name} : température invalide.`);
      (p.youngExams = p.youngExams ?? []).push({ id: uid("yex"), date: at, litterId: litter.id, values: clean, authorId: ctx.user.id });
      n++;
    }
    if (!n) fail("Saisissez au moins une valeur.");
    audit(d, ctx, { module: "Patients", action: "Examen de portée", target: litter.code, newValue: `${n} petit(s)` });
    return { message: `Examen enregistré pour ${n} petit(s), dans le dossier de chacun.` };
  });

function cleanBrood(r: Omit<BroodRecord, "id" | "authorId">): Omit<BroodRecord, "id" | "authorId"> {
  const dead = Math.round(r.dead || 0);
  if (dead < 0) fail("Nombre de morts invalide.");
  for (const [k, v] of [["eau", r.waterL], ["aliment", r.feedKg], ["température", r.tempC]] as const) if (v != null && !(v >= 0)) fail(`Valeur d'${k} invalide.`);
  if (r.tempC != null && r.tempC > 50) fail("Température invalide.");
  const sampleG = (r.sampleG ?? []).filter((g) => g > 0 && g < 20000);
  return { ...r, dead, sampleG: sampleG.length ? sampleG : undefined, cause: r.cause?.trim() || undefined, signs: r.signs?.trim() || undefined };
}

/** Relevé du jour d'une couvée suivie en lot (morts, pesée d'échantillon, eau, aliment, chaleur, signes). */
export const addBroodRecord: Service<{ litterId: string; record: Omit<BroodRecord, "id" | "authorId"> }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...CARE_ROLES], "relevé");
    const litter = must((d.litters ?? []).find((l) => l.id === input.litterId && l.mode === "lot"), "Couvée introuvable.");
    if (input.record.date > today(ctx)) fail("Date dans le futur.");
    const r = cleanBrood(input.record);
    const already = (litter.records ?? []).reduce((s, x) => s + x.dead, 0);
    if (already + r.dead > (litter.hatched ?? 0)) fail("Plus de morts que de petits éclos.");
    (litter.records = litter.records ?? []).push({ ...r, id: uid("brd"), authorId: ctx.user.id });
    litter.records.sort((a, b) => a.date.localeCompare(b.date));
    return { message: "Relevé du jour enregistré." };
  });

/** Relevé du jour d'un lot de jeunes volailles d'une exploitation : les morts mettent l'effectif à jour. */
export const addFarmBroodRecord: Service<{ farmId: string; lotId: string; record: Omit<BroodRecord, "id" | "authorId" | "lotId"> }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "assistant"], "relevé");
    const f = must(d.farms.find((x) => x.id === input.farmId), "Exploitation introuvable.");
    const lot = must(f.lots.find((l) => l.id === input.lotId), "Lot introuvable.");
    if (input.record.date > today(ctx)) fail("Date dans le futur.");
    const r = cleanBrood(input.record);
    const last = f.headcounts.filter((h) => h.lotId === lot.id).sort((a, b) => b.date.localeCompare(a.date))[0]?.count ?? 0;
    if (r.dead > last) fail(`Plus de morts que l'effectif du lot (${last}).`);
    (f.broodRecords = f.broodRecords ?? []).push({ ...r, id: uid("brd"), authorId: ctx.user.id, lotId: lot.id });
    if (r.dead > 0) {
      f.movements.push({ id: uid("mvt"), lotId: lot.id, date: r.date, type: "mortalite", count: r.dead, note: r.cause ?? "Relevé de démarrage" });
      f.headcounts.push({ id: uid("hc"), lotId: lot.id, date: r.date === today(ctx) ? ctx.now : `${r.date}T23:59:00`, count: last - r.dead, authorId: ctx.user.id, source: "visite" });
    }
    return { message: r.dead ? `Relevé enregistré : effectif du lot ${last - r.dead}.` : "Relevé enregistré." };
  });

/** Bornes des constantes des nouveau-nés pour une espèce, saisies par la clinique (DG ou vétérinaire). */
export const saveYoungBounds: Service<{ species: string; bounds: Record<string, { min?: number; max?: number }> }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet"], "repères");
    const key = youngKey(input.species);
    const allowed = new Set(YOUNG_PROFILES[key].exam.filter((e) => e.kind === "number").map((e) => e.key));
    const clean: Record<string, { min?: number; max?: number }> = {};
    for (const [k, b] of Object.entries(input.bounds)) {
      if (!allowed.has(k)) continue;
      const min = b.min != null && Number.isFinite(b.min) ? b.min : undefined;
      const max = b.max != null && Number.isFinite(b.max) ? b.max : undefined;
      if (min != null && max != null && min > max) fail("Une borne basse dépasse la borne haute.");
      if (min != null || max != null) clean[k] = { min, max };
    }
    d.settings.youngBounds = { ...(d.settings.youngBounds ?? {}), [key]: clean };
    audit(d, ctx, { module: "Paramètres", action: "Repères des nouveau-nés", target: YOUNG_PROFILES[key].label });
    return { message: `Repères enregistrés pour ${YOUNG_PROFILES[key].label.toLowerCase()} (à valider).` };
  });
