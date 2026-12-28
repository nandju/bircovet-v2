/**
 * Vue d'ensemble d'un client : ce qui l'attend et ce qu'il faut lui proposer, tiré de tous les modules
 * (alimentation, vaccins, contrôles, factures, devis, tâches, suivi). Sert à la fiche client et aux relances.
 */
import { lastVaccines } from "./preventionStatus";
import { clientName, invoiceBalance, patientName } from "./calc";
import { addDays, formatDate, formatXOF } from "./format";
import { repurchaseItems } from "./repurchase";
import type { DemoDB } from "./types";

export type ActionKind = "rachat" | "vaccin" | "controle" | "impaye" | "devis" | "tache" | "suivi" | "rdv";

export interface ClientAction {
  key: string;
  kind: ActionKind;
  label: string;
  detail: string;
  date?: string;
  href?: string;
  /** Urgence : en retard, cette semaine, plus tard. */
  tone: "retard" | "bientot" | "plus_tard";
  /** Message prêt à envoyer (relation client). */
  templateId?: string;
  vars?: Record<string, string>;
}

export const ACTION_LABEL: Record<ActionKind, string> = { rachat: "Croquettes", vaccin: "Vaccin", controle: "Contrôle", impaye: "Facture", devis: "Devis", tache: "Tâche", suivi: "Suivi", rdv: "Rendez-vous" };

const tone = (date: string | undefined, today: string): ClientAction["tone"] => (!date ? "bientot" : date < today ? "retard" : date <= addDays(today, 7) ? "bientot" : "plus_tard");

export function clientNextActions(db: DemoDB, clientId: string, today: string): ClientAction[] {
  const out: ClientAction[] = [];
  const name = clientName(db, clientId);
  const pets = db.patients.filter((p) => p.ownerId === clientId && p.vitalStatus === "vivant" && !p.archived);
  for (const r of repurchaseItems(db, today).filter((x) => x.clientId === clientId && x.daysLeft <= 30)) {
    const date = addDays(r.emptyOn, -3);
    out.push({
      key: `rachat-${r.plan.id}`,
      kind: "rachat",
      label: `${r.patient.name} : ${r.foodName}`,
      detail: `sac de ${r.packKg.toLocaleString("fr-FR")} kg vide vers le ${formatDate(r.emptyOn)}${r.source === "achat" ? ` (acheté le ${formatDate(r.start)})` : " (d'après la ration)"}`,
      date,
      href: `/patients/${r.patient.id}`,
      tone: tone(date, today),
      templateId: "tpl-rachat",
      vars: { client: name, patient: r.patient.name, aliment: r.foodName, date: formatDate(r.emptyOn) },
    });
  }
  for (const p of pets)
    for (const v of lastVaccines(p).filter((x) => x.nextDue && x.nextDue <= addDays(today, 45)))
      out.push({ key: `vac-${v.id}`, kind: "vaccin", label: `${p.name} : ${v.name}`, detail: `rappel le ${formatDate(v.nextDue)}`, date: v.nextDue, href: `/patients/${p.id}`, tone: tone(v.nextDue, today), templateId: "tpl-2", vars: { client: name, patient: p.name, date: formatDate(v.nextDue) } });
  for (const c of db.consultations.filter((x) => x.clientId === clientId && x.followUpDate && x.followUpDate >= addDays(today, -14) && x.followUpDate <= addDays(today, 30)))
    out.push({ key: `ctl-${c.id}`, kind: "controle", label: `${patientName(db, c.patientId)} : contrôle`, detail: `après ${c.code}, prévu le ${formatDate(c.followUpDate)}`, date: c.followUpDate, href: `/consultations/${c.id}`, tone: tone(c.followUpDate, today), templateId: "tpl-4", vars: { client: name, patient: patientName(db, c.patientId) } });
  for (const i of db.invoices.filter((x) => x.clientId === clientId && x.kind === "facture" && ["validee", "partiellement_payee", "en_retard"].includes(x.status))) {
    const bal = invoiceBalance(db, i);
    if (bal > 0) out.push({ key: `inv-${i.id}`, kind: "impaye", label: `${i.code} : ${formatXOF(bal)} à régler`, detail: `échéance ${formatDate(i.dueDate)}`, date: i.dueDate, href: `/facturation/factures/${i.id}`, tone: tone(i.dueDate, today), templateId: "tpl-3", vars: { client: name, facture: i.code, montant: formatXOF(bal) } });
  }
  for (const q of db.quotes.filter((x) => x.clientId === clientId && (x.status === "envoye" || x.status === "brouillon")))
    out.push({ key: `dev-${q.id}`, kind: "devis", label: `Devis ${q.code} en attente`, detail: q.status === "brouillon" ? "à envoyer" : `valable jusqu'au ${formatDate(q.validUntil)}`, date: q.validUntil, href: "/facturation/devis", tone: q.validUntil < today ? "retard" : tone(q.validUntil, today) });
  for (const t of db.tasks.filter((x) => x.clientId === clientId && x.status !== "termine"))
    out.push({ key: `tsk-${t.id}`, kind: "tache", label: t.title, detail: `échéance ${formatDate(t.dueDate)}`, date: t.dueDate, href: "/relation-client", tone: tone(t.dueDate, today) });
  for (const p of (db.followUps ?? []).filter((x) => x.clientId === clientId && x.status === "actif")) {
    const next = p.touches.filter((t) => t.status === "a_faire").sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
    if (next && next.dueDate <= addDays(today, 14)) out.push({ key: `fu-${p.id}`, kind: "suivi", label: `Prise de nouvelles (${next.stage})`, detail: `prévue le ${formatDate(next.dueDate)}`, date: next.dueDate, href: "/relation-client/suivi", tone: tone(next.dueDate, today) });
  }
  for (const a of db.appointments.filter((x) => x.clientId === clientId && x.status !== "annule" && x.start.slice(0, 10) >= today && x.start.slice(0, 10) <= addDays(today, 30)))
    out.push({ key: `rdv-${a.id}`, kind: "rdv", label: `${patientName(db, a.patientId)} : ${a.reason}`, detail: `le ${formatDate(a.start.slice(0, 10))}`, date: a.start.slice(0, 10), href: "/agenda", tone: "plus_tard" });
  const rank = { retard: 0, bientot: 1, plus_tard: 2 };
  return out.sort((a, b) => rank[a.tone] - rank[b.tone] || (a.date ?? "").localeCompare(b.date ?? ""));
}
