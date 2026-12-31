import { cleanSpecies, fitsSpecies, programSpecies, speciesText } from "../speciesTag";
import { speciesOf } from "../farmProfile";
import {birdAdjust,birdSafe,birdRefresh,type BirdProfile,bdTake,bdUndo,bdClean} from "../bandDose";
import { applyMovement } from "./inventoryService";
import { addDays, daysBetween, uid } from "../format";
import { sortSteps, stepAmount, stepDates } from "../stagedProtocol";
import { packageLines, patientProfile } from "../tariffs";
import { countsFromOne, PROPHY_KIND, scheduleSteps, startsAtOne, weekDay } from "../prophylaxis";
import type { DemoDB, ProphylaxisPlan, ProphylaxisProgram, ProphyPlanStep, ProphyProduct, ProphyStepTemplate, ProphyTarget } from "../types";
import { audit, fail, must, nextCode, produce, requireRole, type Service } from "./core";

const EDIT = ["dg", "vet"] as const;
const APPLY = ["dg", "vet", "assistant"] as const;

/**
 * Produits d'une action : nom et unité repris de la pharmacie. Dans un modèle, le prix d'un article suit la pharmacie
 * (rien n'est stocké) ; dans un programme appliqué (`freeze`), le prix est figé pour que le devis remis ne bouge plus.
 */
function cleanProducts(d: DemoDB, lines: ProphyProduct[] | undefined, freeze: boolean, action: string): ProphyProduct[] | undefined {
  const out: ProphyProduct[] = [];
  for (const l of lines ?? []) {
    const prod = l.productId ? d.products.find((x) => x.id === l.productId) : undefined;
    if (l.productId && !prod) fail(`« ${action} » : un produit n'existe plus en pharmacie. Retirez-le ou choisissez-en un autre.`);
    const name = (prod?.name ?? l.name ?? "").trim();
    if (!name) continue;
    if (!(l.qty > 0)) fail(`« ${action} » : indiquez la quantité de ${name}.`);
    if (l.basis === "pour_n" && !(l.per && l.per >= 1)) fail(`« ${action} » : indiquez pour combien d'animaux ${name} suffit.`);
    if (!prod && l.unitPrice !== undefined && !(l.unitPrice >= 0)) fail(`« ${action} » : prix de ${name} invalide.`);
    out.push({
      id: l.id || uid("ppr"),
      productId: prod?.id,measure:bdClean(l.measure),
      name,
      role: l.role === "equivalent" ? "equivalent" : "principal",
      basis: l.basis === "pour_n" || l.basis === "forfait" ? l.basis : "par_sujet",
      qty: l.qty,
      per: l.basis === "pour_n" ? Math.round(l.per!) : undefined,
      unit: prod?.saleUnit ?? (l.unit?.trim() || undefined),
      unitPrice: prod ? (freeze ? (l.unitPrice ?? prod.salePrice) : undefined) : l.unitPrice,
      note: l.note?.trim() || undefined,
    });
  }
  return out.length ? out : undefined;
}

const cleanSteps = (d: DemoDB, steps: ProphyStepTemplate[], fromOne: boolean): ProphyStepTemplate[] =>
  steps
    .filter((s) => s.label.trim())
    .map((s) => ({ ...s, id: s.id || uid("pst"), week: s.week === undefined ? undefined : Math.round(s.week), day: s.week === undefined ? Math.round(s.day) : weekDay(Math.round(s.week), fromOne), label: s.label.trim(), product: s.product?.trim() || undefined, dose: s.dose?.trim() || undefined, route: s.route?.trim() || undefined, note: s.note?.trim() || undefined, products: cleanProducts(d, s.products, false, s.label.trim()) }))
    .sort((a, b) => a.day - b.day);

/** Nom des produits principaux d'une action (pour l'historique). */
const principalNames = (s: ProphyStepTemplate) => (s.products ?? []).filter((l) => l.role === "principal").map((l) => l.name).join(" + ") || undefined;

