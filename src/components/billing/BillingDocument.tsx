"use client";

import { apiMode } from "@/lib/api";
import WaitBlock from "@/components/common/WaitBlock";
import type { WaitRow } from "@/lib/waiting";
import { clinicContacts } from "@/lib/clinicContacts";
import ProtocolTable from "./ProtocolTable";
import DocFooter from "@/components/print/DocFooter";
import DocLogo from "@/components/print/DocLogo";
import PageMarks from "@/components/print/PageMarks";
import { legalLine, websiteOf } from "@/lib/docIdentity";
import { useDemo } from "@/context/DemoStoreContext";
import { docGross, docTotal, invoiceTotal, lineTotal, taxAmounts, taxLabel } from "@/lib/calc";
import { formatDate, formatXOF } from "@/lib/format";
import { phaseLabel } from "@/lib/tariffs";
import type { InvoiceLine, InvoiceTax, Quote } from "@/lib/types";
import { Fragment } from "react";

/** Remise affichée : au plus une décimale, virgule française. */
const pctLabel = (x: number) =>
  `${(Math.round(x * 10) / 10).toString().replace(".", ",")} %`;

interface Props {
  title: string;
  code: string;
  /** v133 : intitulé écrit par l'équipe. */
  subject?: string;
  date: string;
  secondDate?: { label: string; value: string };
  clientName: string;
  /** Ancien champ « payeur » : n'est plus imprimé (seul le n° de contribuable du client l'est). */
  payerName?: string;
  /** N° de compte contribuable du client (s'il en a un). */
  taxId?: string;
  lines: InvoiceLine[];
  /** v129 : devis d'un protocole par étapes. */
  protocol?: Quote["protocol"];
  footerRows?: { label: string; value: string; strong?: boolean }[];
  notes?: string;
  meta?: { label: string; value: string }[];
  /** Taxes de la facture (TVA ou autres). */
  taxes?: InvoiceTax[];
  /** v140 : délais d'attente des produits du document. */
  waits?: { rows: WaitRow[]; species?: string };
}

