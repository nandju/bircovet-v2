"use client";

import AppModal from "@/components/common/AppModal";
import { TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { formatXOF } from "@/lib/format";
import { useState } from "react";

export interface RecapLine {
  id: string;
  label: string;
  qty: number;
  price: number;
}

/** v130 : dernier regard avant l'envoi au comptoir. Ce que le client va payer, et ce qui manque. */
export default function FinishVisitModal({ title, acts, meds, invoices, outside, blocking, finishing, onClose, onConfirm }: {
  title: string;
  acts: RecapLine[];
  meds: RecapLine[];
  /** Factures déjà faites pour cette visite, avec leur reste dû. */
  invoices: { id: string; code: string; due: number }[];
  /** Médicaments que le client achète ailleurs (non comptés). */
  outside: number;
  /** Ce qui empêche de terminer. */
  blocking?: string;
  /** La consultation est aussi terminée (sinon, seulement envoyée). */
  finishing: boolean;
  onClose: () => void;
  onConfirm: (send: boolean, note: string) => void;
}) {
  const [note, setNote] = useState("");
  const sum = (l: RecapLine[]) => l.reduce((s, x) => s + Math.round(x.qty * x.price), 0);
  const total = sum(acts) + sum(meds) + invoices.reduce((s, x) => s + x.due, 0);
  const free = [...acts, ...meds].filter((x) => !(x.qty * x.price > 0));
  const send = total > 0;
  const row = (x: RecapLine, kind: string) => (
    <li key={x.id} className="flex items-baseline justify-between gap-3 py-2 text-sm">
      <span className="min-w-0 text-gray-800 dark:text-white/90">{x.label || "Acte sans nom"}{x.qty !== 1 ? ` × ${x.qty.toLocaleString("fr-FR")}` : ""} <span className="text-theme-xs text-gray-500">{kind}</span></span>
      {x.qty * x.price > 0 ? <span className="shrink-0 tabular-nums">{formatXOF(x.qty * x.price)}</span> : <strong className="shrink-0 text-warning-700 dark:text-warning-300">Sans prix</strong>}
    </li>
  );
  return (
    <AppModal isOpen onClose={onClose} title={title} description={send ? "Vérifiez ce que le client va payer au comptoir." : undefined}
      footer={<><Button size="sm" variant="outline" onClick={onClose}>Revenir corriger</Button><Button size="sm" onClick={() => onConfirm(send, note)} disabled={!!blocking || (!send && !finishing)}>{!send ? "Terminer sans rien faire payer" : finishing ? "Terminer et envoyer" : "Envoyer au comptoir"}</Button></>}>
      <div className="space-y-4" data-testid="finish-recap">
        {blocking && <p role="alert" className="rounded-xl bg-error-50 px-3 py-2 text-sm text-error-700 dark:bg-error-500/10 dark:text-error-300">{blocking}</p>}
        {free.length > 0 && <p className="rounded-xl bg-warning-50 px-3 py-2 text-sm text-warning-800 dark:bg-warning-500/10 dark:text-warning-300">{free.length > 1 ? `${free.length} lignes sont sans prix` : "Une ligne est sans prix"} : le client ne la paiera pas. Corrigez si ce n&apos;est pas voulu.</p>}
        {!send && !free.length && <p className="rounded-xl bg-gray-50 px-3 py-2 text-sm text-gray-700 dark:bg-white/5 dark:text-gray-300">Aucun montant à payer pour cette consultation.</p>}
        {(acts.length > 0 || meds.length > 0 || invoices.length > 0) && (
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {acts.map((x) => row(x, ""))}
            {meds.map((x) => row(x, "médicament"))}
            {invoices.map((x) => <li key={x.id} className="flex justify-between gap-3 py-2 text-sm"><span>Facture {x.code}</span><span className="tabular-nums">{formatXOF(x.due)}</span></li>)}
          </ul>
        )}
        <p className="flex items-baseline justify-between border-t border-gray-200 pt-3 dark:border-gray-800"><span className="text-sm text-gray-600 dark:text-gray-400">Total</span><strong className="text-2xl tabular-nums text-gray-900 dark:text-white">{formatXOF(total)}</strong></p>
        {outside > 0 && <p className="text-theme-xs text-gray-500">{outside} médicament(s) à acheter dans une autre pharmacie : non compté(s).</p>}
        {send && <TextField label="Message pour le comptoir (facultatif)" value={note} onChange={setNote} placeholder="Ex. : le client paie la moitié aujourd'hui" />}
      </div>
    </AppModal>
  );
}
