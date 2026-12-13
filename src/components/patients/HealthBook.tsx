"use client";

import ComponentCard from "@/components/common/ComponentCard";
import { PrintFrame, PrintHeader } from "@/components/print/PrintSheet";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { PrinterIcon } from "@/icons";
import { ageFrom, formatDate } from "@/lib/format";
import { CONDITION_LABEL, healthBook, WHERE_LABEL, type BookEntry, type Where } from "@/lib/healthBook";
import { cn } from "@/utils";
import { useMemo, useState } from "react";

const WHERE_TONE: Record<Where, string> = {
  clinique: "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300",
  maison: "bg-tertiary-50 text-tertiary-700 dark:bg-tertiary-500/15 dark:text-tertiary-300",
  pharmacie: "bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300",
  ailleurs: "bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-400",
};
const COND_TONE = { diagnostiquee: "bg-error-50 text-error-700", a_confirmer: "bg-warning-50 text-warning-700", suspectee: "bg-gray-100 text-gray-600" } as const;

function Entries({ rows, empty, today, showDue }: { rows: BookEntry[]; empty: string; today: string; showDue?: boolean }) {
  if (!rows.length) return <p className="text-theme-sm text-gray-500">{empty}</p>;
  return (
    <ul className="divide-y divide-gray-100 dark:divide-gray-800">
      {rows.map((e) => (
        <li key={e.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2 text-sm">
          <span className="w-20 shrink-0 tabular-nums text-gray-500">{formatDate(e.date)}</span>
          <span className="min-w-0 flex-1 basis-48">
            <span className="font-medium text-gray-800 dark:text-white/90">{e.label}</span>
            {e.detail && <span className="block text-theme-xs text-gray-500">{e.detail}</span>}
            <span className="block text-[11px] text-gray-500">
              {[e.lotRef && `lot ${e.lotRef}`, e.status].filter(Boolean).join(" · ")}
              {e.source && (
                <>
                  {e.lotRef || e.status ? " · " : ""}
                  {e.source.href ? <Link href={e.source.href} className="text-brand-600 hover:underline">{e.source.code}</Link> : e.source.code}
                </>
              )}
            </span>
          </span>
          {showDue && <span className={cn("text-theme-xs", e.nextDue && e.nextDue < today ? "font-medium text-error-600" : "text-gray-600 dark:text-gray-400")}>{e.nextDue ? `Rappel ${formatDate(e.nextDue)}${e.nextDue < today ? " (dépassé)" : ""}` : "Pas de rappel"}</span>}
          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", WHERE_TONE[e.where])}>{WHERE_LABEL[e.where]}</span>
        </li>
      ))}
    </ul>
  );
}

/** Carnet de santé : vaccins, déparasitages, traitements (maison, clinique, pharmacie) et pathologies, avec impression pour le propriétaire. */
export default function HealthBook({ patientId }: { patientId: string }) {
  const { db, today } = useDemo();
  const pt = db.patients.find((p) => p.id === patientId);
  const book = useMemo(() => healthBook(db, patientId), [db, patientId]);
  const [where, setWhere] = useState<Where | "">("");
  const [print, setPrint] = useState(false);
  if (!pt) return null;
  const owner = db.clients.find((c) => c.id === pt.ownerId);
  const treat = where ? book.treatments.filter((t) => t.where === where) : book.treatments;
  const kinds = (["maison", "clinique", "pharmacie"] as Where[]).filter((w) => book.treatments.some((t) => t.where === w));

  const printTable = (title: string, rows: BookEntry[], due?: boolean) =>
    rows.length > 0 && (
      <section className="mt-3 break-inside-avoid">
        <h2 className="text-[13px] font-bold">{title}</h2>
        <table className="mt-1 w-full border-collapse text-[11px]">
          <thead>
            <tr className="border-b border-gray-400">{["Date", "Produit / acte", "Détail", due ? "Rappel" : "Où", "Lot"].map((h) => <th key={h} className="py-0.5 text-start">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id} className="border-b border-gray-200 align-top">
                <td className="py-0.5 pe-2 whitespace-nowrap">{formatDate(e.date)}</td>
                <td className="pe-2">{e.label}</td>
                <td className="pe-2">{e.detail ?? ""}</td>
                <td className="pe-2 whitespace-nowrap">{due ? (e.nextDue ? formatDate(e.nextDue) : "—") : WHERE_LABEL[e.where]}</td>
                <td>{e.lotRef ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    );

  return (
    <div className="space-y-4" data-testid="health-book">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-theme-sm text-gray-600 dark:text-gray-400">Tout le suivi de {pt.name}, rassemblé depuis les fiches, ordonnances, hospitalisations et programmes : rien à ressaisir.</p>
        <Button size="sm" variant="outline" startIcon={<PrinterIcon />} onClick={() => setPrint(true)}>Imprimer le carnet</Button>
      </div>

      <ComponentCard title="Pathologies" desc="Diagnostiquées (fiche validée), à confirmer, ou seulement suspectées (hypothèses)" collapsible="open" foldKey="carnet-pathologies" summary={`${book.conditions.length}`}>
        {book.conditions.length === 0 ? (
          <p className="text-theme-sm text-gray-500">Aucune pathologie notée.</p>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {book.conditions.map((c) => (
              <li key={c.key} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2 text-sm">
                <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", COND_TONE[c.status])}>{CONDITION_LABEL[c.status]}</span>
                <span className="min-w-0 flex-1 font-medium text-gray-800 dark:text-white/90">{c.label}</span>
                <span className="text-theme-xs text-gray-500">
                  {c.first === c.last ? formatDate(c.first) : `${formatDate(c.first)} → ${formatDate(c.last)}`} ·{" "}
                  {c.sources.length > 1 && <span>{c.sources.length} fiches, dernières : </span>}
                  {c.sources.slice(0, 3).map((s, i) => (
                    <span key={s.code}>{i > 0 && ", "}{s.href ? <Link href={s.href} className="text-brand-600 hover:underline">{s.code}</Link> : s.code}</span>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </ComponentCard>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ComponentCard title="Vaccinations" collapsible="open" foldKey="carnet-vaccins" summary={`${book.vaccines.length}`}>
          <Entries rows={book.vaccines} empty="Aucune vaccination enregistrée." today={today} showDue />
        </ComponentCard>
        <ComponentCard title="Déparasitages et antiparasitaires" collapsible="open" foldKey="carnet-deparasitage" summary={`${book.antiparasitic.length}`}>
          <Entries rows={book.antiparasitic} empty="Aucun déparasitage enregistré." today={today} showDue={book.antiparasitic.some((e) => e.nextDue)} />
        </ComponentCard>
      </div>

      <ComponentCard
        title="Traitements et produits"
        desc="Donnés sur ordonnance pour la maison, faits en clinique (injections, hospitalisation), ou à acheter en pharmacie"
        collapsible="open"
        foldKey="carnet-traitements"
        summary={`${book.treatments.length}`}
        actions={
          kinds.length > 1 && (
            <div className="flex flex-wrap gap-1 text-theme-xs">
              {([["", "Tous"], ...kinds.map((k) => [k, WHERE_LABEL[k]])] as [Where | "", string][]).map(([k, label]) => (
                <button key={k || "all"} type="button" onClick={() => setWhere(k)} className={cn("rounded-full border px-2.5 py-1", where === k ? "border-brand-500 bg-brand-50 text-brand-700" : "border-gray-300 text-gray-600 dark:border-gray-700")}>{label}</button>
              ))}
            </div>
          )
        }
      >
        <Entries rows={treat} empty="Aucun traitement enregistré." today={today} />
      </ComponentCard>

      <PrintFrame open={print} onClose={() => setPrint(false)} title={`Carnet de santé — ${pt.name}`}>
        <PrintHeader title="Carnet de santé" sub={<p>{pt.name} · {pt.species}{pt.breed ? `, ${pt.breed}` : ""} · {ageFrom(pt.birthDate)} · {pt.code}</p>} forClient />
        {owner && <p className="mt-2">Propriétaire : {owner.name}</p>}
        {printTable("Vaccinations", book.vaccines, true)}
        {printTable("Déparasitages et antiparasitaires", book.antiparasitic, book.antiparasitic.some((e) => e.nextDue))}
        {printTable("Traitements et produits", book.treatments)}
        {book.conditions.some((c) => c.status === "diagnostiquee") && (
          <section className="mt-3 break-inside-avoid">
            <h2 className="text-[13px] font-bold">Pathologies diagnostiquées</h2>
            <ul className="mt-1 list-disc ps-5 text-[11px]">
              {book.conditions.filter((c) => c.status === "diagnostiquee").map((c) => <li key={c.key}>{c.label} — {formatDate(c.first)}{c.first !== c.last ? ` à ${formatDate(c.last)}` : ""}</li>)}
            </ul>
          </section>
        )}
      </PrintFrame>
    </div>
  );
}
