/** Rapports d'examens complémentaires : création, modification tant qu'ils ne sont pas validés, validation. */
import { uid } from "../format";
import type { ExamReport } from "../types";
import { audit, fail, must, nextCode, produce, requireRole, type Service } from "./core";

export const EXAM_REPORT_KINDS: Record<ExamReport["kind"], string> = {
  echographie: "Échographie",
  radiographie: "Radiographie",
  autopsie: "Autopsie",
  endoscopie: "Endoscopie",
  biologie: "Analyses de laboratoire",
  ecg: "Électrocardiogramme",
  cytologie: "Cytologie",
  autre: "Autre examen",
};

export type ExamReportInput = Omit<ExamReport, "id" | "code" | "clientId" | "status" | "authorId" | "createdAt" | "validatedAt"> & { id?: string };

const MAX_IMAGES = 12;

export const saveExamReport: Service<ExamReportInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "assistant"], "rapport d'examen");
    const p = must(d.patients.find((x) => x.id === input.patientId), "Animal introuvable.");
    if (!EXAM_REPORT_KINDS[input.kind]) fail("Type d'examen inconnu.");
    if (!/^\d{4}-\d{2}-\d{2}/.test(input.date)) fail("Date invalide.");
    if (!input.findings.trim() && !input.conclusion.trim() && !input.images.length) fail("Écrivez les observations, la conclusion ou ajoutez une image.");
    if (input.images.length > MAX_IMAGES) fail(`${MAX_IMAGES} images au plus par rapport.`);
    if (input.images.some((i) => !i.dataUrl.startsWith("data:image/"))) fail("Image invalide.");
    if (input.orderId && !d.prescriptions.some((r) => r.orderId === input.orderId && r.patientId === p.id)) fail("Ordonnance introuvable pour cet animal.");
    if (input.consultationId) must(d.consultations.find((c) => c.id === input.consultationId && c.patientId === p.id), "Consultation introuvable pour cet animal.");
    must(d.users.find((u) => u.id === input.vetId), "Vétérinaire responsable requis.");
    const list = (d.examReports = d.examReports ?? []);
    const clean = { ...input, title: input.title.trim() || EXAM_REPORT_KINDS[input.kind], indication: input.indication.trim(), findings: input.findings.trim(), conclusion: input.conclusion.trim(), technique: input.technique?.trim() || undefined, followUp: input.followUp && (input.followUp.text.trim() || input.followUp.date) ? { date: input.followUp.date || undefined, text: input.followUp.text.trim() } : undefined, images: input.images.map((i) => ({ ...i, caption: i.caption.trim() })) };
    if (input.id) {
      const r = must(list.find((x) => x.id === input.id), "Rapport introuvable.");
      if (r.status === "valide" && ctx.user.roleId !== "dg") fail("Rapport validé : seul le DG peut le modifier.");
      Object.assign(r, clean, { id: r.id });
      audit(d, ctx, { module: "Consultations", action: "Rapport d'examen modifié", target: `${r.code} — ${p.name}` });
      return { message: "Rapport enregistré.", data: r.id };
    }
    const id = uid("rap");
    const code = nextCode(d, "examReport", "RAP");
    list.unshift({ ...clean, id, code, clientId: p.ownerId, status: "brouillon", authorId: ctx.user.id, createdAt: ctx.now });
    audit(d, ctx, { module: "Consultations", action: "Rapport d'examen créé", target: `${code} — ${p.name}` });
    return { message: `Rapport ${code} enregistré.`, data: id };
  });

export const validateExamReport: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet"], "validation du rapport");
    const r = must((d.examReports ?? []).find((x) => x.id === id), "Rapport introuvable.");
    if (r.status === "valide") fail("Rapport déjà validé.");
    r.status = "valide";
    r.validatedAt = ctx.now;
    audit(d, ctx, { module: "Consultations", action: "Rapport d'examen validé", target: r.code });
    return { message: "Rapport validé : il peut être remis au propriétaire." };
  });

export const deleteExamReport: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet"], "rapport d'examen");
    const r = must((d.examReports ?? []).find((x) => x.id === id), "Rapport introuvable.");
    if (r.status === "valide" && ctx.user.roleId !== "dg") fail("Rapport validé : seul le DG peut le supprimer.");
    d.examReports = (d.examReports ?? []).filter((x) => x.id !== id);
    audit(d, ctx, { module: "Consultations", action: "Rapport d'examen supprimé", target: r.code });
    return { message: "Rapport supprimé." };
  });