const autoClose = (p: ProphylaxisPlan, today: string) => {
  if (p.status === "en_cours" && p.steps.every((s) => s.status !== "a_faire")) {
    p.status = "termine";
    p.closedAt = today;
  }
};

export type ProgramInput = Pick<ProphylaxisProgram, "bird" | "name" | "species" | "speciesList" | "category" | "startLabel" | "advice" | "description" | "steps"> & { id?: string };

/** Créer ou modifier un modèle de programme. */
export const saveProphylaxisProgram: Service<ProgramInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...EDIT], "modèles de prophylaxie");
    if (!input.name.trim()) fail("Donnez un nom au programme.");
    if (!input.species) fail("Choisissez l'espèce.");
    const bird=birdSafe(input.bird);
    const steps = cleanSteps(d, birdAdjust(input.steps,bird), countsFromOne(input));
    if (!steps.length) fail("Ajoutez au moins une action (jour + action).");
    if (steps.some((s) => !Number.isFinite(s.day) || s.day < 0)) fail("Indiquez le jour ou la semaine de chaque action (Jour 14, Semaine 2…).");
    d.prophylaxisPrograms = d.prophylaxisPrograms ?? [];
    const speciesList = input.speciesList && cleanSpecies(input.speciesList);
    const base = {bird, name: input.name.trim(), species: speciesList ? (speciesList[0] ?? "Autre") : input.species, speciesList, category: input.category?.trim() || undefined, startLabel: input.startLabel.trim() || "Début du programme (J0)", advice: input.advice?.trim() ?? undefined, description: input.description?.trim() || undefined, steps };
    if (input.id) {
      const p = must(d.prophylaxisPrograms.find((x) => x.id === input.id), "Programme introuvable.");
      Object.assign(p, base, { updatedAt: ctx.now.slice(0, 10) });
      audit(d, ctx, { module: "exploitations", action: "update", target: `Modèle de prophylaxie modifié : ${p.name}` });
      return { message: `Modèle « ${p.name} » enregistré. Les programmes déjà appliqués ne changent pas.`, data: p.id };
    }
    const id = uid("pgm");
    d.prophylaxisPrograms.push({ id, code: nextCode(d, "prophyProgram", "PRO"), ...base, active: true, createdAt: ctx.now.slice(0, 10) });
    audit(d, ctx, { module: "exploitations", action: "create", target: `Modèle de prophylaxie créé : ${base.name}` });
    return { message: `Modèle « ${base.name} » créé.`, data: id };
  });

export const setProgramActive: Service<{ id: string; active: boolean }> = (db, ctx, { id, active }) =>
  produce(db, (d) => {
    requireRole(ctx, [...EDIT], "modèles de prophylaxie");
    const p = must((d.prophylaxisPrograms ?? []).find((x) => x.id === id), "Programme introuvable.");
    p.active = active;
    return { message: active ? `Modèle « ${p.name} » réactivé.` : `Modèle « ${p.name} » archivé.` };
  });

export interface AssignInput {
  bird?:BirdProfile;
  programId: string;
  target: ProphyTarget;
  farmId?: string;
  lotId?: string;
  animalId?: string;
  patientId?: string;
  count?: number;
  startDate: string;
  /** v135 : espèce du cheptel, quand le modèle en vise plusieurs. */
  species?: string;
  /** Dates modifiées avant validation (id d'action → date). */
  dates?: Record<string, string>;
  vetId?: string;
  note?: string;
  /** Les actions dont la date est déjà passée ont été faites (saisie d'un programme commencé avant Cliva). */
  pastDone?: boolean;
}

