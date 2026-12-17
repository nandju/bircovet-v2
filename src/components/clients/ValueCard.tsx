"use client";

import { useMoney } from "@/components/common/Figures";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { clientRank, clientValue, patientValue, SEGMENT_HINT, TAG_LABEL, type ValueSegment, type ValueSummary } from "@/lib/clientValue";
import { formatDate } from "@/lib/format";
import { legacySpend } from "@/lib/services/legacyService";
import { travelFeesForClient } from "@/lib/services/travelFeesService";
import { cn } from "@/utils";
import { useState } from "react";

export const SEGMENT_TONE: Record<ValueSegment, string> = {
  A: "bg-success-50 text-success-700 ring-success-200 dark:bg-success-500/15 dark:text-success-300 dark:ring-success-500/30",
  B: "bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-300 dark:ring-brand-500/30",
  C: "bg-gray-100 text-gray-600 ring-gray-200 dark:bg-white/10 dark:text-gray-300 dark:ring-white/10",
};

export function SegmentBadge({ segment }: { segment: ValueSegment }) {
  return (
    <span title={SEGMENT_HINT[segment]} className={cn("inline-flex size-7 items-center justify-center rounded-full text-sm font-bold ring-1", SEGMENT_TONE[segment])}>
      {segment}
    </span>
  );
}

const PERIODS: { months: number | null; label: string }[] = [
  { months: 3, label: "3 mois" },
  { months: 12, label: "12 mois" },
  { months: null, label: "Depuis le début" },
];

function Figures({ v }: { v: ValueSummary }) {
  const money = useMoney("clients");
  const cells: [string, string, string?][] = [
    ["Chiffre d'affaires", money(v.revenue), v.revenue !== v.lifetime ? `${money(v.lifetime)} depuis le début` : undefined],
    ["Factures", String(v.invoices), v.perMonth ? `${v.perMonth.toString().replace(".", ",")} par mois` : undefined],
    ["Panier moyen", money(v.avgBasket)],
    ["Dernière facture", v.lastDate ? formatDate(v.lastDate) : "—", v.firstDate ? `client depuis le ${formatDate(v.firstDate)}` : undefined],
  ];
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {cells.map(([l, val, sub]) => (
        <div key={l} className="rounded-xl bg-gray-50 p-3 dark:bg-white/3">
          <p className="text-theme-xs text-gray-500">{l}</p>
          <p className="text-base font-semibold tabular-nums text-gray-800 dark:text-white/90">{val}</p>
          {sub && <p className="text-[11px] text-gray-500">{sub}</p>}
        </div>
      ))}
    </div>
  );
}

/** Valeur d'un client : chiffre d'affaires, factures, panier moyen, rang et segment. */
export function ClientValueCard({ clientId }: { clientId: string }) {
  const { db, today } = useDemo();
  const [months, setMonths] = useState<number | null>(12);
  const v = clientValue(db, clientId, today, months);
  const r = clientRank(db, clientId, today, months);
  const money = useMoney("clients");
  return (
    <section className="rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {r && <SegmentBadge segment={r.segment} />}
          <div>
            <p className="text-sm font-semibold text-gray-800 dark:text-white/90">Valeur du client</p>
            <p className="text-theme-xs text-gray-500">
              {r ? <>Rang {r.rank} sur {r.of} · {SEGMENT_HINT[r.segment].toLowerCase()}{r.tags.length ? ` · ${r.tags.map((t) => TAG_LABEL[t]).join(", ")}` : ""}</> : "Aucune facture pour l'instant"}
              {" · "}
              <Link href="/clients/classement" className="text-brand-600 hover:underline dark:text-brand-400">classement</Link>
            </p>
          </div>
        </div>
        <PeriodSwitch months={months} onChange={setMonths} />
      </div>
      <Figures v={v} />
      {(() => {
        // Visites d'avant Cliva (dossier papier, ancien cahier) : hors chiffre d'affaires, utiles au panier moyen.
        const since = months ? new Date(new Date(today).getTime() - months * 30.44 * 86400000).toISOString().slice(0, 10) : undefined;
        const old = legacySpend(db, clientId, { since });
        if (!old.priced) return null;
        const all = Math.round((v.lifetime + old.total) / (v.lifetimeInvoices + old.priced));
        return (
          <p className="mt-2 rounded-xl bg-blue-light-50 px-3 py-2 text-theme-xs text-blue-light-800 dark:bg-blue-light-500/10 dark:text-blue-light-300" data-testid="legacy-basket">
            Avant Cliva (hors comptabilité) : {old.priced} visite{old.priced > 1 ? "s" : ""} notée{old.priced > 1 ? "s" : ""}, {money(old.total)} au total, panier moyen {money(old.average)}.{" "}
            <strong>Panier moyen avec l&apos;historique : {money(all)}</strong>
          </p>
        );
      })()}
      {(() => {
        const since = months ? new Date(new Date(today).getTime() - months * 30.44 * 86400000).toISOString().slice(0, 10) : undefined;
        const t = travelFeesForClient(db.travelFees, clientId, since);
        if (!t.count) return null;
        return (
          <p data-testid="client-transport" className="mt-2 rounded-xl bg-gray-50 px-3 py-2 text-theme-xs text-gray-700 dark:bg-white/3 dark:text-gray-300">
            Transport (hors comptabilité) : {t.count} déplacement{t.count > 1 ? "s" : ""}, {money(t.total)}
            {t.internal ? ` · dont ${money(t.paidByClient)} payés par le client et ${money(t.internal)} par la clinique` : " payés par le client"}.
          </p>
        );
      })()}
    </section>
  );
}

/** Ce que l'animal a généré (lignes de ses consultations et hospitalisations). */
export function PatientValueCard({ patientId }: { patientId: string }) {
  const { db, today } = useDemo();
  const [months, setMonths] = useState<number | null>(12);
  const v = patientValue(db, patientId, today, months);
  const money = useMoney("clients");
  const ownerId = db.patients.find((p) => p.id === patientId)?.ownerId ?? "";
  const since = months ? new Date(new Date(today).getTime() - months * 30.44 * 86400000).toISOString().slice(0, 10) : undefined;
  const old = legacySpend(db, ownerId, { since, patientId });
  return (
    <section className="rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-gray-800 dark:text-white/90">Ce que l&apos;animal a généré</p>
          <p className="text-theme-xs text-gray-500">Actes, produits et séjours de ses consultations et hospitalisations (hors ventes au comptoir).</p>
        </div>
        <PeriodSwitch months={months} onChange={setMonths} />
      </div>
      <Figures v={v} />
      {old.priced > 0 && (
        <p className="mt-2 rounded-xl bg-blue-light-50 px-3 py-2 text-theme-xs text-blue-light-800 dark:bg-blue-light-500/10 dark:text-blue-light-300">
          Avant Cliva (hors comptabilité) : {old.priced} facture{old.priced > 1 ? "s" : ""}, {money(old.total)}, panier moyen {money(old.average)}.
        </p>
      )}
    </section>
  );
}

export function PeriodSwitch({ months, onChange }: { months: number | null; onChange: (m: number | null) => void }) {
  return (
    <div className="flex gap-1" role="group" aria-label="Période">
      {PERIODS.map((p) => (
        <button key={p.label} onClick={() => onChange(p.months)} aria-pressed={months === p.months} className={cn("rounded-full px-2.5 py-1 text-theme-xs font-medium", months === p.months ? "bg-brand-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-white/10 dark:text-gray-300")}>
          {p.label}
        </button>
      ))}
    </div>
  );
}
