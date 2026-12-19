import { hasDuty } from "../permissions";
/**
 * Organigramme (postes et fiches de poste) et fiches de process.
 * Le DG construit l'organigramme et valide les process ; chacun peut proposer un process en brouillon.
 */
import { uid } from "../format";
import { wouldLoop } from "../organisation";
import type { OrgPosition, ProcessSheet } from "../types";
import { audit, fail, must, nextCode, produce, type Service } from "./core";

const isDG = (r: string) => r === "dg";

export type PositionInput = Omit<OrgPosition, "id" | "updatedAt" | "order"> & { id?: string; order?: number };

export const savePosition: Service<PositionInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    if (!isDG(ctx.user.roleId)&&!hasDuty(d,ctx.user,"positions")) fail("Modification réservée au DG ou à son délégué.");
    if (!input.title.trim()) fail("Intitulé du poste requis.");
    d.orgPositions = d.orgPositions ?? [];
    if (input.parentId && !d.orgPositions.some((p) => p.id === input.parentId)) fail("Poste de rattachement introuvable.");
    if (input.id && input.parentId === input.id) fail("Un poste ne peut pas être rattaché à lui-même.");
    if (input.id && wouldLoop(d, input.id, input.parentId)) fail("Ce rattachement créerait une boucle dans l'organigramme.");
    if (input.backupId && input.backupId === input.id) fail("Le remplaçant doit être un autre poste.");
    for (const u of input.holderIds) if (!d.users.some((x) => x.id === u)) fail("Membre introuvable.");
    const clean = {
      ...input,
      title: input.title.trim(),
      mission: input.mission.trim(),
      tasks: input.tasks.filter((t) => t.text.trim()).map((t) => ({ ...t, text: t.text.trim() })),
      responsibilities: input.responsibilities.map((x) => x.trim()).filter(Boolean),
      skills: input.skills.map((x) => x.trim()).filter(Boolean),
      interactions: input.interactions.filter((i) => i.subject.trim() && (i.kind === "interne" ? !!i.withPositionId && i.withPositionId !== input.id : !!i.partner?.trim())),
      leaveRule: input.leaveRule?.trim() || undefined,
    };
    if (input.id) {
      const p = must(d.orgPositions.find((x) => x.id === input.id));
      Object.assign(p, clean, { order: input.order ?? p.order, updatedAt: ctx.now });
      audit(d, ctx, { module: "Organisation", action: "Poste modifié", target: p.title });
      return { message: "Fiche de poste enregistrée.", data: p.id };
    }
    const id = uid("pos");
    const order = input.order ?? Math.max(0, ...d.orgPositions.map((p) => p.order)) + 1;
    d.orgPositions.push({ ...clean, id, order, updatedAt: ctx.now });
    audit(d, ctx, { module: "Organisation", action: "Poste créé", target: clean.title });
    return { message: "Poste ajouté à l'organigramme.", data: id };
  });

export const deletePosition: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    if (!isDG(ctx.user.roleId)) fail("Seul le DG modifie l'organigramme.");
    const p = must((d.orgPositions ?? []).find((x) => x.id === id));
    d.orgPositions = (d.orgPositions ?? []).filter((x) => x.id !== id);
    for (const x of d.orgPositions) {
      // Les postes rattachés remontent d'un niveau ; les liens vers le poste supprimé disparaissent.
      if (x.parentId === id) x.parentId = p.parentId;
      if (x.backupId === id) x.backupId = undefined;
      x.interactions = x.interactions.filter((i) => i.withPositionId !== id);
    }
    for (const s of d.processes ?? []) {
      if (s.ownerPositionId === id) s.ownerPositionId = undefined;
      for (const st of s.steps) if (st.positionId === id) st.positionId = undefined;
    }
    audit(d, ctx, { module: "Organisation", action: "Poste supprimé", target: p.title });
    return { message: "Poste retiré ; les postes rattachés remontent d'un niveau." };
  });