/** Appliquer un modèle : copie les actions avec leurs dates prévues (le modèle reste inchangé). */
export const assignProphylaxis: Service<AssignInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...APPLY], "application d'un programme de prophylaxie");
    const pg = must((d.prophylaxisPrograms ?? []).find((x) => x.id === input.programId), "Choisissez un programme.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate)) fail("Indiquez la date de début.");
    let species = pg.species;
    if (input.target === "patient") {
      const pt = must(d.patients.find((x) => x.id === input.patientId), "Choisissez l'animal.");
      species = pt.species;
      if (!fitsSpecies(programSpecies(pg), species)) fail(`Ce programme est fait pour : ${speciesText(programSpecies(pg))}. ${pt.name} est de l'espèce ${species}.`);
    } else {
      const f = must(d.farms.find((x) => x.id === input.farmId), "Choisissez l'exploitation.");
      const several = programSpecies(pg).length !== 1;
      if (input.target === "lot") {
        const l = must(f.lots.find((x) => x.id === input.lotId), "Choisissez la bande ou le lot.");
        if (several) species = speciesOf(l.species);
      }
      if (input.target === "cheptel" && several && input.species) species = input.species;
      if (input.target === "animal") {
        const a = must(f.animals?.find((x) => x.id === input.animalId), "Choisissez l'animal identifié.");
        species = a.species;
      }
    }
    const bird=birdSafe(input.bird??pg.bird);
    if((input.target==="lot"||input.target==="cheptel")&&bird&&bird.kind!=="manual"&&(!Number.isSafeInteger(input.count)||!input.count||input.count<1))fail("Précisez l’effectif de la bande.");
    const fromOne = countsFromOne(pg), offset = fromOne ? 1 : 0;
    const today = ctx.now.slice(0, 10);
    const steps: ProphyPlanStep[] = birdAdjust(scheduleSteps(pg.steps,input.startDate,offset).map(s=>({...s,dueDate:input.dates?.[s.id]||s.dueDate})),bird,input.startDate).map((s) => {
      const dueDate = input.dates?.[s.id] || s.dueDate;
      const past = !!input.pastDone && dueDate < today;
      return { ...s, bandUses:undefined,logId:undefined,id: uid("pps"), dueDate, products: cleanProducts(d, s.products, true, s.label), status: past ? "fait" : "a_faire", ...(past ? { doneDate: dueDate, doneById: ctx.user.id, doneNote: "Fait avant la saisie dans Cliva" } : {}) };
    });
    const id = uid("ppl");
    const code = nextCode(d, "prophyPlan", "PPX");
    const plan: ProphylaxisPlan = {
      id, code,bird, programId: pg.id, name: pg.name, species, target: input.target, farmId: input.target === "patient" ? undefined : input.farmId, lotId: input.target === "lot" ? input.lotId : undefined,
      animalId: input.target === "animal" ? input.animalId : undefined, patientId: input.target === "patient" ? input.patientId : undefined,
      count: input.target === "lot" || input.target === "cheptel" ? input.count || undefined : 1, startDate: input.startDate, startLabel: pg.startLabel, advice: pg.advice, fromOne, steps,
      status: "en_cours", vetId: input.vetId || ctx.user.id, note: input.note?.trim() || undefined, createdAt: ctx.now.slice(0, 10), createdById: ctx.user.id,
    };
    d.prophylaxisPlans = d.prophylaxisPlans ?? [];
    d.prophylaxisPlans.unshift(plan);
    audit(d, ctx, { module: "exploitations", action: "create", target: `Prophylaxie ${code} appliquée : ${pg.name}` });
    const done = steps.filter((s) => s.status === "fait").length;
    autoClose(plan, today);
    return { message: `Programme ${code} appliqué : ${steps.length - done} action(s) planifiée(s)${done ? `, ${done} déjà faite(s)` : ""}.`, data: id };
  });

const plan = (d: DemoDB, id: string) => must((d.prophylaxisPlans ?? []).find((x) => x.id === id), "Programme introuvable.");
const step = (p: ProphylaxisPlan, id: string) => must(p.steps.find((x) => x.id === id), "Action introuvable.");

/**
 * v129 : protocole par étapes mis au dossier de l'animal, depuis un devis ou un modèle.
 * Chaque étape devient une action datée : rappel dans l'agenda, à noter faite le moment venu.
 */
