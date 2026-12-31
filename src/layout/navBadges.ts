import { counterQueue } from "@/lib/counterDue";
import { farmVisitsTodo } from "@/lib/farmExpress";
import { expressTodo } from "@/lib/express";
import { can } from "@/lib/permissions";
import { casesDue } from "@/lib/care";
import { proofCount } from "@/lib/projects";
import { dueActions } from "@/lib/prophylaxis";
import type { DemoDB, User } from "@/lib/types";
import { baseRole } from "@/lib/permissions";

/** Pastilles du menu : ce qui attend une action de l'utilisateur connecté. */
export function navBadges(db: DemoDB, user: User | null | undefined): Record<string, number> {
  if (!user) return {};
  const isDG = user.roleId === "dg";
  const out: Record<string, number> = {};
  const req = db.appointments.filter((a) => a.status === "demande" && (isDG || a.practitionerId === user.id)).length;
  if (req) out.agendaRequests = req;
  const care = ["dg", "vet", "assistant", "accueil"].includes(baseRole(user.roleId)) ? casesDue(db, new Date().toLocaleDateString("sv-SE")).length : 0;
  if (care) out.careFollowUp = care;
  const prophy = ["dg", "vet", "assistant"].includes(baseRole(user.roleId)) ? dueActions(db, new Date().toLocaleDateString("sv-SE"), 0).length : 0;
  if (prophy) out.prophylaxis = prophy;
  const myTasks = db.tasks.filter((t) => (t.category === "equipe" || t.category === "document" || t.assignedById) && ((t.assigneeId === user.id && t.status !== "termine") || (t.review?.status === "a_verifier" && (t.assignedById === user.id || isDG)))).length;
  if (myTasks) out.teamTasks = myTasks;
  const reqs = (db.clientRequests ?? []).filter((r) => r.status !== "traitee" && (r.toUserIds.includes(user.id) || r.takenById === user.id) && !(r.seenBy ?? []).includes(user.id)).length;
  if (reqs) out.clientRequests = reqs;
  const appr = (db.approvals ?? []).filter((a) => a.status === "en_attente").length;
  if (isDG && appr) out.approvals = appr;
  const noProof = db.expenses.filter((e) => e.status !== "rejetee" && proofCount(e) === 0 && (isDG || !e.confidential)).length;
  if ((isDG || baseRole(user.roleId) === "accueil" || baseRole(user.roleId) === "comptable") && noProof) out.expenses = noProof;
  const due = can(user.roleId, "encaissement", "create") ? counterQueue(db).length : 0;
  if (due) out.stockSale = due;
  const express = can(user.roleId, "facturation", "create") ? expressTodo(db).length + (can(user.roleId, "exploitations", "update") ? farmVisitsTodo(db).length : 0) : 0;
  if (express) out.stockExpress = express;
  return out;
}
