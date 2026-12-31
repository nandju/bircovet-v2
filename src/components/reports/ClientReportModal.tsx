"use client";
import { waitNote } from "@/lib/waiting";
import {necText} from "@/lib/condition";

import AdviceEditor from "@/components/advice/AdviceEditor";
import AppModal from "@/components/common/AppModal";
import { TextAreaField } from "@/components/form/Field";
import { PrintFrame, PrintHeader } from "@/components/print/PrintSheet";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { userName } from "@/lib/calc";
import { waNumber } from "@/lib/followup";
import { ageFrom, formatDate } from "@/lib/format";
import { healthBook } from "@/lib/healthBook";
import { greetName, waText } from "@/lib/humanText";
import { litterAlerts, littersOf, puppiesOf, weighings } from "@/lib/litter";
import { clinicSignature } from "@/lib/messageSignature";
import { EXAM_REPORT_KINDS } from "@/lib/services/examReportService";
import { rxDrugName } from "@/lib/services/prescriptionsService";
import type { AdviceNote, Patient } from "@/lib/types";
import { broodAlive, profileOf, youngNameOf } from "@/lib/young";
import { cn } from "@/utils";
import { useEffect, useMemo, useState } from "react";

const SEX: Record<string, string> = { male: "mâle", femelle: "femelle", male_castre: "mâle castré", femelle_sterilisee: "femelle stérilisée", inconnu: "sexe non précisé" };
const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="mt-4 break-inside-avoid-page">
    <h2 className="mb-1.5 border-b border-gray-300 pb-0.5 text-[13px] font-bold uppercase tracking-wide">{title}</h2>
    {children}
  </section>
);

/**
 * Rapport remis au propriétaire : le vétérinaire choisit ce qu'il y met (fiche médicale, carnet, rapports d'examen
 * avec leurs images, ordonnances, suivi de portée, conseils, mot du vétérinaire), puis l'imprime ou l'enregistre en PDF.
 */
