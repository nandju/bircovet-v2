"use client";

import Panel from "@/components/common/Panel";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { clientName, patientName } from "@/lib/calc";
import { formatXOF } from "@/lib/format";
import { staysDue } from "@/lib/stay";
import { useState } from "react";
import StayPayModal from "./StayPayModal";

/** Animaux hospitalisés avec une somme à demander : visible à l'hospitalisation comme au comptoir. */
export default function StayDues({ patientId }: { patientId?: string }) {
  const { db, today, establishment, can } = useDemo();
  const [pay, setPay] = useState("");
  const list = staysDue(db, today, establishment?.id).filter((a) => !patientId || a.h.patientId === patientId);
  if (!can("encaissement", "create") || (!list.length && !pay)) return null;
  return (
    <Panel>
      <section aria-label="Hospitalisés à encaisser" data-testid="stay-dues" className="p-4 sm:p-5">
        <h3 className="text-base font-semibold text-gray-900 dark:text-white">Hospitalisés à encaisser ({list.length})</h3>
        <ul className="divide-y divide-gray-100 dark:divide-gray-800">
          {list.map((a) => {
            const before = a.owed + a.consultationTotal;
            return (
              <li key={a.h.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0 flex-1 basis-56 text-sm">
                  <p className="font-medium text-gray-900 dark:text-white">{can("hospitalisation") ? <Link href={`/hospitalisation/${a.h.id}`} className="hover:underline">{patientName(db, a.h.patientId)}</Link> : patientName(db, a.h.patientId)} <span className="font-normal text-gray-600 dark:text-gray-400">· {clientName(db, a.h.clientId)}</span></p>
                  <p className="text-theme-xs text-gray-600 dark:text-gray-400">{a.h.status === "en_cours" ? `Jour ${a.days}` : "Sorti"} · nouveau {formatXOF(a.freshTotal + a.plannedTotal)}{before ? ` · reste d'avant ${formatXOF(before)}` : ""}{a.advance ? ` · avance ${formatXOF(a.advance)}` : ""}</p>
                </div>
                <strong className="tabular-nums">{formatXOF(a.ask)}</strong>
                <Button size="sm" onClick={() => setPay(a.h.id)}>{a.ask ? "Encaisser" : "Facturer sur l'avance"}</Button>
              </li>
            );
          })}
        </ul>
      </section>
      {pay && <StayPayModal stayId={pay} onClose={() => setPay("")} />}
    </Panel>
  );
}
