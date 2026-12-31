"use client";

import WaitBlock from "@/components/common/WaitBlock";
import { waitRows } from "@/lib/waiting";
import { rxDrugName } from "@/lib/services/prescriptionsService";
import AdviceBlocks from "@/components/advice/AdviceBlocks";
import { PrintHeader } from "@/components/print/PrintSheet";
import { useDemo } from "@/context/DemoStoreContext";
import { userName } from "@/lib/calc";
import { examModule, moduleText } from "@/lib/consultationExam";
import { systemExamSummary } from "@/lib/systemExam";
import { ageFrom, formatDate, formatDateTime, formatXOF } from "@/lib/format";
import type { Consultation } from "@/lib/types";
import { vitalsText } from "@/lib/vitals";
import { labelOf } from "@/lib/labels";

const Row = ({ label, children }: { label: string; children: React.ReactNode }) =>
  children ? (
    <div className="grid grid-cols-[34mm_1fr] gap-2 border-b border-gray-200 py-[1.2mm] break-inside-avoid">
      <span className="font-semibold">{label}</span>
      <span className="whitespace-pre-line">{children}</span>
    </div>
  ) : null;

/**
 * Fiche de consultation sur une page, numérotée, pour le dossier papier du client et du patient :
 * constantes, examen, hypothèses, examens, diagnostic, ordonnance remise, soins faits sur place, consignes.
 */