export type ProcessInput = Pick<ProcessSheet, "title" | "scope" | "domain" | "objective" | "trigger" | "ownerPositionId" | "steps" | "documents" | "indicators" | "faq" | "keywords"> & { id?: string };

export const saveProcess: Service<ProcessInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    if (ctx.user.roleId === "confrere") fail("Les confrères externes ne rédigent pas les process de la clinique.");
    if (!input.title.trim()) fail("Titre requis.");
    const steps = input.steps.filter((s) => s.text.trim()).map((s) => ({ ...s, text: s.text.trim(), delay: s.delay?.trim() || undefined, tool: s.tool?.trim() || undefined }));
    if (!steps.length) fail("Ajoutez au moins une étape.");
    const clean = {
      ...input,
      title: input.title.trim(),
      objective: input.objective.trim(),
      trigger: input.trigger.trim(),
      steps,
      documents: input.documents.map((x) => x.trim()).filter(Boolean),
      indicators: input.indicators.map((x) => x.trim()).filter(Boolean),
      faq: input.faq.filter((f) => f.q.trim() && f.a.trim()).map((f) => ({ q: f.q.trim(), a: f.a.trim() })),
      keywords: input.keywords.map((x) => x.trim()).filter(Boolean),
    };
    d.processes = d.processes ?? [];
    if (input.id) {
      const p = must(d.processes.find((x) => x.id === input.id));
      if (!isDG(ctx.user.roleId) && p.status === "valide") {
        // Une fiche validée modifiée par un autre membre repasse en brouillon jusqu'à la nouvelle validation du DG.
        Object.assign(p, clean, { version: p.version + 1, updatedAt: ctx.now, status: "brouillon", validatedById: undefined });
      } else Object.assign(p, clean, { version: p.version + 1, updatedAt: ctx.now });
      audit(d, ctx, { module: "Organisation", action: "Process modifié", target: `${p.code} v${p.version}` });
      return { message: p.status === "brouillon" ? `Fiche enregistrée en brouillon (version ${p.version}).` : `Fiche mise à jour (version ${p.version}).`, data: p.id };
    }
    const id = uid("prc");
    const code = nextCode(d, "prc", "PRC", 3);
    d.processes.unshift({ ...clean, id, code, status: "brouillon", version: 1, authorId: ctx.user.id, updatedAt: ctx.now });
    return { message: `Fiche ${code} créée en brouillon.`, data: id };
  });

export const setProcessStatus: Service<{ id: string; status: ProcessSheet["status"] }> = (db, ctx, input) =>
  produce(db, (d) => {
    const p = must((d.processes ?? []).find((x) => x.id === input.id));
    if (!isDG(ctx.user.roleId)&&!(hasDuty(d,ctx.user,"processes")&&p.scope==="interne"&&["valide","archive"].includes(input.status))) fail("Validation réservée au DG ou à son délégué pour les procédures internes.");
    p.status = input.status;
    p.validatedById = input.status === "valide" ? ctx.user.id : input.status === "brouillon" ? undefined : p.validatedById;
    p.updatedAt = ctx.now;
    audit(d, ctx, { module: "Organisation", action: input.status === "valide" ? "Process validé" : input.status === "archive" ? "Process archivé" : "Process repassé en brouillon", target: p.code });
    return { message: input.status === "valide" ? "Fiche validée : l'équipe et l'assistant s'y réfèrent." : input.status === "archive" ? "Fiche archivée." : "Fiche repassée en brouillon." };
  });

export const deleteProcess: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    const p = must((d.processes ?? []).find((x) => x.id === id));
    if (p.status !== "brouillon") fail("Seul un brouillon peut être supprimé ; archivez une fiche validée.");
    if (!isDG(ctx.user.roleId) && p.authorId !== ctx.user.id) fail("Seuls l'auteur et le DG suppriment un brouillon.");
    d.processes = (d.processes ?? []).filter((x) => x.id !== id);
    return { message: "Brouillon supprimé." };
  });
