"use client";

import { waitNote } from "@/lib/waiting";
import ComponentCard from "@/components/common/ComponentCard";
import { TextField } from "@/components/form/Field";
import { PatientThumb } from "@/components/patients/PatientAvatar";
import { PrintFrame, PrintHeader } from "@/components/print/PrintSheet";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { userName } from "@/lib/calc";
import { fmtQty } from "@/lib/clinicUse";
import { necText } from "@/lib/condition";
import { waNumber } from "@/lib/followup";
import { formatDate } from "@/lib/format";
import { CLINICAL_VALIDATORS, roleIn } from "@/lib/permissions";
import { counterDueOf } from "@/lib/counterDue";
import { sendToCounter } from "@/lib/services/counterDueService";
import { finishGroupVisit, groupConsultations } from "@/lib/services/groupVisitService";
import { rxDrugName } from "@/lib/services/prescriptionsService";
import type { Consultation, DemoDB } from "@/lib/types";
import { useState, type ReactNode } from "react";

/** Ce qui a été fait et le prochain rappel, animal par animal. Uniquement ce que le propriétaire peut lire. */
function ownerLines(db: DemoDB, c: Consultation) {
  const p = db.patients.find((x) => x.id === c.patientId);
  const pname = (id: string) => { const x = db.products.find((y) => y.id === id); return x?.brandName ?? x?.name ?? "Produit"; };
  const book = (p?.vaccinations ?? []).filter((v) => v.consultationId === c.id);
  return {
    pet: p,
    vaccines: (c.vaccines ?? []).map((x) => ({ name: pname(x.productId), lot: book.find((v) => v.id === x.vaccinationId)?.lotRef, next: x.nextDue })),
    care: (c.administered ?? []).map((x) => ({ wait: waitNote(db, x.productId, db.patients.find((y) => y.id === c.patientId)?.species, c.date), name: pname(x.productId), qty: `${fmtQty(x.qty)} ${db.products.find((y) => y.id === x.productId)?.clinicUse?.unit ?? ""}`.trim(), next: book.find((v) => v.careId === x.id)?.nextDue })),
    rx: db.prescriptions.filter((r) => r.consultationId === c.id && r.status !== "annulee"),
  };
}