export default function ConsultationSheet({ c }: { c: Consultation }) {
  const { db } = useDemo();
  const pat = db.patients.find((p) => p.id === c.patientId);
  const client = db.clients.find((x) => x.id === c.clientId);
  const rx = db.prescriptions.filter((p) => p.consultationId === c.id && p.status !== "annulee");
  const prod = (id: string) => db.products.find((p) => p.id === id);
  const care = c.administered ?? [];
  const total = c.acts.reduce((s, a) => s + a.qty * a.unitPrice, 0);
  const exams = (c.examRequests ?? []).map((r) => `${r.label}${r.result ? ` : ${r.result}` : " (résultat attendu)"}`).join("\n") || c.complementaryExams;
  return (
    <article className="mx-auto w-[190mm] bg-white p-[8mm] text-[10.5px] leading-snug text-gray-900">
      <PrintHeader title={`Consultation n° ${c.code}`} sub={<>{formatDateTime(c.date)}</>} />
      <div className="mt-2 grid grid-cols-2 gap-3 rounded border border-gray-300 p-2">
        <p><strong>Patient :</strong> {pat?.name} · {pat?.species}{pat?.breed ? `, ${pat.breed}` : ""}{pat?.sex && pat.sex !== "inconnu" ? `, ${labelOf("sex", pat.sex).toLowerCase()}` : ""} · {pat ? ageFrom(pat.birthDate) : ""} · dossier {pat?.code}</p>
        <p><strong>Propriétaire :</strong> {client?.name} · {client?.phoneCode} {client?.phone} · {client?.code}</p>
        <p><strong>Motif :</strong> {c.reason}</p>
        <p><strong>Vétérinaire responsable :</strong> {userName(db, c.vetId)}{c.status === "valide" ? "" : " (non validée)"}</p>
      </div>
      <div className="mt-2">
        <Row label="Constantes">{vitalsText(c)}</Row>
        <Row label="Anamnèse">{c.anamnesis}</Row>
        <Row label="Examen clinique">{[systemExamSummary(c.systemExam, pat?.species), c.exam, ...(c.examModules ?? []).map((m) => `${examModule(m.key)?.label ?? m.key} : ${moduleText(m).replace(/^[^—]+— /, "")}`)].filter(Boolean).join("\n")}</Row>
        <Row label="Hypothèses">{c.hypotheses}</Row>
        <Row label="Examens complémentaires">{exams}</Row>
        <Row label="Diagnostic">{c.diagnosis}</Row>
      </div>
      {(c.photos ?? []).length > 0 && (
        <section className="mt-2 break-inside-avoid">
          <h2 className="text-[11.5px] font-bold">Photos{(c.photos ?? []).length > 4 ? ` (4 sur ${(c.photos ?? []).length}, les autres dans le dossier)` : ""}</h2>
          <div className="mt-1 flex gap-2">
            {(c.photos ?? []).slice(0, 4).map((ph) => (
              <figure key={ph.id} className="w-[40mm]">
                {/* eslint-disable-next-line @next/next/no-img-element -- photo locale */}
                <img src={ph.dataUrl} alt={ph.caption || "Photo"} className="h-[30mm] w-[40mm] rounded object-cover" />
                {ph.caption && <figcaption className="text-[9px] leading-tight">{ph.caption}</figcaption>}
              </figure>
            ))}
          </div>
        </section>
      )}
      {care.length > 0 && (
        <section className="mt-2 break-inside-avoid">
          <h2 className="text-[11.5px] font-bold">Soins faits sur place</h2>
          <table className="mt-1 w-full border-collapse">
            <thead><tr className="border-b border-gray-400 text-start">{["Produit", "Quantité", "Voie", "Lot"].map((h) => <th key={h} className="py-0.5 text-start">{h}</th>)}</tr></thead>
            <tbody>
              {care.map((a) => (
                <tr key={a.id} className="border-b border-gray-200">
                  <td className="py-0.5">{prod(a.productId)?.name ?? "—"}</td>
                  <td>{a.qty.toLocaleString("fr-FR")} {prod(a.productId)?.clinicUse?.unit ?? ""}</td>
                  <td>{a.route}</td>
                  <td>{(a.draws ?? []).map((d) => d.lotRef).join(", ") || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {(c.vaccines ?? []).length > 0 && (
        <section className="mt-2 break-inside-avoid">
          <h2 className="text-[11.5px] font-bold">Vaccins faits</h2>
          <table className="mt-1 w-full border-collapse">
            <thead><tr className="border-b border-gray-400 text-start">{["Vaccin", "Lot", "Prochain rappel"].map((h) => <th key={h} className="py-0.5 text-start">{h}</th>)}</tr></thead>
            <tbody>
              {c.vaccines!.map((a) => (
                <tr key={a.id} className="border-b border-gray-200">
                  <td className="py-0.5">{prod(a.productId)?.brandName ?? prod(a.productId)?.name ?? "—"}</td>
                  <td>{(a.draws ?? []).map((d) => d.lotRef).join(", ") || "—"}</td>
                  <td>{a.nextDue ? formatDate(a.nextDue) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {rx.length > 0 && (
        <section className="mt-2 break-inside-avoid">
          <h2 className="text-[11.5px] font-bold">Ordonnance remise au client</h2>
          <table className="mt-1 w-full border-collapse">
            <thead><tr className="border-b border-gray-400">{["Médicament", "Dose", "Voie", "Fréquence", "Durée", "Qté"].map((h) => <th key={h} className="py-0.5 text-start">{h}</th>)}</tr></thead>
            <tbody>
              {rx.map((r) => (
                <tr key={r.id} className="border-b border-gray-200">
                  <td className="py-0.5">{rxDrugName(db, r)}{r.external ? " (pharmacie)" : ""}</td>
                  <td>{r.dose}</td>
                  <td>{r.route}</td>
                  <td>{r.frequency}</td>
                  <td>{r.duration}</td>
                  <td>{r.quantity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      <WaitBlock className="mt-2" species={pat?.species} rows={waitRows(db, [...care.map((a) => ({ productId: a.productId, givenOn: c.date })), ...rx.map((r) => ({ productId: r.productId }))], pat?.species)} />
      {(c.carePlan || c.followUpDate || (c.advice ?? []).length > 0) && (
        <section className="mt-2 break-inside-avoid">
          <h2 className="text-[11.5px] font-bold">Consignes et suivi</h2>
          {c.carePlan && <p className="whitespace-pre-line">{c.carePlan}</p>}
          {(c.advice ?? []).length > 0 && <AdviceBlocks list={c.advice!} print className="mt-1" />}
          {c.followUpDate && <p className="mt-1"><strong>Contrôle :</strong> le {formatDate(c.followUpDate)}</p>}
        </section>
      )}
      <div className="mt-2 flex justify-between border-t border-gray-400 pt-1">
        <span>Actes : {c.acts.map((a) => a.label).join(", ")}</span>
        <strong>{formatXOF(total)}</strong>
      </div>
      <p className="mt-3 text-end text-[10px]">Signature et cachet</p>
    </article>
  );
}