export const startProtocol: Service<{ quoteId?: string; packageId?: string; patientId: string; startDate: string; dates?: Record<string, string> }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "assistant", "accueil"], "mise au dossier d'un protocole");
    const DAY = /^\d{4}-\d{2}-\d{2}$/;
    if (!DAY.test(input.startDate)) fail("Indiquez la date de départ.");
    const pt = must(d.patients.find((x) => x.id === input.patientId), "Choisissez l'animal.");
    if (pt.vitalStatus !== "vivant") fail("Cet animal n'est plus suivi.");
    const q = input.quoteId ? must(d.quotes.find((x) => x.id === input.quoteId), "Devis introuvable.") : undefined;
    const pkg = q ? undefined : must((d.carePackages ?? []).find((x) => x.id === input.packageId), "Choisissez un protocole.");
    const src = q ? q.protocol?.steps : pkg?.steps;
    if (!src?.length) fail("Ce document ne contient pas d'étapes.");
    if (q) {
      if (q.clientId && q.clientId !== pt.ownerId) fail("Cet animal n'appartient pas au client du devis.");
      if (q.status === "refuse") fail("Ce devis a été refusé.");
      if ((d.prophylaxisPlans ?? []).some((x) => x.protocol?.quoteId === q.id && x.status !== "arrete")) fail("Ce protocole est déjà au dossier.");
      q.clientId = pt.ownerId;
      q.patientId = pt.id;
      if (q.status === "brouillon" || q.status === "envoye") q.status = "accepte";
    }
    const lines = q ? q.lines : packageLines(d, pkg!, patientProfile(d, pt));
    const at = stepDates(input.startDate, src!, input.dates), ids = new Map(src!.map((s) => [s.id, uid("pps")]));
    const steps: ProphyPlanStep[] = sortSteps(src!).map((s) => {
      const dueDate = at[s.id]!;
      if (!DAY.test(dueDate) || dueDate < input.startDate) fail(`Date invalide pour « ${s.title} ».`);
      return { id: ids.get(s.id)!, afterId: s.after ? ids.get(s.after) : undefined, day: daysBetween(input.startDate, dueDate), kind: s.kind, label: s.title, note: s.why, price: stepAmount(lines, s.id) || undefined, dueDate, status: "a_faire" as const };
    }).sort((a, b) => a.day - b.day);
    const id = uid("ppl"), code = nextCode(d, "prophyPlan", "PPX"), name = q?.protocol?.name ?? pkg!.name;
    (d.prophylaxisPlans ??= []).unshift({ id, code, name, species: pt.species, target: "patient", patientId: pt.id, count: 1, startDate: input.startDate, startLabel: "jour 0", protocol: { packageId: pkg?.id ?? q?.packageId, quoteId: q?.id }, steps, status: "en_cours", vetId: ctx.user.id, createdAt: ctx.now.slice(0, 10), createdById: ctx.user.id });
    audit(d, ctx, { module: "Patients", action: "Protocole mis au dossier", target: `${pt.name} · ${name} (${code})`, newValue: `${steps.length} étape(s)` });
    return { message: `Protocole au dossier de ${pt.name} : ${steps.length} étape(s), avec leurs rappels dans l'agenda.`, data: id };
  });

/** Protocole : une étape faite en retard repousse les suivantes, pour ne jamais raccourcir un délai.
 * v133 : une étape comptée depuis une autre ne bouge qu'avec celle-ci. */
function keepDelays(p: ProphylaxisPlan, s: ProphyPlanStep, date: string): number {
  if (!p.protocol) return 0;
  const shifted = new Map<string, { day: number; date: string }>([[s.id, { day: s.day, date }]]);
  // Une étape liée peut dépendre d'une autre déplacée dans ce même passage : on repasse tant que quelque chose bouge.
  for (let again = true; again; ) {
    again = false;
    for (const x of p.steps) {
      if (x.status !== "a_faire" || x.id === s.id) continue;
      const linked = !!x.afterId && p.steps.some((y) => y.id === x.afterId);
      const ref = linked ? shifted.get(x.afterId!) : x.day > s.day ? shifted.get(s.id) : undefined;
      if (!ref) continue;
      const min = addDays(ref.date, x.day - ref.day);
      if (x.dueDate < min) { x.dueDate = min; shifted.set(x.id, { day: x.day, date: min }); again = true; }
    }
  }
  return shifted.size - 1;
}

