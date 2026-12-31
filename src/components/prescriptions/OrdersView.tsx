"use client";

import { waitNote, waitText } from "@/lib/waiting";
import PurposeChip from "@/components/pharma/PurposeChip";
import { purposeLabel } from "@/lib/pharma/purpose";
import { greetName } from "@/lib/humanText";
import { waText } from "@/lib/humanText";
import { rxDrugName } from "@/lib/services/prescriptionsService";
import { clinicSignature } from "@/lib/messageSignature";

import AppModal from "@/components/common/AppModal";
import StatusBadge from "@/components/common/StatusBadge";
import AdviceEditor, { adviceText } from "@/components/advice/AdviceEditor";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import {ruralLabel} from "@/lib/ruralOrder";
import { patientName, productName, userName } from "@/lib/calc";
import { formatDate, normalize } from "@/lib/format";
import { waNumber } from "@/lib/followup";
import { setOrderAdvice } from "@/lib/services/prescriptionsService";
import type { AdviceNote, Prescription } from "@/lib/types";
import { cn } from "@/utils";
import { useEffect, useMemo, useState } from "react";
import { OrderPrint } from "./OrderSheet";

export interface OrderGroup {
  key: string;
  code: string;
  date: string;
  lines: Prescription[];
}

/** Regroupe les lignes de prescription par ordonnance (les anciennes lignes isolées forment une ordonnance chacune). */
export function groupOrders(rows: Prescription[]): OrderGroup[] {
  const map = new Map<string, OrderGroup>();
  for (const p of rows) {
    const key = p.orderId ?? p.id;
    const g = map.get(key) ?? { key, code: p.orderCode ?? p.code, date: p.date, lines: [] };
    g.lines.push(p);
    map.set(key, g);
  }
  return [...map.values()].map((g) => ({ ...g, lines: g.lines.sort((a, b) => (a.lineNo ?? 0) - (b.lineNo ?? 0)) })).sort((a, b) => b.date.localeCompare(a.date));
}

const PERIODS = [
  { v: "", label: "Toutes" },
  { v: "7", label: "7 derniers jours" },
  { v: "30", label: "30 derniers jours" },
];