export default function ClientReportModal({ patient, open, onClose, examReportId, litterId }: { patient: Patient; open: boolean; onClose: () => void; examReportId?: string; litterId?: string }) {
  const { db, user } = useDemo();
  const owner = db.clients.find((c) => c.id === patient.ownerId);
  const book = useMemo(() => healthBook(db, patient.id), [db, patient.id]);
  const reports = (db.examReports ?? []).filter((r) => r.patientId === patient.id).sort((a, b) => b.date.localeCompare(a.date));
  const orders = useMemo(() => {
    const m = new Map<string, typeof db.prescriptions>();
    for (const r of db.prescriptions.filter((x) => x.patientId === patient.id && x.status !== "annulee").sort((a, b) => b.date.localeCompare(a.date))) {
      const k = r.orderId ?? r.id;
      m.set(k, [...(m.get(k) ?? []), r]);
    }
    return [...m.entries()].slice(0, 12).map(([k, lines]) => ({ id: k, lines: lines.sort((a, b) => (a.lineNo ?? 0) - (b.lineNo ?? 0)) }));
  }, [db.prescriptions, patient.id]);
  const litters = [...littersOf(db, patient.id), ...(patient.litterId ? (db.litters ?? []).filter((l) => l.id === patient.litterId) : [])];
  const [sel, setSel] = useState({ fiche: true, carnet: false, reports: new Set<string>(), orders: new Set<string>(), litters: new Set<string>() });
  const [advice, setAdvice] = useState<AdviceNote[]>([]);
  const [word, setWord] = useState("");
  const [print, setPrint] = useState(false);
  useEffect(() => {
    if (!open) return;
    const r = reports.find((x) => x.id === examReportId);
    setSel({ fiche: true, carnet: false, reports: new Set(r ? [r.id] : []), orders: new Set(r?.orderId ? [r.orderId] : []), litters: new Set(litterId ? [litterId] : []) });
    setAdvice(r?.advice ?? []);
    setWord("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, examReportId, litterId]);
  const toggle = (k: "reports" | "orders" | "litters", id: string) => setSel((s) => { const n = new Set(s[k]); if (n.has(id)) n.delete(id); else n.add(id); return { ...s, [k]: n }; });
  const lastVital = [...patient.vitals].sort((a, b) => b.date.localeCompare(a.date))[0];
  const chosenReports = reports.filter((r) => sel.reports.has(r.id));
  const chosenOrders = orders.filter((o) => sel.orders.has(o.id));
  const chosenLitters = litters.filter((l) => sel.litters.has(l.id));
  const vet = chosenReports[0]?.vetId ?? user?.id;
  const phone = owner ? waNumber(owner.phoneCode, owner.phone) : "";
  const summary = [
    `Bonjour ${greetName(owner)}, voici le compte rendu de ${patient.name} :`,
    ...chosenReports.map((r) => `${EXAM_REPORT_KINDS[r.kind]} du ${formatDate(r.date.slice(0, 10))} : ${r.conclusion || r.findings}`.slice(0, 400)),
    ...chosenLitters.map((l) => { const pups = puppiesOf(db, l.id).filter((p) => p.vitalStatus === "vivant"); const al = litterAlerts(pups); return `Portée ${l.code} : ${l.mode === "lot" ? broodAlive(l.hatched ?? 0, l.records).alive : pups.length} petits${al.length ? `, à surveiller : ${al.map((a) => a.text).join(" ")}` : ", tous suivent bien"}.`; }),
    word.trim(),
    advice.length ? `Nos conseils :\n${advice.map((a) => `${a.title} : ${a.body}`).join("\n\n")}` : "",
    "Le rapport complet imprimé vous est remis au cabinet.",
    clinicSignature(db, userName(db, vet ?? "")),
  ].filter(Boolean).join("\n\n");
  const Opt = ({ on, onChange, children }: { on: boolean; onChange: () => void; children: React.ReactNode }) => (
    <label className={cn("flex cursor-pointer items-start gap-2 rounded-xl border px-3 py-2 text-theme-sm", on ? "border-brand-500 bg-brand-50 dark:bg-brand-500/10" : "border-gray-200 dark:border-gray-700")}>
      <input type="checkbox" className="mt-0.5" checked={on} onChange={onChange} />
      <span>{children}</span>
    </label>
  );
  return (
    <>
      <AppModal isOpen={open} onClose={onClose} size="xl" title={`Rapport pour le propriétaire : ${patient.name}`} description="Cochez ce que vous voulez remettre : fiche médicale, rapports d'examen, ordonnances, portée, conseils"
        footer={<><Button size="sm" variant="outline" onClick={onClose}>Fermer</Button>{phone && <a href={`https://wa.me/${phone}?text=${waText(summary)}`} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-xl border border-gray-300 px-3 text-sm font-medium hover:bg-gray-50 dark:border-gray-700">Résumé sur WhatsApp</a>}<Button size="sm" variant="accent" onClick={() => setPrint(true)}>Aperçu et impression (PDF)</Button></>}>
        <div className="space-y-4" data-testid="client-report">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Opt on={sel.fiche} onChange={() => setSel({ ...sel, fiche: !sel.fiche })}>Fiche médicale (identité, dernières constantes, affections connues)</Opt>
            <Opt on={sel.carnet} onChange={() => setSel({ ...sel, carnet: !sel.carnet })}>Carnet de santé (vaccins, déparasitages)</Opt>
          </div>
          {reports.length > 0 && <div><p className="mb-1 text-theme-xs font-medium text-gray-600">Rapports d&apos;examen</p><div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{reports.map((r) => <Opt key={r.id} on={sel.reports.has(r.id)} onChange={() => toggle("reports", r.id)}>{r.code} · {EXAM_REPORT_KINDS[r.kind]} du {formatDate(r.date.slice(0, 10))}{r.images.length ? ` · ${r.images.length} image(s)` : ""}</Opt>)}</div></div>}
          {orders.length > 0 && <div><p className="mb-1 text-theme-xs font-medium text-gray-600">Ordonnances</p><div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{orders.map((o) => <Opt key={o.id} on={sel.orders.has(o.id)} onChange={() => toggle("orders", o.id)}>{o.lines[0]!.orderCode ?? o.lines[0]!.code} du {formatDate(o.lines[0]!.date.slice(0, 10))} · {o.lines.map((l) => rxDrugName(db, l)).join(", ").slice(0, 80)}</Opt>)}</div></div>}
          {litters.length > 0 && <div><p className="mb-1 text-theme-xs font-medium text-gray-600">Portées et couvées</p><div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{litters.map((l) => <Opt key={l.id} on={sel.litters.has(l.id)} onChange={() => toggle("litters", l.id)}>{l.code} du {formatDate(l.birthDate)} (courbes, alertes, soins)</Opt>)}</div></div>}
          <TextAreaField label="Mot du vétérinaire" value={word} onChange={setWord} rows={3} placeholder="Ex. Votre animal va mieux : maintenez la même alimentation, pesez les chiots tous les deux jours…" />
          <div>
            <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">Conseils</p>
            <AdviceEditor value={advice} onChange={setAdvice} species={patient.species} patientId={patient.id} />
          </div>
        </div>
      </AppModal>
      <PrintFrame open={print} onClose={() => setPrint(false)} title={`Rapport ${patient.name}`}>
        <PrintHeader title="Compte rendu vétérinaire" sub={<p>{patient.name} · {owner?.name}</p>} forClient />
        {sel.fiche && (
          <Section title="Fiche médicale">
            <p><strong>{patient.name}</strong> · {patient.species}{patient.breed ? `, ${patient.breed}` : ""} · {SEX[patient.sex] ?? ""} · né(e) le {formatDate(patient.birthDate)} ({ageFrom(patient.birthDate)}){patient.chip ? ` · puce ${patient.chip}` : ""}</p>
            <p>Propriétaire : {owner?.name ?? "—"}{owner?.phone ? ` · ${owner.phone}` : ""}</p>
            {lastVital && <p>Dernière pesée le {formatDate(lastVital.date.slice(0, 10))} : {lastVital.weightKg} kg{lastVital.temperature ? ` · ${lastVital.temperature} °C` : ""}{lastVital.condition?" · "+necText(lastVital.condition,lastVital.weightKg):lastVital.bcs ? ` · état corporel ${lastVital.bcs}/9` : ""}</p>}
            {patient.allergies.length > 0 && <p>Allergies : {patient.allergies.join(", ")}</p>}
            {book.conditions.length > 0 && <p>Affections notées : {book.conditions.slice(0, 8).map((c) => `${c.label}${c.status === "suspectee" ? " (suspectée)" : c.status === "a_confirmer" ? " (à confirmer)" : ""}`).join(" · ")}</p>}
          </Section>
        )}
        {sel.carnet && (
          <Section title="Carnet de santé">
            <p><strong>Vaccins :</strong> {book.vaccines.slice(0, 8).map((v) => `${v.label} (${formatDate(v.date)}${v.nextDue ? `, rappel le ${formatDate(v.nextDue)}` : ""})`).join(" · ") || "aucun noté"}</p>
            <p><strong>Déparasitages :</strong> {book.antiparasitic.slice(0, 6).map((v) => `${v.label} (${formatDate(v.date)})`).join(" · ") || "aucun noté"}</p>
          </Section>
        )}
        {chosenReports.map((r) => (
          <Section key={r.id} title={`${r.title || EXAM_REPORT_KINDS[r.kind]} · ${formatDate(r.date.slice(0, 10))}`}>
            {r.indication && <p><strong>Motif :</strong> {r.indication}</p>}
            {r.technique && <p><strong>Technique :</strong> {r.technique}</p>}
            {r.findings && <p className="whitespace-pre-line"><strong>Observations :</strong> {r.findings}</p>}
            {r.images.length > 0 && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                {r.images.map((im, i) => (
                  <figure key={im.id} className="break-inside-avoid">
                    {/* eslint-disable-next-line @next/next/no-img-element -- image du rapport */}
                    <img src={im.dataUrl} alt={im.caption || `Image ${i + 1}`} className="aspect-[4/3] w-full rounded border border-gray-300 object-cover" />
                    <figcaption className="mt-0.5 text-[11px]">{i + 1}. {im.caption}</figcaption>
                  </figure>
                ))}
              </div>
            )}
            {r.conclusion && <p className="mt-2 whitespace-pre-line rounded border border-gray-400 p-2"><strong>Conclusion :</strong> {r.conclusion}</p>}
            {r.followUp && <p className="mt-1"><strong>Suivi :</strong> {r.followUp.text}{r.followUp.date ? ` (le ${formatDate(r.followUp.date)})` : ""}</p>}
            <p className="mt-1 text-[11px] text-gray-600">Responsable : {userName(db, r.vetId)}{r.status === "brouillon" ? " · rapport non validé" : ""}</p>
          </Section>
        ))}
        {chosenOrders.map((o) => (
          <Section key={o.id} title={`Ordonnance ${o.lines[0]!.orderCode ?? o.lines[0]!.code} du ${formatDate(o.lines[0]!.date.slice(0, 10))}`}>
            <ol className="list-decimal ps-5">
              {o.lines.map((l) => <li key={l.id}><strong>{rxDrugName(db, l)}</strong> : {[l.dose, l.frequency, l.duration && `pendant ${l.duration}`].filter(Boolean).join(", ")}{l.instructions ? `. ${l.instructions}` : ""}{waitNote(db, l.productId, patient.species)}</li>)}
            </ol>
            {o.lines[0]!.orderNote && <p className="mt-1">Consignes : {o.lines[0]!.orderNote}</p>}
          </Section>
        ))}
        {chosenLitters.map((l) => {
          const pups = puppiesOf(db, l.id).filter((p) => p.vitalStatus === "vivant");
          const prof = profileOf(db.patients.find((p) => p.id === l.motherId));
          const names = youngNameOf(db.patients.find((p) => p.id === l.motherId) ?? patient);
          const w = weighings(pups);
          const al = litterAlerts(pups, prof.weightUnit);
          const fmt = (kg?: number) => (kg == null ? "—" : prof.weightUnit === "kg" ? `${kg.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} kg` : `${Math.round(kg * 1000)} g`);
          return (
            <Section key={l.id} title={`${l.mode === "lot" ? "Couvée" : "Portée"} ${l.code} · nés le ${formatDate(l.birthDate)}`}>
              {l.mode === "lot" ? (() => { const b = broodAlive(l.hatched ?? 0, l.records); return <p>{b.alive} {names.many} vivants sur {l.hatched} éclos (mortalité {String(b.mortalityPct).replace(".", ",")} %).</p>; })() : (
                <table className="w-full border-collapse text-[11px]">
                  <thead><tr><th className="border-b border-gray-400 text-start">{names.one}</th>{w.slice(-4).map((x) => <th key={x.date} className="border-b border-gray-400 text-end">{formatDate(x.date)}</th>)}</tr></thead>
                  <tbody>{pups.map((p) => <tr key={p.id}><td className="border-b border-gray-200">{p.name}</td>{w.slice(-4).map((x) => <td key={x.date} className="border-b border-gray-200 text-end">{fmt(x.weights[p.id])}</td>)}</tr>)}</tbody>
                </table>
              )}
              {al.length > 0 ? <p className="mt-1"><strong>À surveiller :</strong> {al.map((a) => a.text).join(" ")}</p> : l.mode !== "lot" && <p className="mt-1">Tous les petits prennent du poids régulièrement.</p>}
              <p className="mt-1 text-[11px]">Continuez à peser les petits régulièrement, aux mêmes heures, et notez leurs poids.</p>
            </Section>
          );
        })}
        {word.trim() && <Section title="Le mot du vétérinaire"><p className="whitespace-pre-line">{word}</p></Section>}
        {advice.length > 0 && (
          <Section title="Nos conseils">
            {advice.map((a) => <div key={a.id} className="mb-2 break-inside-avoid"><p className="font-semibold">{a.title}</p><p className="whitespace-pre-line">{a.body}</p></div>)}
          </Section>
        )}
        <p className="mt-8 text-end">{userName(db, vet ?? "")}</p>
      </PrintFrame>
    </>
  );
}