/** Noter une action comme faite : elle rejoint l'historique de l'élevage ou le carnet du patient. */
export const markProphyStepDone: Service<{ planId: string; stepId: string; date: string; note?: string; lotRef?: string; product?: string; bandUses?:import("../bandDose").BandUse[];bandStock?:boolean }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...APPLY], "suivi de la prophylaxie");
    const p = plan(d, input.planId);
    const s = step(p, input.stepId);
    if (s.status === "fait") fail("Cette action est déjà notée comme faite.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) fail("Indiquez la date de réalisation.");
    if (input.date > ctx.now.slice(0, 10)) fail("La date de réalisation ne peut pas être dans le futur.");
    bdTake(d,ctx,p,s,input);
    s.status = "fait";
    const moved = keepDelays(p, s, input.date);
    s.doneDate = input.date;
    s.doneById = ctx.user.id;
    s.doneNote = input.note?.trim() || undefined;
    s.lotRef = input.lotRef?.trim() || undefined;
    if (input.product?.trim()) s.product = input.product.trim();
    const used = s.product ?? principalNames(s);
    const label = `${s.label}${used ? ` (${used})` : ""}`;
    if (p.target === "patient") {
      const pt = must(d.patients.find((x) => x.id === p.patientId), "Animal introuvable.");
      if (s.kind === "vaccination") {
        const next = p.steps.filter((x) => x.status === "a_faire" && x.kind === "vaccination").sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
        s.logId = uid("vac");
        pt.vaccinations.unshift({ id: s.logId, name: label, date: input.date, nextDue: next?.dueDate, authorId: ctx.user.id, lotRef: s.lotRef });
      }
    } else {
      const f = must(d.farms.find((x) => x.id === p.farmId), "Exploitation introuvable.");
      f.interventions = f.interventions ?? [];
      s.logId = uid("fint");
      f.interventions.unshift({ id: s.logId, date: input.date, kind: PROPHY_KIND[s.kind].farmKind, species: p.species, lotId: p.lotId, count: Math.max(1,(p.count??1)-(s.fieldCount??0)),animalId:p.animalId,missionId:p.missionId,group:p.groupLabel, product: used, productId: s.productId ?? s.products?.find((l) => l.role === "principal")?.productId, note: `${p.code} · ${s.kind==="complement_alimentaire"?"Complément alimentaire · ":""}${s.label}${s.dose ? ` · ${s.dose}` : ""}${s.route ? ` · ${s.route}` : ""}${s.doneNote ? ` · ${s.doneNote}` : ""}`, byId: ctx.user.id });
    }
    autoClose(p, ctx.now.slice(0, 10));
    audit(d, ctx, { module: "exploitations", action: "update", target: `${p.code} : ${s.label} fait le ${input.date}` });
    return { message: `« ${s.label} » noté comme fait.${moved ? ` ${moved} étape(s) suivante(s) décalée(s) pour garder les délais.` : ""}${p.status === "termine" ? " Terminé." : ""}` };
  });

/** v125 : l'action a été faite et le vaccin est déjà au carnet : on les relie, sans doublon ni stock. */
export const linkProphyStep: Service<{ planId: string; stepId: string; vaccinationId: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...APPLY], "réalisation d'une action de prophylaxie");
    const p = plan(d, input.planId);
    const s = step(p, input.stepId);
    if (s.status !== "a_faire") fail("Cette action n'est plus à faire.");
    const v = must(d.patients.find((x) => x.id === p.patientId)?.vaccinations.find((x) => x.id === input.vaccinationId), "Vaccin du carnet introuvable.");
    if (p.steps.some((x) => x.logId === v.id || x.linkedVaccinationId === v.id)) fail("Ce vaccin répond déjà à une autre action du programme.");
    Object.assign(s, { status: "fait", doneDate: v.date.slice(0, 10), doneById: ctx.user.id, linkedVaccinationId: v.id, lotRef: v.lotRef, doneNote: `Déjà au carnet : ${v.name}` });
    keepDelays(p, s, s.doneDate!);
    autoClose(p, ctx.now.slice(0, 10));
    audit(d, ctx, { module: "exploitations", action: "update", target: `${p.code} : ${s.label} relié au carnet (${v.name})` });
    return { message: `« ${s.label} » noté comme fait le ${v.date.slice(0, 10).split("-").reverse().join("/")}.` };
  });