/** Document imprimable (facture, devis, avoir) interne : la facture officielle reste la FNE. */
export default function BillingDocument({
  title,
  code,
  subject,
  date,
  secondDate,
  clientName,
  taxId,
  lines,
  protocol,
  footerRows = [],
  notes,
  meta = [],
  taxes = [],
  waits,
}: Props) {
  const { db, establishment } = useDemo();
  const cc = clinicContacts(db, establishment);
  /** Le repère technique d'une vente au comptoir « [cs-…] » ne s'imprime pas. */
  const printedNotes = notes?.replace(/\s*\[(?:cs|xp|fx|stay)-[^\]]*\]/g, "").trim();
  const total = docTotal(lines);
  const discount = docGross(lines) - total;
  return (
    <div className="cliva-doc relative overflow-hidden print:overflow-visible rounded-3xl border border-gray-200/70 bg-white p-5 shadow-cliva sm:p-8 dark:border-gray-800 dark:bg-gray-900 print:border-0 print:p-0 print:shadow-none print:dark:bg-white">
      <PageMarks title={`${title} ${code}`} />
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center" style={title==="Bon de livraison"?{display:"none"}:undefined}
        aria-hidden
      >
        <span className="-rotate-[24deg] text-center text-3xl font-bold tracking-widest text-error-500/10 sm:text-5xl">
          SANS VALEUR FISCALE
        </span>
      </div>
      <div className="relative">
        <div className="flex flex-col justify-between gap-4 sm:flex-row">
          <div>
            <div className="flex items-center gap-3">
              <DocLogo />
              <p className="text-lg font-bold text-gray-800 dark:text-white/90 print:text-gray-900">{db.settings.clinicName || db.settings.legalName}</p>
            </div>
            <p className="mt-2 text-theme-xs text-gray-500">
              {db.settings.legalName}
            </p>
            <p className="text-theme-xs text-gray-500">
              {cc.name}{cc.address ? ` · ${cc.address}` : ""}
            </p>
            <p className="text-theme-xs text-gray-500">
              {[cc.phone, cc.email, websiteOf(db.settings)].filter(Boolean).join(" · ")}
            </p>
            {db.settings.docTemplate?.showLegalInHeader !== false && legalLine(db.settings) && <p className="text-[11px] text-gray-500">{legalLine(db.settings)}</p>}
            {cc.others.length > 0 && <p className="text-[11px] text-gray-500">Autres sites : {cc.others.map((o) => `${o.name} ${o.phone}`).join(" · ")}</p>}
          </div>
          <div className="sm:text-end">
            <p className="text-xl font-semibold text-gray-800 uppercase dark:text-white/90 print:text-gray-900">
              {title}
            </p>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {apiMode ? "N° interne" : "N° interne de démonstration"} : <strong>{code}</strong>
            </p>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Date : {formatDate(date)}
            </p>
            {secondDate && (
              <p className="text-sm text-gray-600 dark:text-gray-400">
                {secondDate.label} : {formatDate(secondDate.value)}
              </p>
            )}
          </div>
        </div>
        <div className="mt-6 grid grid-cols-1 gap-4 rounded-xl bg-gray-50 p-4 text-sm sm:grid-cols-2 dark:bg-white/3 print:bg-gray-50">
          <div>
            <p className="text-theme-xs text-gray-500 uppercase">Client</p>
            <p className="font-medium text-gray-800 dark:text-white/90 print:text-gray-900">
              {clientName}
            </p>
          </div>
          {taxId?.trim() && (
            <div>
              <p className="text-theme-xs text-gray-500 uppercase">N° contribuable du client</p>
              <p className="font-medium text-gray-800 dark:text-white/90 print:text-gray-900">{taxId}</p>
            </div>
          )}
          {meta.map((m) => (
            <div key={m.label}>
              <p className="text-theme-xs text-gray-500 uppercase">{m.label}</p>
              <p className="text-gray-800 dark:text-white/90 print:text-gray-900">
                {m.value}
              </p>
            </div>
          ))}
        </div>
        {subject?.trim() && <p className="mt-5 text-sm text-gray-800 dark:text-white/90 print:text-gray-900" data-testid="doc-object">Objet : <strong>{subject.trim()}</strong></p>}
        {protocol && <div className="mt-6"><p className="mb-1 text-base font-semibold text-gray-900 dark:text-white print:text-gray-900">{protocol.name}</p><ProtocolTable steps={protocol.steps} lines={lines} start={protocol.startDate} /></div>}
        {!protocol && <div className="mt-6 custom-scrollbar overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-theme-xs text-gray-500 dark:border-gray-800">
                <th className="py-2 text-start">Désignation</th>
                <th className="py-2 ps-4 text-end whitespace-nowrap tabular-nums">Qté</th>
                <th className="py-2 ps-4 text-end whitespace-nowrap tabular-nums">P.U.</th>
                <th className="py-2 ps-4 text-end whitespace-nowrap tabular-nums">Remise</th>
                <th className="py-2 ps-4 text-end whitespace-nowrap tabular-nums">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {lines.map((l, i) => (
                <Fragment key={l.id}>
                  {l.phase && l.phase !== lines[i - 1]?.phase && (
                    <tr>
                      <td
                        colSpan={5}
                        className="pt-4 pb-1 text-theme-xs font-semibold tracking-wide text-gray-500 uppercase"
                      >
                        {phaseLabel(l.phase)}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td className="py-2 pe-3 text-gray-800 dark:text-white/90 print:text-gray-900">
                      {l.label}
                      {l.source && (
                        <span className="block text-[11px] text-gray-500">
                          Origine : {l.source.label}
                        </span>
                      )}
                    </td>
                    <td className="py-2 ps-4 text-end whitespace-nowrap tabular-nums">{l.qty}</td>
                    <td className="py-2 ps-4 text-end whitespace-nowrap tabular-nums">{formatXOF(l.unitPrice)}</td>
                    <td className="py-2 ps-4 text-end whitespace-nowrap tabular-nums">
                      {l.discountPct ? pctLabel(l.discountPct) : "—"}
                    </td>
                    <td className="py-2 ps-4 text-end whitespace-nowrap tabular-nums font-medium">
                      {formatXOF(lineTotal(l))}
                    </td>
                  </tr>
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>}
        <div className="ms-auto mt-4 w-full max-w-xs space-y-1 text-sm">
          {discount > 0 && (
            <div className="flex justify-between text-gray-600 dark:text-gray-400">
              <span>Remises</span>
              <span>− {formatXOF(discount)}</span>
            </div>
          )}
          {taxes.length > 0 && (
            <>
              <div className="flex justify-between border-t border-gray-200 pt-1 text-gray-700 dark:border-gray-800 dark:text-gray-300">
                <span>Total hors taxes</span>
                <span>{formatXOF(total)}</span>
              </div>
              {taxAmounts({ lines, taxes }).map((t) => (
                <div key={t.id} className="flex justify-between text-gray-600 dark:text-gray-400">
                  <span>{taxLabel(t)}</span>
                  <span>{formatXOF(t.amount)}</span>
                </div>
              ))}
            </>
          )}
          <div className="flex justify-between border-t border-gray-200 pt-1 text-base font-semibold text-gray-800 dark:border-gray-800 dark:text-white/90 print:text-gray-900">
            <span>{taxes.length ? "Total TTC (XOF)" : "Total (XOF)"}</span>
            <span>{formatXOF(invoiceTotal({ lines, taxes }))}</span>
          </div>
          {footerRows.map((r) => (
            <div
              key={r.label}
              className={`flex justify-between ${r.strong ? "font-semibold text-gray-800 dark:text-white/90" : "text-gray-600 dark:text-gray-400"}`}
            >
              <span>{r.label}</span>
              <span>{r.value}</span>
            </div>
          ))}
        </div>
        {waits && <WaitBlock rows={waits.rows} species={waits.species} className="mt-4" />}
        {printedNotes && (
          <p className="mt-4 whitespace-pre-line text-sm text-gray-600 dark:text-gray-400">
            {printedNotes}
          </p>
        )}
        <DocFooter payment className="mt-6 border-t border-dashed border-gray-200 pt-3 dark:border-gray-800" />
        <p className="text-center text-[11px] text-gray-400">
          Document interne, sans valeur fiscale. Seule la facture normalisée électronique (FNE) fait foi.
        </p>
        {!apiMode && (
          <p className="text-center text-[11px] text-gray-400">
            Aucun numéro officiel, certificat, QR code fiscal ni confirmation
            FNE/RNE n&apos;est produit dans cette démonstration.
          </p>
        )}
      </div>
    </div>
  );
}
