"use client";

import Panel from "@/components/common/Panel";
import { NumberField, TextField } from "@/components/form/Field";
import DoseQuick from "@/components/pharma/DoseQuick";
import { PrintFrame, PrintHeader } from "@/components/print/PrintSheet";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { clinicStock, injectionPrice } from "@/lib/clinicUse";
import { patientName, productStock, userName } from "@/lib/calc";
import { waNumber } from "@/lib/followup";
import { addDays, formatDate, formatDateTime, formatXOF, normalize } from "@/lib/format";
import { waText } from "@/lib/humanText";
import { signed } from "@/lib/messageSignature";
import { doseSentence, type InstantDose } from "@/lib/pharma/instantDose";
import { baseRole } from "@/lib/permissions";
import { addStayItems, copyStayDay, doStayItem, editStayItem, type StayItemInput } from "@/lib/services/hospitalizationsService";
import { stayAccount, stayDayText } from "@/lib/stay";
import { patientProfile, tariffPrice } from "@/lib/tariffs";
import type { Hospitalization } from "@/lib/types";
import { useState } from "react";
import StayPayModal from "./StayPayModal";

type Pick = { kind: StayItemInput["kind"]; refId?: string; label: string; price: number };
const card = "rounded-xl border border-gray-200 p-3 dark:border-gray-800";
const sameUnit = (a: string, b: string) => a.trim().toLowerCase().replace(/s$/, "") === b.trim().toLowerCase().replace(/s$/, "");