/** Annuler la réalisation (erreur de saisie) : l'action revient « à faire » et sa trace est retirée. */
export const undoProphyStep: Service<{ planId: string; stepId: string }> = (db, ctx, { planId, stepId }) =>
  produce(db, (d) => {
    requireRole(ctx, [...EDIT], "correction de la prophylaxie");
    const p = plan(d, planId);
    const s = step(p, stepId);
    if (s.logId) {
      const vac = d.patients.find((x) => x.id === p.patientId)?.vaccinations.find((v) => v.id === s.logId);
      if (vac?.consultationId) fail(`Ce vaccin a été enregistré sur la fiche ${d.consultations.find((c) => c.id === vac.consultationId)?.code ?? ""} : retirez-le de cette fiche (la dose revient en stock), puis remettez l'action à faire.`);
      const fi = d.farms.find((x) => x.id === p.farmId)?.interventions?.find((i) => i.id === s.logId);
      if(fi?.roundToken)fail("Intervention liée à une visite. Corrigez son dossier pour conserver la traçabilité.");
      for (const o of fi?.stockOut ?? []) if (o.lotId) applyMovement(d, ctx, { lotId: o.lotId, type: "correction", qty: o.qty, ref: { kind: "exploitation", id: p.farmId! }, note: `Séance annulée : ${s.label}`, opKey: `ppxback-${s.logId}-${o.lotId}` });
      const pt = d.patients.find((x) => x.id === p.patientId);
      if (pt) pt.vaccinations = pt.vaccinations.filter((v) => v.id !== s.logId);
      const f = d.farms.find((x) => x.id === p.farmId);
      if (f?.interventions) f.interventions = f.interventions.filter((i) => i.id !== s.logId);
    }
    bdUndo(d,s);
    Object.assign(s, { status: "a_faire", doneDate: undefined, doneById: undefined, doneNote: undefined, lotRef: undefined, logId: undefined, linkedVaccinationId: undefined });
    if (p.status === "termine") {
      p.status = "en_cours";
      p.closedAt = undefined;
    }
    return { message: `« ${s.label} » remis à faire.` };
  });

export interface StepPatch {
  planId: string;
  stepId: string;
  dueDate?: string;
  label?: string;
  kind?: ProphyPlanStep["kind"];
  product?: string;
  dose?: string;
  route?: string;
  note?: string;
  /** Produits de l'action (prix figés ; un produit ajouté prend le prix actuel de la pharmacie). */
  products?: ProphyProduct[];
  /** Décaler aussi les actions suivantes encore à faire du même nombre de jours. */
  shiftFollowing?: boolean;
}

/** Modifier une action d'un programme appliqué (date, produit…), ou la reporter avec les suivantes. */
export const editProphyStep: Service<StepPatch> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...APPLY], "modification de la prophylaxie");
    const p = plan(d, input.planId);
    const s = step(p, input.stepId);
    if(s.bandUses?.length)fail("Annulez la réalisation avant de la modifier.");
    if (input.label !== undefined && !input.label.trim()) fail("L'action doit avoir un libellé.");
    let shifted = 0;
    if (input.dueDate && input.dueDate !== s.dueDate) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dueDate)) fail("Date invalide.");
      const delta = Math.round((Date.parse(input.dueDate) - Date.parse(s.dueDate)) / 864e5);
      if (input.shiftFollowing && s.status === "a_faire")
        for (const o of p.steps)
          if (o.id !== s.id && o.status === "a_faire" && o.dueDate >= s.dueDate) {
            o.dueDate = addDays(o.dueDate, delta);
            shifted++;
          }
      s.dueDate = input.dueDate;
    }
    if (input.label !== undefined) s.label = input.label.trim();
    if (input.kind) s.kind = input.kind;
    for (const k of ["product", "dose", "route", "note"] as const) if (input[k] !== undefined) s[k] = input[k]!.trim() || undefined;
    if (input.products !== undefined) s.products = cleanProducts(d,birdAdjust([{...s,products:input.products}],p.bird,p.startDate)[0].products, true, s.label);
    birdRefresh(p);
    p.steps.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    return { message: `Action modifiée${shifted ? ` ; ${shifted} action(s) suivante(s) décalée(s)` : ""}.` };
  });