export default function GroupVisitDone({ groupId, actions }: { groupId: string; actions?: ReactNode }) {
  const { db, run, user, can } = useDemo();
  const list = groupConsultations(db, groupId);
  const [diag, setDiag] = useState<Record<string, string>>({});
  const [print, setPrint] = useState(false);
  const client = db.clients.find((c) => c.id === list[0]?.clientId);
  if (!list.length) return <ComponentCard title="Visite groupée introuvable"><Link className="text-brand-600 underline" href="/consultations">Retour aux consultations</Link></ComponentCard>;
  const vet = roleIn(user?.roleId, CLINICAL_VALIDATORS);
  const open = list.filter((c) => c.status !== "valide");
  const drafts = db.prescriptions.filter((r) => list.some((c) => c.id === r.consultationId) && ["brouillon", "a_valider"].includes(r.status));
  const orderCount = new Set(drafts.map((r) => r.orderId)).size;
  const invoiceIds = [...new Set(list.map((c) => c.invoiceId).filter(Boolean))] as string[];
  const rows = list.map((c) => ({ c, ...ownerLines(db, c) }));
  const reminders = rows.flatMap((r) => [...r.vaccines, ...r.care].filter((x) => x.next).map((x) => ({ pet: r.pet?.name ?? "", what: x.name, date: x.next! }))).sort((a, b) => a.date.localeCompare(b.date));
  const finish = (validate: boolean, orders: boolean) => { if (run(finishGroupVisit, { groupId, diagnoses: diag, validate, orders }).ok) setDiag({}); };
  const wa = client ? waNumber(client.phoneCode, client.phone) : "";
  const text = [`Bonjour ${client?.name ?? ""}, voici le résumé de la visite du ${formatDate(list[0]!.date)} :`, ...rows.map((r) => `• ${r.pet?.name} : ${[...r.vaccines.map((x) => x.name), ...r.care.map((x) => x.name + x.wait)].join(", ") || r.c.reason}`), ...(reminders.length ? ["", "Prochains rappels :", ...reminders.map((x) => `• ${formatDate(x.date)} : ${x.pet}, ${x.what}`)] : []), "", db.settings.clinicName || ""].join("\n");

  return (
    <>
      <ComponentCard title={`Visite du ${formatDate(list[0]!.date)}`} desc={`${client?.name ?? ""} · ${list.length} animal(aux) · ${userName(db, list[0]!.vetId)}`}>
        <ul className="space-y-2" data-testid="group-done">
          {rows.map(({ c, pet, vaccines, care, rx }) => (
            <li key={c.id} className="space-y-2 rounded-xl border border-gray-200 p-3 text-sm dark:border-gray-700">
              <div className="flex flex-wrap items-center gap-3">
                <PatientThumb patient={pet} size="sm" />
                <span className="min-w-40 flex-1"><strong>{pet?.name}</strong> · {c.reason}<span className="block text-theme-xs text-gray-500">{c.code} · {c.status === "valide" ? "fiche validée" : c.status === "a_valider" ? "à valider" : "brouillon"}{rx.length ? ` · ordonnance de ${rx.length} médicament(s)` : ""}{[...vaccines, ...care].some((x) => x.next) ? ` · rappel ${formatDate([...vaccines, ...care].map((x) => x.next).filter(Boolean).sort()[0]!)}` : ""}</span></span>
                <Link href={`/consultations/${c.id}`} className="font-medium text-brand-600 underline">Ouvrir la fiche</Link>
              </div>
              {c.status === "valide" ? c.diagnosis && <p className="text-gray-700 dark:text-gray-300">Diagnostic : {c.diagnosis}</p> : can("consultations", "update") && <TextField label={vet ? "Diagnostic retenu" : "Diagnostic proposé (à confirmer par le vétérinaire)"} value={diag[c.id] ?? c.diagnosis} onChange={(x) => setDiag((s) => ({ ...s, [c.id]: x }))} />}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          {open.length > 0 && vet && <Button size="sm" onClick={() => finish(true, false)}>{open.length > 1 ? "Valider les fiches qui ont un diagnostic" : "Valider la fiche"}</Button>}
          {open.length > 0 && Object.keys(diag).length > 0 && <Button size="sm" variant="outline" onClick={() => finish(false, false)}>Enregistrer les diagnostics</Button>}
          {orderCount > 0 && vet && <Button size="sm" variant="outline" onClick={() => finish(false, true)}>{orderCount > 1 ? `Valider les ${orderCount} ordonnances` : "Valider l'ordonnance"}</Button>}
          <Button size="sm" variant="outline" onClick={() => setPrint(true)}>Compte rendu pour le client</Button>
          {wa && <a href={`https://wa.me/${wa}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center rounded-lg border border-gray-300 px-4 text-sm font-medium dark:border-gray-700">Résumé par WhatsApp</a>}
          {invoiceIds.map((id) => <Link key={id} href={`/facturation/factures/${id}`} className="inline-flex min-h-10 items-center rounded-lg border border-gray-300 px-4 text-sm font-medium dark:border-gray-700">Ouvrir la facture</Link>)}
          {!invoiceIds.length && can("facturation", "create") && list.some((c) => c.acts.length) && <Link href="/facturation/regroupee" className="inline-flex min-h-10 items-center rounded-lg border border-gray-300 px-4 text-sm font-medium dark:border-gray-700">Facturation regroupée</Link>}
          {counterDueOf(db, list).total > 0 && (list.some((c) => c.counter && !c.counter.closedAt) ? <span className="self-center text-sm text-success-700 dark:text-success-300">Envoyé au comptoir</span> : <Button size="sm" variant="accent" onClick={() => run(sendToCounter, { consultationIds: list.map((c) => c.id) })}>Envoyer au comptoir</Button>)}
          {actions}
        </div>
      </ComponentCard>

      <PrintFrame open={print} onClose={() => setPrint(false)} title="Compte rendu de visite">
        <PrintHeader forClient title="Compte rendu de visite" sub={<p>Visite du {formatDate(list[0]!.date)}</p>} />
        <p className="mt-3"><strong>Client :</strong> {client?.name} · <strong>Vétérinaire :</strong> {userName(db, list[0]!.vetId)}</p>
        {rows.map(({ c, pet, vaccines, care, rx }) => (
          <section key={c.id} className="mt-3 break-inside-avoid border-t border-gray-300 pt-2">
            <h2 className="text-[13px] font-bold">{pet?.name} <span className="font-normal">· {[pet?.species, pet?.breed].filter(Boolean).join(" ")}</span></h2>
            <p>{[c.reason, c.weightKg && `${fmtQty(c.weightKg)} kg`, c.temperature && `${fmtQty(c.temperature)} °C`, c.condition && necText(c.condition, c.weightKg)].filter(Boolean).join(" · ")}</p>
            {vaccines.map((x, i) => <p key={`v${i}`}>Vaccin : <strong>{x.name}</strong>{x.lot ? ` (lot ${x.lot})` : ""}{x.next ? ` · rappel le ${formatDate(x.next)}` : ""}</p>)}
            {care.map((x, i) => <p key={`c${i}`}>Soin donné : <strong>{x.name}</strong>, {x.qty}{x.wait}{x.next ? ` · prochain le ${formatDate(x.next)}` : ""}</p>)}
            {c.status === "valide" && c.diagnosis && <p>Conclusion : {c.diagnosis}</p>}
            {rx.filter((r) => ["validee", "delivree", "partielle"].includes(r.status)).map((r) => <p key={r.id}>À donner : <strong>{rxDrugName(db, r)}</strong> · {[r.dose, r.frequency, r.duration, r.instructions].filter(Boolean).join(" · ")}{waitNote(db, r.productId, pet?.species)}</p>)}
            {rx.some((r) => ["brouillon", "a_valider"].includes(r.status)) && <p className="print:hidden">⚠ Ordonnance non validée : elle n&apos;apparaît pas sur ce document.</p>}
          </section>
        ))}
        {reminders.length > 0 && (
          <section className="mt-4 break-inside-avoid">
            <h2 className="text-[13px] font-bold">Prochains rappels</h2>
            <table className="mt-1 w-full border-collapse"><tbody>{reminders.map((x, i) => <tr key={i}><td className="border-b border-gray-200 py-1 pe-3 whitespace-nowrap">{formatDate(x.date)}</td><td className="border-b border-gray-200 py-1 pe-3"><strong>{x.pet}</strong></td><td className="border-b border-gray-200 py-1">{x.what}</td></tr>)}</tbody></table>
          </section>
        )}
        {list[0]!.carePlan && <p className="mt-3"><strong>Conseils :</strong> {list[0]!.carePlan}</p>}
        {list[0]!.followUpDate && <p className="mt-1"><strong>Contrôle prévu le</strong> {formatDate(list[0]!.followUpDate)}</p>}
      </PrintFrame>
    </>
  );
}
