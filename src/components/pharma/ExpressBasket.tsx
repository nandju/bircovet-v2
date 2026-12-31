"use client";

import { waitText } from "@/lib/waiting";
import Panel from "@/components/common/Panel";
import { NumberField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { productStock } from "@/lib/calc";
import { frequent } from "@/lib/express";
import { formatXOF, normalize, uid } from "@/lib/format";
import { unitPriceFor } from "@/lib/packPrice";
import { doseSentence } from "@/lib/pharma/instantDose";
import { patientProfile, tariffPrice } from "@/lib/tariffs";
import type { Product } from "@/lib/types";
import { cn } from "@/utils";
import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import DoseQuick from "./DoseQuick";

export type Row = { id: string; kind: "acte" | "produit"; refId?: string; label: string; qty: number; price: number; floor?: number; /** Sur l'ordonnance : posologie, quantité prescrite, consignes du produit. */ onRx?: boolean; dose: string; prescribed?: number; note?: string };
export type Outside = { id: string; name: string; dose: string; qty: number; note: string };
/** Un médicament va d'office sur l'ordonnance ; un aliment, un vaccin ou du matériel, non. */
const isMedicine = (p: Product) => !p.nutrition && !/aliment|cmv|croquette|nutrition|vaccin|consommable|mat[ée]riel|accessoire|hygi[èe]ne|litière|equipement|équipement/i.test(`${p.category} ${p.subCategory ?? ""}`);
const h3 = "text-base font-semibold text-gray-900 dark:text-white";
const quick = "min-h-11 rounded-xl border border-gray-300 px-3 text-start text-sm font-medium text-gray-800 hover:border-brand-500 dark:border-gray-700 dark:text-gray-200";

/** Lignes d'ordonnance d'une vente : médicaments vendus et cochés, puis ceux à acheter ailleurs. */
export const rxOf = (rows: Row[], outside: Outside[]) => [
  ...rows.filter((r) => r.kind === "produit" && r.onRx).map((r) => ({ productId: r.refId!, dose: r.dose, note: r.note, quantity: Math.max(r.prescribed ?? r.qty, r.qty), taken: r.qty })),
  ...outside.filter((o) => o.name.trim()).map((o) => ({ productId: "", molecule: o.name, dose: o.dose, note: o.note, quantity: o.qty, taken: 0 })),
];

/** Actes et produits d'une vente express : boutons courants, recherche, quantités, posologie. */
export function ExpressBasket({ rows, setRows, vet, profile, patientId, species, weight, onKg, heads, rural, title = "2. Actes et produits" }: { heads?: number; /** À la ferme : seulement ce qui a déjà été facturé en élevage. */ rural?: boolean; rows: Row[]; setRows: Dispatch<SetStateAction<Row[]>>; vet: boolean; profile: ReturnType<typeof patientProfile>; patientId?: string; species?: string; weight?: number; onKg: (kg: number) => void; title?: string }) {
  const { db, today, establishment } = useDemo();
  const [q, setQ] = useState("");
  const stock = (id: string) => (establishment ? productStock(db, id, establishment.id, today) : 0);
  const topActs = useMemo(() => frequent(db, "acte", 8, rural), [db, rural]);
  const topProducts = useMemo(() => frequent(db, "produit", 6, rural), [db, rural]);
  const addAct = (id: string) => {
    const t = db.tariffs?.find((x) => x.id === id);
    if (!t) return;
    const { price, floor, variant } = tariffPrice(t, profile);
    setRows((l) => (l.some((x) => x.refId === id) ? l.map((x) => (x.refId === id ? { ...x, qty: x.qty + 1 } : x)) : [...l, { id: uid("xr"), kind: "acte", refId: id, label: t.name + (variant ? ` · ${variant.label}` : ""), qty: 1, price, floor, dose: "" }]));
    setQ("");
  };
  const addProduct = (id: string) => {
    const p = db.products.find((x) => x.id === id);
    if (!p) return;
    setRows((l) => (l.some((x) => x.refId === id) ? l.map((x) => (x.refId === id ? { ...x, qty: x.qty + 1, price: unitPriceFor(p, x.qty + 1) } : x)) : [...l, { id: uid("xr"), kind: "produit", refId: id, label: p.brandName ?? p.name, qty: 1, price: unitPriceFor(p, 1), dose: "", onRx: vet && isMedicine(p) }]));
    setQ("");
  };
  const patch = (id: string, p: Partial<Row>) => setRows((l) => l.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const n = normalize(q.trim());
  const hits = n.length < 2 ? [] : [
    ...(db.tariffs ?? []).filter((t) => t.status === "actif" && normalize(`${t.name} ${t.code}`).includes(n)).slice(0, 6).map((t) => ({ id: t.id, label: t.name, sub: `Acte · ${formatXOF(tariffPrice(t, profile).price)}`, add: () => addAct(t.id), off: false })),
    ...db.products.filter((p) => p.status === "actif" && !p.deleted && p.salePrice > 0 && normalize(`${p.name} ${p.brandName ?? ""} ${p.activeIngredient ?? ""} ${p.code}`).includes(n)).slice(0, 8).map((p) => { const s = stock(p.id); return { id: p.id, label: p.brandName ?? p.name, sub: `Produit · ${formatXOF(p.salePrice)} · ${s > 0 ? `${s} en stock` : "rupture"}`, add: () => addProduct(p.id), off: s <= 0 }; }),
  ];
  return (
          <Panel>
            <section aria-label="Actes et produits" className="space-y-3 p-4 sm:p-5">
              <h3 className={h3}>{title}</h3>
              <div className="relative">
                <input aria-label="Chercher un acte ou un produit" value={q} onChange={(x) => setQ(x.target.value)} placeholder="Chercher un acte ou un produit" className="h-12 w-full rounded-xl border border-gray-300 bg-transparent px-4 text-base text-gray-900 dark:border-gray-700 dark:text-white" />
                {n.length >= 2 && (
                  <ul data-testid="express-hits" className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-xl border border-gray-200 bg-white p-1 shadow-theme-lg dark:border-gray-800 dark:bg-gray-900">
                    {hits.map((x) => <li key={x.id}><button type="button" disabled={x.off} onClick={x.add} className="flex min-h-11 w-full flex-wrap items-center justify-between gap-x-3 rounded-lg px-3 py-1.5 text-start text-sm hover:bg-gray-50 disabled:opacity-50 dark:hover:bg-white/5"><span className="font-medium">{x.label}</span><span className="text-theme-xs text-gray-600 dark:text-gray-400">{x.sub}</span></button></li>)}
                    <li><button type="button" className="min-h-11 w-full rounded-lg px-3 text-start text-sm font-medium text-brand-600 hover:bg-gray-50 dark:hover:bg-white/5" onClick={() => { setRows([...rows, { id: uid("xr"), kind: "acte", label: q.trim(), qty: 1, price: NaN, dose: "" }]); setQ(""); }}>Ajouter « {q.trim()} » comme acte libre</button></li>
                  </ul>
                )}
              </div>
              {topActs.length > 0 && <div><p className="mb-1.5 text-theme-xs text-gray-600 dark:text-gray-400">Actes courants</p><div className="flex flex-wrap gap-2">{topActs.map((id) => { const t = db.tariffs!.find((x) => x.id === id)!; return <button key={id} type="button" className={quick} onClick={() => addAct(id)}>{t.name}</button>; })}</div></div>}
              {topProducts.length > 0 && <div><p className="mb-1.5 text-theme-xs text-gray-600 dark:text-gray-400">Produits courants</p><div className="flex flex-wrap gap-2">{topProducts.map((id) => { const p = db.products.find((x) => x.id === id)!; return <button key={id} type="button" className={cn(quick, "disabled:opacity-50")} disabled={stock(id) <= 0} onClick={() => addProduct(id)}>{p.brandName ?? p.name}</button>; })}</div></div>}
              {rows.length > 0 && (
                <ul className="divide-y divide-gray-100 dark:divide-gray-800" data-testid="express-lines">
                  {rows.map((r) => (
                    <li key={r.id} className="space-y-2 py-3">
                      <div className="flex items-start justify-between gap-2"><p className="text-sm font-medium text-gray-900 dark:text-white">{r.label}<span className="ms-2 text-theme-xs font-normal text-gray-500">{r.kind === "acte" ? "acte" : "produit"}</span></p><button type="button" className="min-h-9 px-2 text-theme-sm text-gray-600 hover:text-error-700 dark:text-gray-400" onClick={() => setRows(rows.filter((x) => x.id !== r.id))}>Retirer</button></div>
                      <div className="flex flex-wrap items-end gap-3">
                        <div className="flex items-center gap-1" role="group" aria-label={`Quantité : ${r.label}`}>
                          <button type="button" aria-label="Moins" className="size-11 rounded-xl border border-gray-300 text-lg disabled:opacity-40 dark:border-gray-700" disabled={r.qty <= 1} onClick={() => patch(r.id, { qty: r.qty - 1 })}>−</button>
                          <strong className="w-10 text-center text-base tabular-nums">{r.qty}</strong>
                          <button type="button" aria-label="Plus" className="size-11 rounded-xl border border-gray-300 text-lg dark:border-gray-700" onClick={() => patch(r.id, { qty: r.qty + 1 })}>+</button>
                        </div>
                        <div className="w-40"><NumberField label="Prix" suffix="FCFA" min={0} step={100} value={r.price} onChange={(price) => patch(r.id, { price })} /></div>
                        <strong className="ms-auto self-center text-base tabular-nums">{formatXOF(r.qty * (r.price || 0))}</strong>
                      </div>
                      {r.kind === "produit" && (() => { const t = waitText(db.products.find((p) => p.id === r.refId), species); return t ? <p className="text-theme-xs font-medium text-warning-800 dark:text-warning-300">Délai d&apos;attente : {t}</p> : null; })()}
                      {vet && r.kind === "produit" && <label className="flex min-h-11 w-fit items-center gap-2 text-sm font-medium text-gray-800 dark:text-gray-200"><input type="checkbox" className="size-5 accent-brand-500" checked={!!r.onRx} onChange={(x) => patch(r.id, { onRx: x.target.checked })} />Sur l&apos;ordonnance</label>}
                      {vet && r.kind === "produit" && r.onRx && (
                        <div className="grid gap-3 rounded-xl bg-gray-50 p-3 sm:grid-cols-[minmax(0,1fr)_9rem] dark:bg-white/5">
                          <DoseQuick productId={r.refId} patientId={patientId} species={species} kg={weight} onKg={onKg} heads={heads} onApply={(d) => patch(r.id, { dose: doseSentence(d), ...(d.water?.packs && d.water.packs > r.qty ? { prescribed: d.water.packs } : {}) })} />
                          <TextField label="Posologie" value={r.dose} onChange={(dose) => patch(r.id, { dose })} placeholder="Ex. : 1 comprimé matin et soir, 5 jours" />
                          <NumberField label="Quantité prescrite" min={r.qty} value={r.prescribed ?? r.qty} onChange={(prescribed) => patch(r.id, { prescribed })} hint={(r.prescribed ?? r.qty) > r.qty ? `Emporte ${r.qty} aujourd'hui` : undefined} />
                          <TextField className="sm:col-span-2" label="Consignes pour ce produit (facultatif)" value={r.note ?? ""} onChange={(note) => patch(r.id, { note })} placeholder="Ex. : à donner pendant le repas" />
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-theme-xs text-gray-600 dark:text-gray-400">Produits : seulement ce que le client emporte. Le stock sort tout de suite.</p>
            </section>
          </Panel>
  );
}

/** L'ordonnance telle qu'elle sera imprimée, et ce qu'on y ajoute. */
export function ExpressRxPanel({ rows, setRows, outside, setOutside, note, setNote, title = "3. Ordonnance" }: { rows: Row[]; setRows: Dispatch<SetStateAction<Row[]>>; outside: Outside[]; setOutside: (x: Outside[]) => void; note: string; setNote: (x: string) => void; title?: string }) {
  const rxRows = rows.filter((r) => r.kind === "produit" && r.onRx);
  const rx = rxOf(rows, outside);
  return (
            <Panel>
              <section aria-label="Ordonnance" className="space-y-3 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className={h3}>{title}{rx.length ? ` (${rx.length})` : ""}</h3>
                  {rxRows.length + outside.length > 0 && <Button size="sm" variant="ghost" onClick={() => { setOutside([]); setRows((l) => l.map((r) => ({ ...r, onRx: false }))); }}>Sans ordonnance</Button>}
                </div>
                {rxRows.length > 0 ? (
                  <ol data-testid="express-rx" className="list-decimal space-y-1 ps-5 text-sm text-gray-900 dark:text-white">
                    {rxRows.map((r) => <li key={r.id}><span className="font-medium">{r.label}</span><span className={r.dose.trim() ? "block text-gray-700 dark:text-gray-300" : "block text-warning-800 dark:text-warning-300"}>{r.dose.trim() || "Posologie à écrire, sous le produit"}{r.note?.trim() ? ` · ${r.note.trim()}` : ""}</span></li>)}
                  </ol>
                ) : <p className="text-theme-sm text-gray-600 dark:text-gray-400">Les médicaments vendus viennent ici tout seuls. Décochez « Sur l&apos;ordonnance » pour ceux que vous ne voulez pas.</p>}
                    {outside.map((o) => (
                      <div key={o.id} data-testid="express-outside" className="grid items-end gap-3 rounded-xl bg-gray-50 p-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_6rem] dark:bg-white/5">
                        <TextField label="Médicament" value={o.name} onChange={(name) => setOutside(outside.map((x) => (x.id === o.id ? { ...x, name } : x)))} />
                        <TextField label="Posologie" value={o.dose} onChange={(dose) => setOutside(outside.map((x) => (x.id === o.id ? { ...x, dose } : x)))} />
                        <NumberField label="Quantité" min={1} value={o.qty} onChange={(qty) => setOutside(outside.map((x) => (x.id === o.id ? { ...x, qty } : x)))} />
                        <TextField className="sm:col-span-2" label="Consignes (facultatif)" value={o.note} onChange={(note) => setOutside(outside.map((x) => (x.id === o.id ? { ...x, note } : x)))} />
                        <Button size="sm" variant="ghost" onClick={() => setOutside(outside.filter((x) => x.id !== o.id))}>Retirer</Button>
                      </div>
                    ))}
                    <Button size="sm" variant="outline" onClick={() => setOutside([...outside, { id: uid("xo"), name: "", dose: "", qty: 1, note: "" }])}>Ajouter un médicament à acheter ailleurs</Button>
                    {rx.length > 0 && <TextAreaField label="Consignes générales (facultatif)" rows={2} value={note} onChange={setNote} placeholder="Ex. : revenir dans 5 jours, garder au calme" />}
              </section>
            </Panel>
  );
}
