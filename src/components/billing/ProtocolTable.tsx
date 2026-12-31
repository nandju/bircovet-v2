"use client";

import { lineTotal } from "@/lib/calc";
import { formatDate, formatXOF } from "@/lib/format";
import { afterLabel, sortSteps, stepAmount, stepDates, whenLabel } from "@/lib/stagedProtocol";
import type { InvoiceLine, ProtocolStep } from "@/lib/types";

/** Protocole par étapes : quand, quoi faire et pourquoi, montant. Sert à l'écran et sur le devis imprimé. */
export default function ProtocolTable({ steps, lines, start }: { steps: ProtocolStep[]; lines: InvoiceLine[]; start?: string }) {
  const other = lines.filter((l) => !l.stepId || !steps.some((s) => s.id === l.stepId));
  const at = start ? stepDates(start, steps) : undefined;
  const th = "py-2 pe-3 text-start font-medium";
  return (
    <table className="w-full text-sm" data-testid="protocol-table">
      <thead><tr className="border-b border-gray-200 text-theme-xs text-gray-500 dark:border-gray-800"><th className={th}>Quand</th><th className={th}>Quoi faire, et pourquoi</th><th className="py-2 text-end font-medium">Montant</th></tr></thead>
      <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
        {sortSteps(steps).map((s) => {
          const own = lines.filter((l) => l.stepId === s.id);
          const a = stepAmount(lines, s.id);
          const detail = own.filter((l) => l.label !== s.title);
          return (
            <tr key={s.id} className="break-inside-avoid align-top">
              <td className="w-20 py-2.5 pe-2 sm:w-28 sm:pe-3"><strong className="block text-gray-900 dark:text-white print:text-gray-900">{whenLabel(s)}</strong>{s.after && <span className="block text-theme-xs text-gray-600 dark:text-gray-400 print:text-gray-700">{afterLabel(s, steps)}</span>}{at && <span className="text-theme-xs tabular-nums text-gray-500">{formatDate(at[s.id]!)}</span>}</td>
              <td className="py-2.5 pe-3">
                <span className="block font-medium text-gray-900 dark:text-white print:text-gray-900">{s.title}</span>
                {s.why && <span className="block whitespace-pre-line text-gray-600 dark:text-gray-400 print:text-gray-700">{s.why}</span>}
                {detail.length > 0 && <span className="block text-theme-xs text-gray-500">{detail.map((l) => `${l.label}${l.qty > 1 ? ` × ${l.qty}` : ""}`).join(", ")}</span>}
              </td>
              <td className="whitespace-nowrap py-2.5 text-end tabular-nums">{a ? formatXOF(a) : "—"}</td>
            </tr>
          );
        })}
        {other.map((l) => <tr key={l.id}><td className="py-2.5 pe-3" /><td className="py-2.5 pe-3">{l.label}{l.qty > 1 ? ` × ${l.qty}` : ""}</td><td className="whitespace-nowrap py-2.5 text-end tabular-nums">{formatXOF(lineTotal(l))}</td></tr>)}
      </tbody>
    </table>
  );
}