export const addProphyStep: Service<{ planId: string; step: Omit<ProphyStepTemplate, "id" | "day"> & { dueDate: string } }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...APPLY], "modification de la prophylaxie");
    const p = plan(d, input.planId);
    if (!input.step.label.trim()) fail("Décrivez l'action.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.step.dueDate)) fail("Indiquez la date prévue.");
    const day = Math.round((Date.parse(input.step.dueDate) - Date.parse(p.startDate)) / 864e5) + (p.fromOne ?? startsAtOne(p.steps) ? 1 : 0);
    p.steps.push({ ...input.step, bandUses:undefined,logId:undefined,label: input.step.label.trim(), id: uid("pps"), day, status: "a_faire", products: cleanProducts(d,birdAdjust([{...input.step,day,id:""}],p.bird,p.startDate)[0].products, true, input.step.label.trim()) });
    birdRefresh(p);
    p.steps.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    if (p.status === "termine") p.status = "en_cours";
    return { message: "Action ajoutée au programme." };
  });

export const cancelProphyStep: Service<{ planId: string; stepId: string; restore?: boolean }> = (db, ctx, { planId, stepId, restore }) =>
  produce(db, (d) => {
    requireRole(ctx, [...APPLY], "modification de la prophylaxie");
    const p = plan(d, planId);
    const s = step(p, stepId);
    if (s.status === "fait") fail("Action déjà faite : utilisez « Annuler la saisie ».");
    s.status = restore ? "a_faire" : "annule";
    if (!restore) autoClose(p, ctx.now.slice(0, 10));
    else if (p.status === "termine") p.status = "en_cours";
    return { message: restore ? "Action rétablie." : `« ${s.label} » retirée du programme.` };
  });

export const closeProphyPlan: Service<{ planId: string; note?: string; reopen?: boolean }> = (db, ctx, { planId, note, reopen }) =>
  produce(db, (d) => {
    requireRole(ctx, [...EDIT], "arrêt d'un programme de prophylaxie");
    const p = plan(d, planId);
    if (reopen) {
      p.status = "en_cours";
      p.closedAt = undefined;
      return { message: `${p.code} repris.` };
    }
    p.status = "arrete";
    p.closedAt = ctx.now.slice(0, 10);
    if (note?.trim()) p.note = [p.note, `Arrêt : ${note.trim()}`].filter(Boolean).join("\n");
    audit(d, ctx, { module: "exploitations", action: "update", target: `${p.code} arrêté` });
    return { message: `${p.code} arrêté. Les actions faites restent dans l'historique.` };
  });

/** Enregistrer un programme appliqué (et ses modifications) comme nouveau modèle réutilisable. */
export const planToProgram: Service<{ planId: string; name: string }, string> = (db, ctx, { planId, name }) => {
  const p = (db.prophylaxisPlans ?? []).find((x) => x.id === planId);
  if (!p) return { ok: false, error: "Programme introuvable." };
  const offset = countsFromOne(p) ? 1 : 0;
  const steps = p.steps.filter((s) => s.status !== "annule").map((s) => ({ id: uid("pst"), day: Math.round((Date.parse(s.dueDate) - Date.parse(p.startDate)) / 864e5) + offset, kind: s.kind, label: s.label, product: s.product, dose: s.dose, route: s.route, note: s.note, products: s.products }));
  return saveProphylaxisProgram(db, ctx, { name,bird:p.bird, species: p.species, category: undefined, startLabel: p.startLabel, advice: p.advice, description: `Créé à partir de ${p.code}.`, steps });
};
