import { hasDuty } from "../permissions";
import { isHttpUrl } from "../protocols";
import { uid } from "../format";
import type { Task } from "../types";
import { audit, fail, must, notify, produce, type Service } from "./core";

export interface TeamTaskInput {
  spotlight?:boolean;
  recordKey?:string;
  title: string;
  description: string;
  assigneeId: string;
  priority: Task["priority"];
  dueDate: string;
  category: "equipe" | "document";
}

/** Confier une tâche (ou un document à produire) à un membre de l'équipe. */
export const assignTeamTask: Service<TeamTaskInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    if(input.spotlight&&ctx.user.roleId!=="dg"&&!hasDuty(d,ctx.user,"tasks"))fail("Délégation de gestion des tâches requise.");
    if (!input.title.trim()) fail("Titre requis.");
    if (!input.assigneeId) fail("Choisissez la personne.");
    if(!d.users.some(u=>u.active&&u.id===input.assigneeId&&!["confrere","editeur"].includes(u.roleId)))fail("Responsable indisponible.");
    if(input.recordKey){
      const valid=d.clients.some(c=>"client:"+c.id===input.recordKey)||d.patients.some(p=>"patient:"+p.id===input.recordKey)||d.farms.some(f=>"farm:"+f.id===input.recordKey);
      if(!valid)fail("Dossier introuvable.");
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dueDate)||!Number.isFinite(Date.parse(input.dueDate))||new Date(input.dueDate).toISOString().slice(0,10)!==input.dueDate) fail("Échéance valide requise.");
    const lines=input.recordKey?input.title.split(/\r?\n/).map(s=>s.trim()).filter(Boolean):[input.title.trim()];
    if(lines.length>100)fail("Limitez la saisie à 100 actions.");
    let first="";
    for(const title of lines){
    const id = uid("tsk");
    first ||= id;
    d.tasks.unshift({ ...input, title, id, status: "a_faire", result: "", assignedById: ctx.user.id, history: [{ date: ctx.now, userId: ctx.user.id, action: "Tâche confiée" }] });
    if (input.assigneeId !== ctx.user.id) notify(d, ctx, { title: input.category === "document" ? "Document à produire" : "Nouvelle tâche", body: `${ctx.user.name} vous confie : ${title} (pour le ${input.dueDate.split("-").reverse().join("/")}).`, level: "info", link: "/equipe/taches?tache="+encodeURIComponent(id), toUserIds: [input.assigneeId], push: true });
    }
    return { message: lines.length+" action(s) confiée(s).", data:first };
  });

/** La personne déclare la tâche faite ; un document doit être accompagné de son lien Drive. */
export const completeTeamTask: Service<{ id: string; note: string; driveUrl?: string }> = (db, ctx, { id, note, driveUrl }) =>
  produce(db, (d) => {
    const t = must(d.tasks.find((x) => x.id === id), "Tâche introuvable.");
    if(t.status==="termine")fail("Cette tâche est déjà terminée.");
    if (t.assigneeId !== ctx.user.id && (ctx.user.roleId !== "dg"||!!t.assignedById)) fail("Seule la personne chargée de la tâche (ou le DG) peut la déclarer faite.");
    if (t.category === "document" && !driveUrl?.trim()) fail("Collez le lien Drive du document.");
    if (driveUrl?.trim() && !isHttpUrl(driveUrl)) fail("Lien invalide : collez le lien de partage complet (https://drive.google.com/…).");
    t.status = "termine";
    t.result = note.trim() || "Fait";
    t.driveUrl = driveUrl?.trim() || t.driveUrl;
    const needsReview = !!t.assignedById && t.assignedById !== ctx.user.id;
    t.review = needsReview ? { status: "a_verifier" } : { status: "valide", byId: ctx.user.id, at: ctx.now };
    t.history.push({ date: ctx.now, userId: ctx.user.id, action: "Déclarée faite", note: [note.trim(), driveUrl?.trim()].filter(Boolean).join(" · ") || undefined });
    if (needsReview) notify(d, ctx, { title: "Tâche faite, à vérifier", body: `${ctx.user.name} a terminé : ${t.title}${t.driveUrl ? " (document joint)" : ""}.`, level: "info", link: "/equipe/taches?tache="+encodeURIComponent(t.id), toUserIds: [t.assignedById!], push:true });
    return { message: needsReview ? "Merci ! La tâche part en vérification." : "Tâche terminée." };
  });

/** Contrôle : valider ou faire reprendre. */
export const reviewTeamTask: Service<{ id: string; ok: boolean; note?: string }> = (db, ctx, { id, ok, note }) =>
  produce(db, (d) => {
    const t = must(d.tasks.find((x) => x.id === id), "Tâche introuvable.");
    if(t.assigneeId===ctx.user.id&&t.assignedById!==ctx.user.id)fail("Vous ne pouvez pas valider votre propre travail.");
    if (t.assignedById !== ctx.user.id && ctx.user.roleId !== "dg" && !(t.assigneeId!==ctx.user.id&&hasDuty(d,ctx.user,"tasks"))) fail("Vérification non autorisée.");
    if (t.review?.status !== "a_verifier") fail("Cette tâche n'attend pas de vérification.");
    if (!ok && !note?.trim()) fail("Expliquez ce qu'il faut reprendre.");
    t.review = { status: ok ? "valide" : "a_reprendre", byId: ctx.user.id, at: ctx.now, note: note?.trim() || undefined };
    if (!ok) t.status = "en_cours";
    t.history.push({ date: ctx.now, userId: ctx.user.id, action: ok ? "Validée" : "À reprendre", note: note?.trim() || undefined });
    notify(d, ctx, { title: ok ? "Tâche validée" : "Tâche à reprendre", body: `${t.title}${note?.trim() ? ` — ${note.trim()}` : ""}`, level: ok ? "succes" : "alerte", link: "/equipe/taches?tache="+encodeURIComponent(t.id), toUserIds: [t.assigneeId], push: true });
    audit(d, ctx, { module: "Équipe", action: ok ? "Tâche validée" : "Tâche à reprendre", target: t.title });
    return { message: ok ? "Tâche validée." : "Renvoyée pour reprise." };
  });