/** Séjour jour par jour : soins prévus et faits avec leur prix, préfacture à envoyer, encaissement. */
export default function StayDay({ h }: { h: Hospitalization }) {
  const { db, run, today, user, can, establishment } = useDemo();
  const [date, setDate] = useState(h.dischargedAt?.slice(0, 10) ?? today);
  const [q, setQ] = useState("");
  const [pick, setPick] = useState<Pick | null>(null);
  const [qty, setQty] = useState(1);
  const [use, setUse] = useState(NaN);
  const [whole, setWhole] = useState(false);
  const [price, setPrice] = useState(NaN);
  const [dose, setDose] = useState("");
  const [pay, setPay] = useState(false);
  const [print, setPrint] = useState(false);

  const a = stayAccount(db, h, today), pet = db.patients.find((p) => p.id === h.patientId), client = db.clients.find((c) => c.id === h.clientId);
  const start = h.admittedAt.slice(0, 10), open = h.status === "en_cours";
  const carer = ["dg", "vet", "assistant"].includes(baseRole(user?.roleId) ?? "") && can("hospitalisation", "update");
  const items = (h.dayItems ?? []).filter((x) => x.date === date);
  const planned = items.filter((x) => !x.doneAt);
  const byAct = new Map((h.dayItems ?? []).filter((x) => x.careActId).map((x) => [x.careActId!, x]));
  const done = h.careActs.filter((c) => c.date.slice(0, 10) === date);
  const yesterday = addDays(date, -1), canCopy = open && carer && date >= today && (h.dayItems ?? []).some((x) => x.date === yesterday);
  const text = stayDayText(db, a, today);
  const wa = client?.phone ? `https://wa.me/${waNumber(client.phoneCode, client.phone)}?text=${waText(signed(db, text))}` : "";
  const billed = (id?: string) => db.invoices.find((i) => i.id === id)?.code;

  const profile = pet ? patientProfile(db, pet) : {};
  const n = normalize(q.trim());
  const hits: (Pick & { sub: string; off?: boolean })[] = n.length < 2 ? [] : [
    ...(db.tariffs ?? []).filter((t) => t.status === "actif" && normalize(`${t.name} ${t.code}`).includes(n)).slice(0, 6).map((t) => { const p = tariffPrice(t, profile).price; return { kind: "acte" as const, refId: t.id, label: t.name, price: p, sub: `Acte · ${formatXOF(p)}` }; }),
    ...db.products.filter((p) => p.status === "actif" && !p.deleted && normalize(`${p.name} ${p.brandName ?? ""} ${p.activeIngredient ?? ""} ${p.code}`).includes(n)).slice(0, 8).map((p) => {
      const ok = establishment ? (p.clinicUse ? clinicStock(db, p, establishment.id, today).available : productStock(db, p.id, establishment.id, today)) : 0;
      return { kind: "produit" as const, refId: p.id, label: p.brandName ?? p.name, price: p.clinicUse ? injectionPrice(p.clinicUse, pet?.species, p.clinicUse.defaultQty ?? 1) : p.salePrice, sub: `Produit · ${ok > 0 ? (p.clinicUse ? "usage en clinique" : `${ok} en stock`) : "rupture"}`, off: ok <= 0 };
    }),
  ];
  const product = pick?.kind === "produit" ? db.products.find((p) => p.id === pick.refId) : undefined;
  const cu = product?.clinicUse && !whole ? product.clinicUse : undefined;
  const choose = (x: Pick) => { const p = db.products.find((y) => y.id === x.refId); setPick(x); setQ(""); setQty(1); setDose(""); setWhole(false); setUse(p?.clinicUse?.defaultQty ?? NaN); setPrice(x.kind === "libre" ? NaN : x.price); };
  const unit = cu ? injectionPrice(cu, pet?.species, use) : pick?.kind === "libre" ? price : product ? product.salePrice : pick?.price ?? 0;
  const total = (cu ? 1 : qty) * (unit || 0);
  const ready = !!pick && (cu ? use > 0 : qty >= 1) && (pick.kind !== "libre" || price >= 0);
  const take = (d: InstantDose) => { setDose(doseSentence(d)); if (cu && d.qty > 0 && sameUnit(cu.unit, d.unit)) setUse(d.qty); };
  const add = (isDone: boolean) => {
    if (!pick) return;
    if (run(addStayItems, { id: h.id, date, done: isDone, items: [{ kind: pick.kind, refId: pick.refId, label: pick.label, qty: cu ? 1 : qty, unitPrice: price, use: cu ? use : undefined, dose }] }, { silent: true }).ok) setPick(null);
  };

  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_23rem] xl:gap-6" data-testid="stay-day">
      <Panel>
        <section aria-label="Soins de la journée" className="space-y-4 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <Button size="sm" variant="outline" disabled={date <= start} onClick={() => setDate(yesterday)}>Jour d&apos;avant</Button>
            <p className="text-center text-base font-semibold text-gray-900 dark:text-white">{date === today ? "Aujourd'hui" : formatDate(date)}<span className="block text-theme-xs font-normal text-gray-600 dark:text-gray-400">{formatDate(date)} · hospitalisation {formatXOF(h.dailyRate)}</span></p>
            <Button size="sm" variant="outline" disabled={!open || date >= addDays(today, 7)} onClick={() => setDate(addDays(date, 1))}>Jour d&apos;après</Button>
          </div>

          {open && carer && date >= today && (
            <div className="space-y-3">
              {!pick ? (
                <div className="relative">
                  <input aria-label="Ajouter un soin ou un produit" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ajouter un soin ou un produit" className="h-12 w-full rounded-xl border border-gray-300 bg-transparent px-4 text-base text-gray-900 dark:border-gray-700 dark:text-white" />
                  {n.length >= 2 && (
                    <ul data-testid="stay-hits" className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-xl border border-gray-200 bg-white p-1 shadow-theme-lg dark:border-gray-800 dark:bg-gray-900">
                      {hits.map((x) => <li key={x.refId}><button type="button" disabled={x.off} onClick={() => choose(x)} className="flex min-h-11 w-full flex-wrap items-center justify-between gap-x-3 rounded-lg px-3 py-1.5 text-start text-sm hover:bg-gray-50 disabled:opacity-50 dark:hover:bg-white/5"><span className="font-medium">{x.label}</span><span className="text-theme-xs text-gray-600 dark:text-gray-400">{x.sub}</span></button></li>)}
                      <li><button type="button" onClick={() => choose({ kind: "libre", label: q.trim(), price: 0 })} className="min-h-11 w-full rounded-lg px-3 text-start text-sm font-medium text-brand-600 hover:bg-gray-50 dark:hover:bg-white/5">Ajouter « {q.trim()} » avec mon prix</button></li>
                    </ul>
                  )}
                </div>
              ) : (
                <div className={`${card} space-y-3`} data-testid="stay-add">
                  <div className="flex items-start justify-between gap-2"><p className="font-medium text-gray-900 dark:text-white">{pick.label}</p><button type="button" onClick={() => setPick(null)} className="min-h-9 px-2 text-theme-sm text-gray-600 hover:underline dark:text-gray-400">Changer</button></div>
                  {product && <DoseQuick productId={product.id} patientId={h.patientId} onApply={take} />}
                  <div className="flex flex-wrap items-end gap-3">
                    {cu ? <div className="w-32"><NumberField label={`Dose (${cu.unit})`} min={0} step={0.1} value={use} onChange={setUse} /></div>
                      : <div className="w-32"><NumberField label={product ? `Quantité (${(product.saleUnit || "unité").toLowerCase()})` : "Quantité"} min={1} value={qty} onChange={setQty} /></div>}
                    {pick.kind === "libre" && <div className="w-40"><NumberField label="Prix" suffix="FCFA" min={0} step={500} value={price} onChange={setPrice} /></div>}
                    {product && <div className="min-w-0 flex-1 basis-56"><TextField label="Posologie" value={dose} onChange={setDose} placeholder="Ex. : 0,5 mL SC matin et soir" /></div>}
                  </div>
                  {product && !product.clinicUse && <p className="text-theme-xs text-gray-600 dark:text-gray-400">Stock et prix : {(product.saleUnit || "unité").toLowerCase()} entière. Pour compter à la dose, réglez une fois « Usage en clinique » sur la <Link href={`/stock/articles/${product.id}`} className="underline">fiche du produit</Link>.</p>}
                  {product?.clinicUse && <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-brand-500" checked={whole} onChange={(e) => setWhole(e.target.checked)} />Utiliser l&apos;unité entière ({product.stockUnit.toLowerCase()})</label>}
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="me-auto tabular-nums">{formatXOF(total)}</strong>
                    <Button size="sm" variant="outline" disabled={!ready} onClick={() => add(false)}>Prévoir</Button>
                    {date === today && <Button size="sm" disabled={!ready} onClick={() => add(true)}>C&apos;est fait</Button>}
                  </div>
                </div>
              )}
              {canCopy && !pick && <Button size="sm" variant="outline" onClick={() => run(copyStayDay, { id: h.id, from: yesterday, to: date })}>Reprendre les soins de la veille</Button>}
            </div>
          )}

          {planned.length > 0 && (
            <div>
              <h4 className="mb-2 text-sm font-semibold text-gray-900 dark:text-white">{date < today ? "Prévu, pas fait" : "Prévu"} ({planned.length})</h4>
              <ul className="space-y-2" data-testid="stay-planned">
                {planned.map((x) => (
                  <li key={x.id} className={`${card} flex flex-wrap items-center gap-3`}>
                    <div className="min-w-0 flex-1 basis-52 text-sm"><p className="font-medium text-gray-900 dark:text-white">{x.label}{x.rxId ? <span className="ms-2 text-theme-xs font-normal text-gray-600 dark:text-gray-400">ordonnance</span> : null}</p>{x.dose && <p className="text-theme-xs text-gray-600 dark:text-gray-400">{x.dose}</p>}<p className="text-theme-xs tabular-nums text-gray-600 dark:text-gray-400">{x.qty > 1 ? `${x.qty} × ${formatXOF(x.unitPrice)} = ` : ""}{formatXOF(x.qty * x.unitPrice)}</p></div>
                    {open && carer && (
                      <div className="flex items-center gap-1.5">
                        {!x.use && <><button type="button" aria-label={`Moins : ${x.label}`} disabled={x.qty <= 1} onClick={() => run(editStayItem, { id: h.id, itemId: x.id, qty: x.qty - 1 }, { silent: true })} className="size-10 rounded-xl border border-gray-300 text-lg disabled:opacity-40 dark:border-gray-700">−</button><strong className="w-7 text-center tabular-nums">{x.qty}</strong><button type="button" aria-label={`Plus : ${x.label}`} onClick={() => run(editStayItem, { id: h.id, itemId: x.id, qty: x.qty + 1 }, { silent: true })} className="size-10 rounded-xl border border-gray-300 text-lg dark:border-gray-700">+</button></>}
                        <button type="button" onClick={() => run(editStayItem, { id: h.id, itemId: x.id, qty: 0 }, { silent: true })} className="min-h-10 px-2 text-theme-sm text-gray-600 hover:text-error-700 dark:text-gray-400">Retirer</button>
                        {x.date <= today && <Button size="sm" onClick={() => run(doStayItem, { id: h.id, itemId: x.id }, { silent: true })}>Fait</Button>}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {done.length > 0 && (
            <div>
              <h4 className="mb-1 text-sm font-semibold text-gray-900 dark:text-white">Fait ({done.length})</h4>
              <ul className="divide-y divide-gray-100 dark:divide-gray-800" data-testid="stay-done">
                {done.map((c) => (
                  <li key={c.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0"><p className="font-medium text-gray-900 dark:text-white">{c.label}{(c.billingLine?.qty ?? 1) > 1 ? ` × ${c.billingLine!.qty}` : ""}</p>{(c.dose ?? byAct.get(c.id)?.dose) && <p className="text-theme-xs text-gray-600 dark:text-gray-400">{c.dose ?? byAct.get(c.id)?.dose}</p>}<p className="text-theme-xs text-gray-600 dark:text-gray-400">{formatDateTime(c.date)} · {userName(db, c.authorId)}</p></div>
                    <div className="shrink-0 text-end"><p className="tabular-nums">{c.billingLine ? formatXOF(c.billingLine.qty * c.billingLine.unitPrice) : "Non facturé"}</p>{c.billingLine && <p className="text-theme-xs text-gray-600 dark:text-gray-400">{c.billingLine.status === "facturee" ? billed(c.billingLine.invoiceId) ?? "Facturé" : "À facturer"}</p>}</div>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!planned.length && !done.length && <p className="text-sm text-gray-600 dark:text-gray-400">Aucun soin pour cette journée.</p>}
        </section>
      </Panel>

      <div className="space-y-4 xl:sticky xl:top-24">
        <Panel>
          <section aria-label="Compte du séjour" data-testid="stay-account" className="space-y-2 p-4 text-sm sm:p-5">
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">Préfacture du jour</h3>
            {a.fresh.map((l) => <Line key={l.id} label={`${l.label}${l.qty > 1 ? ` × ${l.qty}` : ""}`} v={l.qty * l.unitPrice} />)}
            {a.planned.map((x) => <Line key={x.id} label={`${x.label}${x.qty > 1 ? ` × ${x.qty}` : ""} (prévu)`} v={x.qty * x.unitPrice} />)}
            {a.tax > 0 && <Line label="Taxes" v={a.tax} />}
            {a.consultationTotal > 0 && <Line label="Consultation, pas encore payée" v={a.consultationTotal} />}
            {a.owed > 0 && <Line label="Reste d'avant" v={a.owed} />}
            {a.advance > 0 && <Line label="Avance déjà versée" v={-a.advance} />}
            <div className="flex items-baseline justify-between border-t border-gray-200 pt-3 dark:border-gray-800"><span className="font-semibold text-gray-900 dark:text-white">À demander</span><strong className="text-xl tabular-nums text-gray-900 dark:text-white">{formatXOF(a.ask)}</strong></div>
            <div className="flex flex-col gap-2 pt-1">
              {can("encaissement", "create") && h.status !== "cloture" && <Button className="w-full" onClick={() => setPay(true)}>{a.ask > 0 ? "Encaisser" : "Encaisser une avance"}</Button>}
              {wa ? <a href={wa} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-gray-300 px-4 text-sm font-medium text-gray-900 hover:bg-gray-50 dark:border-gray-700 dark:text-white">Envoyer au client (WhatsApp)</a> : <p className="text-theme-xs text-gray-600 dark:text-gray-400">Ajoutez le téléphone du client pour lui envoyer la préfacture.</p>}
              <Button variant="outline" className="w-full" onClick={() => setPrint(true)}>Imprimer la préfacture</Button>
            </div>
          </section>
        </Panel>
        {a.invoices.length > 0 && (
          <Panel>
            <section aria-label="Paiements du séjour" className="space-y-2 p-4 text-sm sm:p-5" data-testid="stay-invoices">
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">Déjà facturé</h3>
              {a.invoices.map((x) => <div key={x.inv.id} className="flex justify-between gap-3"><span>{can("facturation") ? <Link href={`/facturation/factures/${x.inv.id}`} className="font-medium text-brand-600 hover:underline">{x.inv.code}</Link> : x.inv.code}<span className="block text-theme-xs text-gray-600 dark:text-gray-400">{formatDate(x.inv.date)}</span></span><span className="text-end tabular-nums">{formatXOF(x.total)}<span className="block text-theme-xs text-gray-600 dark:text-gray-400">{x.due > 0 ? `reste ${formatXOF(x.due)}` : "payé"}</span></span></div>)}
              <Line label="Total payé" v={a.paid} />
            </section>
          </Panel>
        )}
      </div>

      {pay && <StayPayModal stayId={h.id} onClose={() => setPay(false)} />}
      <PrintFrame open={print} onClose={() => setPrint(false)} title="Préfacture">
        <div className="text-[12px] leading-snug">
          <PrintHeader forClient title="Préfacture d'hospitalisation" sub={<p>Jour {a.days} · {formatDate(today)}</p>} />
          <div className="mt-3 grid grid-cols-2 gap-x-6"><p><strong>Animal :</strong> {patientName(db, h.patientId)}{pet ? ` · ${pet.species}` : ""}</p><p><strong>Propriétaire :</strong> {client?.name}</p></div>
          <table className="mt-4 w-full"><tbody>
            {[...a.fresh.map((l) => ({ id: l.id, label: l.label, qty: l.qty, v: l.qty * l.unitPrice, s: "Fait" })), ...a.planned.map((x) => ({ id: x.id, label: x.label, qty: x.qty, v: x.qty * x.unitPrice, s: "Prévu" })), ...(a.tax ? [{ id: "t", label: "Taxes", qty: 1, v: a.tax, s: "" }] : []), ...(a.consultationTotal ? [{ id: "c", label: "Consultation", qty: 1, v: a.consultationTotal, s: "Fait" }] : []), ...(a.owed ? [{ id: "o", label: "Reste d'avant", qty: 1, v: a.owed, s: "" }] : []), ...(a.advance ? [{ id: "a", label: "Avance déjà versée", qty: 1, v: -a.advance, s: "" }] : [])].map((l) => <tr key={l.id} className="border-b border-gray-300"><td className="py-1.5">{l.label}{l.qty > 1 ? ` × ${l.qty}` : ""}</td><td className="py-1.5">{l.s}</td><td className="py-1.5 text-end">{formatXOF(l.v)}</td></tr>)}
            <tr><td className="py-2 font-bold" colSpan={2}>À régler</td><td className="py-2 text-end font-bold">{formatXOF(a.ask)}</td></tr>
          </tbody></table>
          <p className="mt-4 text-[10.5px]">Document d&apos;information, sans valeur de facture. La facture est remise au paiement.</p>
        </div>
      </PrintFrame>
    </div>
  );
}
const Line = ({ label, v }: { label: string; v: number }) => <div className="flex justify-between gap-3 text-gray-800 dark:text-gray-200"><span className="min-w-0">{label}</span><span className="shrink-0 tabular-nums">{formatXOF(v)}</span></div>;