/** Accès rapide aux ordonnances établies : qui a prescrit quoi, consignes et conseils joints. */
export default function OrdersView({ q, status }: { q: string; status?: string }) {
  const { db, today } = useDemo();
  const [vet, setVet] = useState("");
  const [period, setPeriod] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const groups = useMemo(() => {
    const t = normalize(q);
    const from = period ? new Date(Date.parse(today) - (Number(period) - 1) * 86_400_000).toISOString().slice(0, 10) : "";
    return groupOrders(db.prescriptions).filter(
      (g) =>
        (!status || g.lines.some((l) => l.status === status)) &&
        (!vet || g.lines.some((l) => l.vetId === vet || l.authorId === vet)) &&
        (!from || g.date.slice(0, 10) >= from) &&
        (!t || normalize(`${g.code} ${ruralLabel(g.lines[0].rural)??patientName(db, g.lines[0].patientId)} ${g.lines.map((l) => rxDrugName(db, l)).join(" ")} ${g.lines[0].orderNote ?? ""} ${adviceText(g.lines[0].orderAdvice)}`).includes(t)),
    );
  }, [db, q, status, vet, period, today]);
  const prescribers = useMemo(() => {
    const ids = new Set(db.prescriptions.flatMap((p) => [p.vetId, p.authorId]));
    return [...ids].map((id) => ({ id, name: userName(db, id) })).sort((a, b) => a.name.localeCompare(b.name));
  }, [db]);
  const current = open ? groups.find((g) => g.key === open) ?? groupOrders(db.prescriptions).find((g) => g.key === open) : undefined;
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2 px-4">
        <select aria-label="Prescripteur" className="h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" value={vet} onChange={(e) => setVet(e.target.value)}>
          <option value="">Tous les intervenants</option>
          {prescribers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select aria-label="Période" className="h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" value={period} onChange={(e) => setPeriod(e.target.value)}>
          {PERIODS.map((p) => <option key={p.v} value={p.v}>{p.label}</option>)}
        </select>
        <span className="ms-auto self-center text-theme-xs text-gray-500">{groups.length} ordonnance(s)</span>
      </div>
      {groups.length ? (
        <ul className="divide-y divide-gray-100 border-t border-gray-100 dark:divide-gray-800 dark:border-gray-800">
          {groups.slice(0, 200).map((g) => {
            const f = g.lines[0];
            const advice = f.orderAdvice ?? [];
            return (
              <li key={g.key}>
                <button type="button" onClick={() => setOpen(g.key)} className="flex w-full flex-wrap items-start gap-x-4 gap-y-1 px-4 py-3 text-left hover:bg-gray-50 dark:hover:bg-white/3">
                  <span className="w-24 shrink-0 text-theme-sm text-gray-500">{formatDate(g.date.slice(0, 10))}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-gray-900 dark:text-white">{g.code} · {ruralLabel(f.rural)??patientName(db, f.patientId)}</span>
                    <span className="block truncate text-theme-xs text-gray-600 dark:text-gray-400">{g.lines.map((l) => rxDrugName(db, l)).join(" · ")}</span>
                  </span>
                  <span className="text-theme-xs text-gray-600 dark:text-gray-400">
                    {userName(db, f.vetId)}
                    {f.authorId !== f.vetId && <span className="text-gray-400"> · saisie {userName(db, f.authorId)}</span>}
                  </span>
                  <span className="flex items-center gap-1.5">
                    {advice.length > 0 && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">{advice.length} conseil(s)</span>}
                    <StatusBadge kind="prescription" value={worst(g.lines)} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-4 pb-4 text-sm text-gray-500">Aucune ordonnance ne correspond.</p>
      )}
      {current && <OrderReader g={current} onClose={() => setOpen(null)} />}
    </div>
  );
}

/** Statut le plus « en attente » parmi les lignes. */
export function worst(lines: Prescription[]) {
  const order = ["brouillon", "a_valider", "validee", "partiellement_delivree", "delivree", "annulee"];
  return [...lines].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status))[0].status;
}

export function OrderReader({ g, onClose }: { g: OrderGroup; onClose: () => void }) {
  const { db, run, can } = useDemo();
  const f = g.lines[0];
  const [edit, setEdit] = useState(false);
  const [advice, setAdvice] = useState<AdviceNote[]>(f.orderAdvice ?? []);
  const [print, setPrint] = useState(false);
  useEffect(() => setAdvice(f.orderAdvice ?? []), [f.orderAdvice]);
  const pt = db.patients.find((p) => p.id === f.patientId);
  const owner = db.clients.find((c) => c.id === (pt?.ownerId ?? f.clientId));
  const n = owner ? waNumber(owner.phoneCode, owner.phone) : "";
  const meds = g.lines.map((l, i) => `${i + 1}. ${rxDrugName(db, l)} : ${[l.dose, l.frequency, l.duration && `pendant ${l.duration}`].filter(Boolean).join(", ")}${l.instructions ? ` (${l.instructions})` : ""}${waitNote(db, l.productId, l.rural?.species ?? pt?.species)}`).join("\n");
  const text = `Bonjour ${greetName(owner)}, voici l'ordonnance ${g.code} du ${formatDate(g.date.slice(0, 10))} pour ${ruralLabel(f.rural)??pt?.name ?? "votre animal"} :\n\n${meds}${f.orderNote ? `\n\nConsignes : ${f.orderNote}` : ""}${(f.orderAdvice ?? []).length ? `\n\nConseils :\n${adviceText(f.orderAdvice)}` : ""}\n\n${clinicSignature(db)}`;
  const canEdit = can("prescriptions", "update") || can("prescriptions", "create");
  const consult = f.consultationId ? db.consultations.find((c) => c.id === f.consultationId) : undefined;
  return (
    <>
      <AppModal
        isOpen
        onClose={onClose}
        size="lg"
        title={`Ordonnance ${g.code}`}
        description={`${formatDate(g.date.slice(0, 10))} · ${pt?.name ?? "—"}${pt ? ` (${pt.species})` : ""} · ${owner?.name ?? "—"}`}
        footer={
          <>
            {n && !edit && <a href={`https://wa.me/${n}?text=${waText(text)}`} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-lg border border-success-300 px-3 text-sm font-medium text-success-700 hover:bg-success-50 dark:text-success-300">Envoyer par WhatsApp</a>}
            {!edit && <Button size="sm" variant="outline" onClick={() => setPrint(true)}>Imprimer</Button>}
            {edit ? (
              <>
                <Button size="sm" variant="outline" onClick={() => { setAdvice(f.orderAdvice ?? []); setEdit(false); }}>Annuler</Button>
                <Button size="sm" onClick={() => run(setOrderAdvice, { orderId: f.orderId ?? f.id, advice }).ok && setEdit(false)}>Enregistrer les conseils</Button>
              </>
            ) : (
              <Button size="sm" variant="ghost" onClick={onClose}>Fermer</Button>
            )}
          </>
        }
      >
        <dl className="mb-4 grid grid-cols-1 gap-x-6 gap-y-1 text-theme-sm sm:grid-cols-2">
          <div><dt className="inline text-gray-500">Prescrit par : </dt><dd className="inline font-medium">{userName(db, f.vetId)}</dd></div>
          <div><dt className="inline text-gray-500">Saisi par : </dt><dd className="inline">{userName(db, f.authorId)}</dd></div>
          {f.validatedById && <div><dt className="inline text-gray-500">Validé par : </dt><dd className="inline">{userName(db, f.validatedById)}</dd></div>}
          {consult && <div><dt className="inline text-gray-500">Consultation : </dt><dd className="inline">{consult.code} · {consult.reason}</dd></div>}
        </dl>
        <ol className="space-y-2">
          {g.lines.map((l, i) => {
            const delivered = l.deliveries.reduce((s, d) => s + d.qty, 0);
            return (
              <li key={l.id} className="rounded-xl border border-gray-200 p-3 dark:border-gray-800">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="font-medium text-gray-900 dark:text-white">{i + 1}. {rxDrugName(db, l)}{l.form ? ` — ${l.form}` : ""}</p>
                  <StatusBadge kind="prescription" value={l.status} />
                </div>
                <p className="text-theme-sm text-gray-700 dark:text-gray-300"><PurposeChip purpose={l.purpose} className="me-1.5" /><strong>{l.dose}</strong>{l.route ? ` · voie ${l.route}` : ""}{l.frequency ? ` · ${l.frequency}` : ""}{l.duration ? ` · pendant ${l.duration}` : ""}</p>
                <p className="text-theme-xs text-gray-500">Quantité prescrite : {l.quantity} · délivrée : {delivered}{l.deliveries.length ? ` (${l.deliveries.map((d) => `${userName(db, d.userId)} le ${formatDate(d.date.slice(0, 10))}`).join(", ")})` : ""}</p>
                {l.instructions && <p className="mt-1 whitespace-pre-line text-theme-sm text-gray-700 dark:text-gray-300">{l.instructions}</p>}
                {(() => { const w = waitText(db.products.find((x) => x.id === l.productId), l.rural?.species ?? pt?.species); return w ? <p className="mt-1 text-theme-sm font-medium text-warning-800 dark:text-warning-300">Délai d&apos;attente : {w}</p> : null; })()}
              </li>
            );
          })}
        </ol>
        {f.orderNote && <p className="mt-3 whitespace-pre-line text-theme-sm"><strong>Consignes :</strong> {f.orderNote}</p>}
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="font-medium text-gray-900 dark:text-white">Conseils joints</p>
            {canEdit && !edit && <Button size="xs" variant="outline" onClick={() => setEdit(true)}>{(f.orderAdvice ?? []).length ? "Modifier les conseils" : "Ajouter des conseils"}</Button>}
          </div>
          <div className={cn(!edit && !(f.orderAdvice ?? []).length && "hidden")}>
            <AdviceEditor value={edit ? advice : f.orderAdvice ?? []} onChange={setAdvice} species={pt?.species} readOnly={!edit} />
          </div>
          {!edit && !(f.orderAdvice ?? []).length && <p className="text-theme-sm text-gray-500">Aucun conseil joint.</p>}
        </div>
      </AppModal>
      <OrderPrint lines={print ? g.lines : null} onClose={() => setPrint(false)} />
    </>
  );
}

/**
 * Ordonnances d'un animal ou d'une consultation, une ligne par ordonnance : on la déplie pour voir les médicaments,
 * les consignes et les conseils, puis on l'imprime ou l'envoie au propriétaire avec ses conseils.
 */
export function OrderGroupsList({ rows, emptyText = "Aucune ordonnance.", openFirst }: { rows: Prescription[]; emptyText?: string; openFirst?: boolean }) {
  const { db } = useDemo();
  const groups = useMemo(() => groupOrders(rows.filter((r) => r.status !== "annulee")), [rows]);
  const [unfolded, setUnfolded] = useState<string | null>(openFirst ? groups[0]?.key ?? null : null);
  const [reader, setReader] = useState<string | null>(null);
  const [print, setPrint] = useState<Prescription[] | null>(null);
  if (!groups.length) return <p className="text-sm text-gray-500">{emptyText}</p>;
  const current = reader ? groups.find((g) => g.key === reader) : undefined;
  return (
    <div data-testid="order-groups">
      <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-200 dark:divide-gray-800 dark:border-gray-800">
        {groups.map((g) => {
          const f = g.lines[0]!;
          const isOpen = unfolded === g.key;
          const pt = db.patients.find((p) => p.id === f.patientId);
          const owner = db.clients.find((c) => c.id === (pt?.ownerId ?? f.clientId));
          const n = owner ? waNumber(owner.phoneCode, owner.phone) : "";
          const meds = g.lines.map((l, i) => `${i + 1}. ${rxDrugName(db, l)} : ${[l.dose, l.frequency, l.duration && `pendant ${l.duration}`].filter(Boolean).join(", ")}${l.instructions ? ` (${l.instructions})` : ""}${waitNote(db, l.productId, l.rural?.species ?? pt?.species)}`).join("\n");
          const text = `Bonjour ${greetName(owner)}, voici l'ordonnance de ${ruralLabel(f.rural)??pt?.name ?? "votre animal"} du ${formatDate(g.date.slice(0, 10))} :\n\n${meds}${f.orderNote ? `\n\nConsignes : ${f.orderNote}` : ""}${(f.orderAdvice ?? []).length ? `\n\nNos conseils :\n${adviceText(f.orderAdvice)}` : ""}\n\n${clinicSignature(db, userName(db, f.vetId))}`;
          return (
            <li key={g.key}>
              <button type="button" aria-expanded={isOpen} onClick={() => setUnfolded(isOpen ? null : g.key)} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-left hover:bg-gray-50 dark:hover:bg-white/3">
                <span className={cn("text-gray-400 transition-transform", isOpen && "rotate-90")} aria-hidden>›</span>
                <span className="w-20 shrink-0 text-theme-sm text-gray-500">{formatDate(g.date.slice(0, 10))}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-gray-900 dark:text-white">Ordonnance {g.code} · {g.lines.length} produit{g.lines.length > 1 ? "s" : ""}</span>
                  {!isOpen && <span className="block truncate text-theme-xs text-gray-600 dark:text-gray-400">{g.lines.map((l) => rxDrugName(db, l)).join(" · ")}</span>}
                </span>
                {(f.orderAdvice ?? []).length > 0 && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">{f.orderAdvice!.length} conseil(s)</span>}
                <StatusBadge kind="prescription" value={worst(g.lines)} />
              </button>
              {isOpen && (
                <div className="space-y-3 border-t border-gray-100 bg-gray-50/60 px-4 py-3 dark:border-gray-800 dark:bg-white/2">
                  <ol className="space-y-1.5">
                    {g.lines.map((l, i) => (
                      <li key={l.id} className="text-theme-sm">
                        <span className="font-medium text-gray-900 dark:text-white">{i + 1}. {rxDrugName(db, l)}</span>
                        {l.external && <span className="ms-2 rounded border border-gray-400 px-1 text-[10px]">à acheter en pharmacie</span>}
                        <span className="block text-gray-700 dark:text-gray-300">{[l.purpose && purposeLabel(l.purpose), l.dose, l.route && `voie ${l.route}`, l.frequency, l.duration && `pendant ${l.duration}`].filter(Boolean).join(" · ")} · quantité {l.quantity}</span>
                        {l.instructions && <span className="block text-theme-xs text-gray-600 dark:text-gray-400">{l.instructions}</span>}
                        {(() => { const w = waitText(db.products.find((x) => x.id === l.productId), l.rural?.species ?? pt?.species); return w ? <span className="block text-theme-xs font-medium text-warning-800 dark:text-warning-300">Délai d&apos;attente : {w}</span> : null; })()}
                      </li>
                    ))}
                  </ol>
                  {f.orderNote && <p className="text-theme-sm"><strong>Consignes :</strong> {f.orderNote}</p>}
                  {(f.orderAdvice ?? []).length > 0 && (
                    <div className="text-theme-sm">
                      <p className="font-medium">Conseils donnés</p>
                      <p className="whitespace-pre-line text-gray-700 dark:text-gray-300">{adviceText(f.orderAdvice)}</p>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button size="xs" variant="accent" onClick={() => setPrint(g.lines)}>Imprimer pour le client</Button>
                    {n && <a href={`https://wa.me/${n}?text=${waText(text)}`} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center rounded-xl border border-success-300 px-3 text-theme-xs font-medium text-success-700 hover:bg-success-50 dark:text-success-300">Envoyer avec les conseils (WhatsApp)</a>}
                    <Button size="xs" variant="outline" onClick={() => setReader(g.key)}>Conseils, délivrance, détail</Button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {current && <OrderReader g={current} onClose={() => setReader(null)} />}
      <OrderPrint lines={print} onClose={() => setPrint(null)} />
    </div>
  );
}
