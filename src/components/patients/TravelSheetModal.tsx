"use client";

import AppModal from "@/components/common/AppModal";
import { CheckField, FormGrid, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import { PrintFrame, PrintHeader } from "@/components/print/PrintSheet";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { userName } from "@/lib/calc";
import { ageFrom, formatDate } from "@/lib/format";
import { healthBook } from "@/lib/healthBook";
import type { Patient } from "@/lib/types";
import { useMemo, useState } from "react";

const SEX: Record<string, string> = { male: "mâle", femelle: "femelle", male_castre: "mâle castré", femelle_sterilisee: "femelle stérilisée", inconnu: "sexe non précisé" };

/**
 * Fiche de voyage remise au propriétaire : on coche ce qui doit y figurer (identification, vaccins, déparasitage,
 * examens de laboratoire, avis du vétérinaire). Le certificat de bonne santé suppose un examen : la fiche le rappelle
 * tant qu'aucune consultation récente n'est choisie.
 */
export default function TravelSheetModal({ patient, open, onClose }: { patient: Patient; open: boolean; onClose: () => void }) {
  const { db, today, user } = useDemo();
  const owner = db.clients.find((c) => c.id === patient.ownerId);
  const book = useMemo(() => healthBook(db, patient.id), [db, patient.id]);
  const consults = db.consultations.filter((c) => c.patientId === patient.id && c.status === "valide").sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);
  const labs = [
    ...patient.exams.map((e) => ({ id: e.id, date: e.date, label: e.label, result: e.result })),
    ...db.consultations.filter((c) => c.patientId === patient.id).flatMap((c) => (c.examRequests ?? []).filter((r) => r.status === "resultat" && !r.patientExamId).map((r) => ({ id: r.id, date: r.resultAt ?? r.requestedAt, label: r.label, result: r.result ?? "" }))),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const [v, setV] = useState({ destination: "", departure: "", transport: "avion", ident: true, vaccines: new Set(book.vaccines.map((x) => x.id)), deworm: true, labs: new Set<string>(), consultId: consults.find((c) => c.date.slice(0, 10) >= today.slice(0, 8) + "01")?.id ?? "", opinion: "", procedure: true });
  const [print, setPrint] = useState(false);
  const toggle = (k: "vaccines" | "labs", id: string) => setV((s) => { const n = new Set(s[k]); if (n.has(id)) n.delete(id); else n.add(id); return { ...s, [k]: n }; });
  const consult = consults.find((c) => c.id === v.consultId);
  const deworm = book.antiparasitic.slice(0, 3);

  return (
    <>
      <AppModal isOpen={open} onClose={onClose} size="lg" title={`Fiche de voyage : ${patient.name}`} description="Cochez ce qui doit figurer sur la fiche remise au propriétaire"
        footer={<><Button size="sm" variant="outline" onClick={onClose}>Fermer</Button><Button size="sm" variant="accent" onClick={() => setPrint(true)}>Aperçu et impression</Button></>}>
        <div className="space-y-4" data-testid="travel-sheet">
          <FormGrid>
            <TextField label="Destination" value={v.destination} onChange={(x) => setV({ ...v, destination: x })} placeholder="Ex. France, Sénégal, Bouaké" />
            <TextField label="Date de départ" type="date" value={v.departure} onChange={(x) => setV({ ...v, departure: x })} />
            <SelectField label="Transport" value={v.transport} onChange={(x) => setV({ ...v, transport: x })} options={[{ value: "avion", label: "Avion" }, { value: "route", label: "Route" }, { value: "bateau", label: "Bateau" }, { value: "train", label: "Train" }]} />
          </FormGrid>
          <CheckField label={`Identification${patient.chip ? ` (puce ${patient.chip})` : " (aucune puce notée dans le dossier)"}`} checked={v.ident} onChange={(x) => setV({ ...v, ident: x })} />
          <div>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Vaccinations à faire figurer</p>
            {book.vaccines.length ? book.vaccines.map((x) => <CheckField key={x.id} label={`${x.label} · ${formatDate(x.date)}${x.lotRef ? ` · lot ${x.lotRef}` : ""}${x.nextDue ? ` · valable jusqu'au ${formatDate(x.nextDue)}` : ""}`} checked={v.vaccines.has(x.id)} onChange={() => toggle("vaccines", x.id)} />) : <p className="text-theme-sm text-warning-700">Aucune vaccination au carnet.</p>}
          </div>
          <CheckField label={`Déparasitage${deworm[0] ? ` (dernier : ${deworm[0].label}, ${formatDate(deworm[0].date)})` : " (aucun noté)"}`} checked={v.deworm} onChange={(x) => setV({ ...v, deworm: x })} />
          <div>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Prise de sang et résultats de laboratoire</p>
            {labs.length ? labs.slice(0, 12).map((x) => <CheckField key={x.id} label={`${x.label} · ${formatDate(x.date.slice(0, 10))}${x.result ? ` : ${x.result.slice(0, 80)}` : ""}`} checked={v.labs.has(x.id)} onChange={() => toggle("labs", x.id)} />) : <p className="text-theme-sm text-gray-500">Aucun résultat d&apos;analyse dans le dossier.</p>}
          </div>
          <div>
            <SelectField label="Certificat de bonne santé : consultation d'examen" value={v.consultId} onChange={(x) => setV({ ...v, consultId: x })} options={consults.map((c) => ({ value: c.id, label: `${formatDate(c.date.slice(0, 10))} · ${c.reason} (${userName(db, c.vetId)})` }))} allowEmpty placeholder="Aucune : examen à prévoir" />
            {!v.consultId && <p className="mt-1 text-theme-xs text-warning-700">Le certificat de bonne santé demande un examen par le vétérinaire peu avant le départ. <Link href={`/consultations/nouvelle?patient=${patient.id}`} className="font-medium underline">Ouvrir une consultation</Link></p>}
          </div>
          <TextAreaField label="Avis du vétérinaire" value={v.opinion} onChange={(x) => setV({ ...v, opinion: x })} rows={2} placeholder="Ex. Animal en bonne santé, apte au voyage ; prévoir de l'eau et une caisse aérée." />
          <CheckField label="Joindre la procédure de voyage (rappels généraux à vérifier selon le pays)" checked={v.procedure} onChange={(x) => setV({ ...v, procedure: x })} />
        </div>
      </AppModal>
      <PrintFrame open={print} onClose={() => setPrint(false)} title={`Fiche de voyage : ${patient.name}`}>
        <div className="text-[12px] leading-snug">
          <PrintHeader forClient title="Fiche de voyage" sub={<p>{v.destination ? `Destination : ${v.destination}` : ""}{v.departure ? ` · départ le ${formatDate(v.departure)}` : ""}{v.transport ? ` · ${v.transport}` : ""}</p>} />
          <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1">
            <p><strong>Animal :</strong> {patient.name} · {patient.species}{patient.breed ? `, ${patient.breed}` : ""} · {SEX[patient.sex]} · {ageFrom(patient.birthDate)}</p>
            <p><strong>Robe :</strong> {patient.color || "non précisée"}</p>
            <p><strong>Propriétaire :</strong> {owner?.name ?? ""}{owner?.phone ? ` · ${owner.phone}` : ""}</p>
            <p><strong>Dossier :</strong> {patient.code}</p>
            {v.ident && <p><strong>Identification :</strong> {patient.chip ? `puce ${patient.chip}` : "non identifié"}{patient.passport ? ` · passeport ${patient.passport}` : ""}</p>}
          </div>
          {book.vaccines.some((x) => v.vaccines.has(x.id)) && (
            <section className="mt-4"><h2 className="text-[13px] font-bold">Vaccinations</h2>
              <table className="mt-1 w-full border-collapse"><thead><tr className="border-b border-gray-400"><th className="py-0.5 text-start">Vaccin</th><th className="text-start">Date</th><th className="text-start">Lot</th><th className="text-start">Valable jusqu&apos;au</th></tr></thead>
                <tbody>{book.vaccines.filter((x) => v.vaccines.has(x.id)).map((x) => <tr key={x.id} className="border-b border-gray-200"><td className="py-0.5">{x.label}</td><td>{formatDate(x.date)}</td><td>{x.lotRef ?? ""}</td><td>{x.nextDue ? formatDate(x.nextDue) : ""}</td></tr>)}</tbody></table>
            </section>
          )}
          {v.deworm && deworm.length > 0 && <section className="mt-3"><h2 className="text-[13px] font-bold">Déparasitage</h2><ul className="list-disc ps-5">{deworm.map((d) => <li key={d.id}>{d.label} · {formatDate(d.date)}</li>)}</ul></section>}
          {labs.some((x) => v.labs.has(x.id)) && <section className="mt-3"><h2 className="text-[13px] font-bold">Analyses de laboratoire</h2><ul className="list-disc ps-5">{labs.filter((x) => v.labs.has(x.id)).map((x) => <li key={x.id}>{x.label} ({formatDate(x.date.slice(0, 10))}) : {x.result || "résultat joint"}</li>)}</ul></section>}
          <section className="mt-3"><h2 className="text-[13px] font-bold">Examen de santé</h2><p>{consult ? `Animal examiné le ${formatDate(consult.date.slice(0, 10))} par ${userName(db, consult.vetId)}${consult.diagnosis ? ` : ${consult.diagnosis}` : ""}.` : "Examen de santé à faire avant le départ (certificat de bonne santé)."}</p></section>
          {v.opinion && <section className="mt-3"><h2 className="text-[13px] font-bold">Avis du vétérinaire</h2><p className="whitespace-pre-line">{v.opinion}</p></section>}
          {v.procedure && (
            <section className="mt-3 break-inside-avoid"><h2 className="text-[13px] font-bold">Pour bien préparer le voyage</h2>
              <ul className="list-disc ps-5">
                <li>Vérifiez les règles du pays d&apos;arrivée et de la compagnie (ambassade, services vétérinaires, transporteur) : elles changent d&apos;un pays à l&apos;autre.</li>
                <li>Certains pays demandent une puce posée avant le vaccin contre la rage, et parfois une prise de sang (titrage) avec un délai avant le départ.</li>
                <li>Le certificat de bonne santé se fait après examen, peu de jours avant le départ.</li>
                <li>Gardez sur vous le carnet de santé, cette fiche et les certificats.</li>
                <li>Le jour du voyage : repas léger quelques heures avant, eau disponible, caisse de transport aérée et connue de l&apos;animal.</li>
              </ul>
            </section>
          )}
          <p className="mt-4 text-[10.5px] text-gray-600">Fiche établie le {formatDate(today)} par {user?.name ?? ""}. Elle résume le dossier et ne remplace pas les certificats officiels exigés par le pays de destination.</p>
          <div className="mt-8 flex justify-end"><div className="w-64 border-t border-gray-500 pt-1 text-center text-[10.5px]">Signature et cachet du vétérinaire</div></div>
        </div>
      </PrintFrame>
    </>
  );
}
