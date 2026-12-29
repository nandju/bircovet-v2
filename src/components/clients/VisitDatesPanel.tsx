"use client";

import SearchInput from "@/components/common/SearchInput";
import { NumberField } from "@/components/form/Field";
import Select from "@/components/form/Select";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { clientName, patientName, userName } from "@/lib/calc";
import { addDays, daysBetween, formatDate, normalize } from "@/lib/format";
import { fixVisitDates, visitsToDate, visitVaccines } from "@/lib/services/legacyService";
import { useMemo, useState } from "react";

const PAGE = 30;

/** v132 : remettre les vraies dates à la suite, sans ouvrir chaque dossier. */
export default function VisitDatesPanel() {
  const { db, run, today } = useDemo();
  const [show, setShow] = useState("verifier");
  const [who, setWho] = useState("");
  const [q, setQ] = useState("");
  const [max, setMax] = useState(PAGE);
  const [dates, setDates] = useState<Record<string, string>>({});
  /** Lignes avec un reliquat : montant facturé et reste dû. */
  const [owed, setOwed] = useState<Record<string, { amount: number; rest: number }>>({});
  const check = useMemo(() => visitsToDate(db), [db]);
  const source = show === "verifier" ? check : show === "avant" ? db.consultations.filter((c) => c.legacy) : db.consultations;
  const t = normalize(q);
  const rows = source.filter((c) => (!who || c.authorId === who) && (!t || normalize(`${c.code} ${c.reason} ${patientName(db, c.patientId)} ${clientName(db, c.clientId)}`).includes(t))).sort((a, b) => b.date.localeCompare(a.date));
  const authors = [...new Set(source.map((c) => c.authorId))].map((id) => ({ value: id, label: userName(db, id) }));
  const filled = Object.entries(dates).filter(([id, x]) => /^\d{4}-\d{2}-\d{2}$/.test(x) && x < today && db.consultations.some((c) => c.id === id));
  const save = () => { if (run(fixVisitDates, { items: filled.map(([id, date]) => ({ id, date, ...(owed[id] ?? {}) })) }).ok) { setDates({}); setOwed({}); } };
  const bad = filled.some(([id]) => owed[id] && !(owed[id].rest > 0 && owed[id].amount >= owed[id].rest));
  return (
    <div className="space-y-4" data-testid="visit-dates">
      <p className="rounded-2xl border border-blue-light-200 bg-blue-light-50 px-4 py-3 text-theme-sm text-blue-light-800 dark:border-blue-light-500/30 dark:bg-blue-light-500/10 dark:text-blue-light-300">Mettez la vraie date de chaque visite, puis enregistrez. La visite est notée « avant Cliva », donc déjà facturée et encaissée, sauf si vous indiquez un reliquat ; le carnet, les rappels, le poids et l&apos;ordonnance prennent la bonne date.</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <SearchInput value={q} onChange={setQ} placeholder="Code, motif, animal, client…" className="min-w-0 flex-1" />
        <div className="sm:w-64"><Select value={show} onChange={(x) => { setShow(x || "verifier"); setMax(PAGE); }} options={[{ value: "verifier", label: `À vérifier (${check.length})` }, { value: "avant", label: "Toutes celles d'avant Cliva" }, { value: "tout", label: "Toutes les consultations" }]} /></div>
        <div className="sm:w-56"><Select value={who} onChange={setWho} options={authors} placeholder="Saisies par : tous" allowEmpty /></div>
      </div>
      {!rows.length && <p className="rounded-2xl border border-gray-200 p-6 text-center text-sm text-gray-600 dark:border-gray-800 dark:text-gray-400">{show === "verifier" ? "Aucune date à vérifier." : "Aucune visite."}</p>}
      <ul className="space-y-2">
        {rows.slice(0, max).map((c) => {
          const day = c.date.slice(0, 10), x = dates[c.id] ?? "";
          const inv = !c.legacy && c.invoiceId ? db.invoices.find((i) => i.id === c.invoiceId) : undefined;
          const locked = !!inv && !["brouillon", "a_valider"].includes(inv.status);
          const vax = x && x < today ? visitVaccines(db, c).filter((v) => v.nextDue) : [];
          const suggested = c.legacy?.date && c.legacy.date !== day ? c.legacy.date : "";
          return (
            <li key={c.id} className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-3 sm:flex-row sm:items-center dark:border-gray-800 dark:bg-white/[0.03]">
              <div className="min-w-0 flex-1 text-sm">
                <p><Link href={`/consultations/${c.id}`} className="font-medium text-gray-900 hover:underline dark:text-white">{patientName(db, c.patientId)}</Link> <span className="text-gray-600 dark:text-gray-400">· {clientName(db, c.clientId)}</span></p>
                <p className="text-gray-700 dark:text-gray-300">{c.reason}</p>
                <p className="text-theme-xs text-gray-500">{c.code} · datée du {formatDate(c.date)} · saisie par {userName(db, c.authorId)}{c.legacy ? "" : " · pas encore notée avant Cliva"}</p>
                {x && !locked && !c.legacy?.receivableId && (owed[c.id] ? (
                  <div className="mt-2 flex flex-wrap items-end gap-2">
                    <div className="w-36"><NumberField label="Facturé" suffix="F" value={owed[c.id]!.amount} min={0} onChange={(v) => setOwed({ ...owed, [c.id]: { ...owed[c.id]!, amount: v } })} /></div>
                    <div className="w-36"><NumberField label="Reste dû" suffix="F" value={owed[c.id]!.rest} min={0} onChange={(v) => setOwed({ ...owed, [c.id]: { ...owed[c.id]!, rest: v } })} /></div>
                    <Button size="xs" variant="ghost" onClick={() => { const n = { ...owed }; delete n[c.id]; setOwed(n); }}>Tout encaissé</Button>
                  </div>
                ) : <p className="mt-1 text-theme-xs text-gray-600 dark:text-gray-400">Déjà facturée et encaissée. <button type="button" className="font-medium text-brand-600 underline dark:text-brand-300" onClick={() => setOwed({ ...owed, [c.id]: { amount: c.legacy?.amount ?? c.acts.reduce((s, a) => s + a.qty * a.unitPrice, 0), rest: NaN } })}>Il reste un reliquat</button></p>)}
                {vax.map((v) => <p key={v.id} className="text-theme-xs text-brand-600 dark:text-brand-300">Rappel {v.name} : {formatDate(addDays(v.nextDue!, daysBetween(day, x)))}</p>)}
              </div>
              {locked ? <Link href={`/facturation/factures/${inv!.id}`} className="text-sm font-medium text-brand-600 underline">Facture {inv!.code} : la classer d&apos;abord</Link> : (
                <div className="flex flex-wrap items-center gap-2">
                  <input type="date" max={addDays(today, -1)} aria-label={`Vraie date : ${c.code}`} value={x} onChange={(e) => setDates({ ...dates, [c.id]: e.target.value })} className="h-11 rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:text-white/90" />
                  {suggested && !x && <Button size="xs" variant="outline" onClick={() => setDates({ ...dates, [c.id]: suggested })}>Mettre le {formatDate(suggested)}</Button>}
                  {!suggested && c.legacy && !c.realDate && day < today && !x && <Button size="xs" variant="ghost" onClick={() => run(fixVisitDates, { items: [{ id: c.id, date: day }] })}>Date correcte</Button>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {rows.length > max && <Button size="sm" variant="outline" onClick={() => setMax(max + PAGE)}>Voir plus ({rows.length - max})</Button>}
      {filled.length > 0 && (
        <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 me-16 flex justify-end rounded-2xl border border-gray-200 bg-white p-2 shadow-theme-lg md:bottom-4 md:ms-auto md:me-20 md:w-fit dark:border-gray-800 dark:bg-gray-900">
          {bad && <span className="self-center pe-2 text-theme-xs text-error-600">Reliquat à vérifier</span>}<Button size="sm" onClick={save} disabled={bad}>Enregistrer {filled.length} date{filled.length > 1 ? "s" : ""}</Button>
        </div>
      )}
    </div>
  );
}
