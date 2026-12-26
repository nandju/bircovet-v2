"use client";

import { REPACK_FUND, setAsideRepackSurplus, validateRepackThreshold } from "@/lib/services/repackService";
import AppModal from "@/components/common/AppModal";
import Can from "@/components/common/Can";
import EmptyState from "@/components/common/EmptyState";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Panel from "@/components/common/Panel";
import StatCard from "@/components/common/StatCard";
import { FormGrid, NumberField, SelectField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useMoney } from "@/components/common/Figures";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { BoxIcon, ChartBarIcon, DollarLineIcon, FlaskIcon } from "@/icons";
import { userName } from "@/lib/calc";
import { formatDate, formatDateTime, formatXOF, uid, formatExpiry } from "@/lib/format";
import { allRepackStats, bottleSummary, repackProof,repackStats, repackProjection, repackTotals, type RepackStats } from "@/lib/repack";
import { sendRepackSurplus } from "@/lib/services/kitService";
import { createRepackItem, repackLot } from "@/lib/services/repackService";
import { cn } from "@/utils";
import { useMemo, useState } from "react";

const NEW = "__nouveau";
const pct = (x: number) => `${Math.round(x * 100)} %`;

/** Barre de passerelle : recettes au détail par rapport au prix du conditionnement entier (le trait = 100 %). */
function Bridge({ s }: { s: RepackStats }) {
  const money = useMoney("stock");
  const max = Math.max(s.target, s.potentialRevenue, s.revenue) || 1;
  const at = (v: number) => `${Math.min(100, (v / max) * 100)}%`;
  return (
    <div>
      <div className="relative h-3 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={s.target} aria-valuenow={s.revenue} aria-label="Recettes au détail par rapport au prix du conditionnement entier">
        <div className="absolute inset-y-0 start-0 bg-gray-200 dark:bg-white/10" style={{ width: at(s.potentialRevenue) }} />
        <div className={cn("absolute inset-y-0 start-0 rounded-full", s.reachedAt ? "bg-success-500" : "bg-brand-500")} style={{ width: at(s.revenue) }} />
        <div className="absolute inset-y-0 w-0.5 bg-gray-800 dark:bg-white" style={{ insetInlineStart: at(s.target) }} />
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-gray-500">
        <span>Recettes {money(s.revenue)}</span>
        <span>Prix entier {money(s.target)}</span>
        <span>Si tout est vendu {money(s.potentialRevenue)}</span>
      </div>
    </div>
  );
}

function OpCard({ s, onSurplus }: { s: RepackStats; onSurplus: (lotId: string) => void }) {
  const { db } = useDemo();
  const money = useMoney("stock");
  const kits = (db.kits ?? []).filter((k) => k.status === "active");
  const unitPrice = s.child?.salePrice ?? s.op.childSalePrice;
  const toGo = s.reachedAt ? 0 : Math.max(0, Math.ceil((s.target - s.revenue) / (unitPrice || 1)));
  const parentLot = db.lots.find((l) => l.id === s.op.parentLotId);
  return (
    <li className="rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-theme-xs text-gray-500">{s.op.code} · {formatDateTime(s.op.date)} · {userName(db, s.op.userId)}</p>
          <p className="font-semibold text-gray-900 dark:text-white">
            {s.op.parentQty} × {s.parent?.name ?? "?"} <span className="font-normal text-gray-500">→</span> {s.op.units} × {s.child?.repack?.sizeLabel ?? "unité"}
          </p>
          <p className="text-theme-xs text-gray-500">Lot {parentLot?.ref ?? "?"} · péremption des unités {formatExpiry(s.op.expiryDate)}</p>
        </div>
        <span className={cn("rounded-full px-2.5 py-1 text-theme-xs font-medium", s.reachedAt ? "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300" : "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300")}>
          {s.reachedAt ? "Prix entier atteint" : `${pct(s.progress)} du prix entier`}
        </span>
      </div>
      <div className="mt-3"><Bridge s={s} /></div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-theme-sm sm:grid-cols-4">
        <div><dt className="text-theme-xs text-gray-500">Vendues</dt><dd className="font-medium">{s.soldUnits} / {s.op.units}</dd></div>
        <div><dt className="text-theme-xs text-gray-500">Reste en stock</dt><dd className="font-medium">{s.remaining}{s.otherUnits ? ` · ${s.otherUnits} en soins ou trousses` : ""}{s.lostUnits ? ` · ${s.lostUnits} perdue(s)` : ""}</dd></div>
        <div><dt className="text-theme-xs text-gray-500">Coût d&apos;achat</dt><dd className="font-medium">{money(s.cost)}</dd></div>
        <div><dt className="text-theme-xs text-gray-500">Marge à ce jour</dt><dd className={cn("font-medium", s.margin >= 0 ? "text-success-700 dark:text-success-400" : "text-error-600")}>{money(s.margin)}</dd></div>
      </dl>
      <p className="mt-3 rounded-xl bg-gray-50 px-3 py-2 text-theme-sm text-gray-700 dark:bg-white/5 dark:text-gray-300">
        {s.reachedAt ? (
          <>Le prix du conditionnement entier a été atteint le <strong>{formatDate(s.reachedAt)}</strong>. Gain du reconditionnement à ce jour : <strong className="text-success-700 dark:text-success-400">+{money(s.gainVsWhole)}</strong>{s.remaining > 0 && <> ; jusqu&apos;à +{money(s.potentialGain)} si le reste se vend.</>}</>
        ) : (
          <>Encore <strong>{toGo} unité(s)</strong> à vendre pour retrouver le prix du conditionnement entier ({money(s.target)}). Gain attendu si tout se vend : <strong>{s.potentialGain >= 0 ? "+" : ""}{money(s.potentialGain)}</strong>.</>
        )}
      </p>
      <DispatchPanel s={s}/>
      <RepackLedger s={s}/>
      {s.reachedAt && <RepackThreshold s={s} />}
      {s.remaining > 0 && kits.length > 0 && (
        <Can module="stock" action="update">
          <div className="mt-2 flex justify-end">
            <Button size="xs" variant="outline" onClick={() => onSurplus(s.op.childLotId)}>Transférer des unités physiques vers une trousse</Button>
          </div>
        </Can>
      )}
    </li>
  );
}

/** Surplus d'un article au détail envoyé dans une trousse ou une caisse (sortie clinique, plus à vendre). */
function SurplusModal({ lotId, onClose }: { lotId: string | null; onClose: () => void }) {
  const { db, run } = useDemo();
  const lot = db.lots.find((l) => l.id === lotId);
  const p = db.products.find((x) => x.id === lot?.productId);
  const kits = (db.kits ?? []).filter((k) => k.status === "active" && (!lot || k.establishmentId === lot.establishmentId));
  const [kitId, setKitId] = useState(kits[0]?.id ?? "");
  const [qty, setQty] = useState(lot?.qtyAvailable ?? 1);
  const [key] = useState(() => uid("op"));
  return (
    <AppModal
      isOpen={!!lot}
      onClose={onClose}
      title="Envoyer le surplus"
      description="Les unités quittent le stock de vente et entrent dans la trousse ou la caisse choisie, pour être utilisées en soins (sortie clinique)."
      footer={
        <>
          <Button size="sm" variant="outline" onClick={onClose}>Annuler</Button>
          <Button size="sm" disabled={!kitId || !(qty > 0)} onClick={() => lot && run(sendRepackSurplus, { kitId, lotId: lot.id, qty, opKey: key }).ok && onClose()}>Envoyer</Button>
        </>
      }
    >
      {lot && p && (
        <FormGrid>
          <SelectField label="Trousse ou caisse" value={kitId} onChange={setKitId} options={kits.map((k) => ({ value: k.id, label: `${k.name}${k.holderId ? ` — ${userName(db, k.holderId)}` : ""}` }))} />
          <NumberField label={`Quantité (${p.repack?.sizeLabel ?? p.stockUnit})`} value={qty} onChange={setQty} min={1} max={lot.qtyAvailable} hint={`${lot.qtyAvailable} en stock · périme le ${formatExpiry(lot.expiryDate)}`} />
        </FormGrid>
      )}
    </AppModal>
  );
}

interface Form {
  parentId: string;
  childId: string; // NEW = créer un article au détail
  perParent: number;
  sizeLabel: string;
  salePrice: number;
  inUseDays: number;
  lotId: string;
  qty: number;
}

function RepackModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { db, run, establishment, today } = useDemo();
  const money = useMoney("stock");
  const [f, setF] = useState<Form>({ parentId: "", childId: "", perParent: 10, sizeLabel: "10 ml", salePrice: 0, inUseDays: 28, lotId: "", qty: 1 });
  const estId = establishment?.id ?? "";
  const lotsOf = (pid: string) => db.lots.filter((l) => l.productId === pid && l.establishmentId === estId && l.status === "disponible" && l.qtyAvailable > 0 && l.expiryDate >= today).sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  const parents = db.products.filter((p) => p.status === "actif" && !p.repack && lotsOf(p.id).length > 0).sort((a, b) => a.name.localeCompare(b.name));
  const parent = db.products.find((p) => p.id === f.parentId);
  const children = db.products.filter((p) => p.repack?.parentId === f.parentId && p.status === "actif");
  const child = children.find((c) => c.id === f.childId);
  const perParent = child?.repack?.perParent ?? f.perParent;
  const price = child?.salePrice ?? f.salePrice;
  const proj = parent ? repackProjection(parent, perParent, price) : null;
  const lots = parent ? lotsOf(parent.id) : [];
  const lot = lots.find((l) => l.id === f.lotId);

  const chooseParent = (id: string) => {
    const p = db.products.find((x) => x.id === id);
    const kids = db.products.filter((x) => x.repack?.parentId === id && x.status === "actif");
    const per = 10;
    setF({ ...f, parentId: id, childId: kids[0]?.id ?? NEW, lotId: lotsOf(id)[0]?.id ?? "", qty: 1, perParent: per, salePrice: p ? Math.ceil((p.salePrice * 1.3) / per / 50) * 50 : 0 });
  };
  const submit = () => {
    let childId = f.childId;
    if (childId === NEW) {
      const r = run(createRepackItem, { parentId: f.parentId, perParent: f.perParent, sizeLabel: f.sizeLabel, salePrice: f.salePrice, inUseDays: f.inUseDays || undefined });
      if (!r.ok || !r.data) return;
      childId = r.data;
    }
    if (run(repackLot, { childProductId: childId, parentLotId: f.lotId, parentQty: f.qty, opKey: uid("rcdk") }).ok) onClose();
  };

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title="Reconditionner pour la vente au détail"
      description="Ouvrez un conditionnement d'origine et répartissez-le en unités vendues séparément."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Annuler</Button>
          <Button onClick={submit} disabled={!parent || !lot}>Reconditionner</Button>
        </>
      }
    >
      <div className="space-y-4">
        <SelectField label="Produit d'origine" required value={f.parentId} onChange={chooseParent} options={parents.map((p) => ({ value: p.id, label: `${p.name} (${p.salePrice ? formatXOF(p.salePrice) : "sans prix"} le ${p.stockUnit.toLowerCase()})` }))} />
        {parent && (
          <>
            <SelectField label="Article au détail" value={f.childId} onChange={(childId) => setF({ ...f, childId })} options={[...children.map((c) => ({ value: c.id, label: `${c.repack!.perParent} × ${c.repack!.sizeLabel} à ${formatXOF(c.salePrice)}` })), { value: NEW, label: "Créer un nouvel article au détail…" }]} />
            {!child && (
              <FormGrid>
                <NumberField label={`Unités par ${parent.stockUnit.toLowerCase()}`} min={2} value={f.perParent} onChange={(perParent) => setF({ ...f, perParent })} />
                <TextField label="Contenance d'une unité" value={f.sizeLabel} onChange={(sizeLabel) => setF({ ...f, sizeLabel })} placeholder="10 ml" />
                <NumberField label="Prix de vente d'une unité" min={0} step={50} suffix="F" value={f.salePrice} onChange={(salePrice) => setF({ ...f, salePrice })} />
                <NumberField label="À utiliser dans les … jours après ouverture" min={0} value={f.inUseDays} onChange={(inUseDays) => setF({ ...f, inUseDays })} />
              </FormGrid>
            )}
            <FormGrid>
              <SelectField label="Lot à ouvrir" required value={f.lotId} onChange={(lotId) => setF({ ...f, lotId })} options={lots.map((l) => ({ value: l.id, label: `${l.ref} · péremption ${formatExpiry(l.expiryDate)} · ${l.qtyAvailable} dispo.` }))} />
              <NumberField label={`Nombre de ${parent.stockUnit.toLowerCase()}s à ouvrir`} min={1} max={lot?.qtyAvailable} value={f.qty} onChange={(qty) => setF({ ...f, qty })} />
            </FormGrid>
            {proj && (
              <div className="rounded-2xl border border-gray-200 p-3 text-theme-sm dark:border-gray-700">
                <p className="font-medium text-gray-800 dark:text-white/90">Projection pour 1 {parent.stockUnit.toLowerCase()}</p>
                <ul className="mt-1 space-y-0.5 text-gray-600 dark:text-gray-400">
                  <li>Vendu entier : <strong>{money(proj.whole)}</strong> · au détail : <strong>{perParent} × {money(price)} = {money(proj.detail)}</strong></li>
                  <li className={proj.gain >= 0 ? "text-success-700 dark:text-success-400" : "text-error-600"}>Gain du reconditionnement : {proj.gain >= 0 ? "+" : ""}{money(proj.gain)} ({pct(proj.gainPct)})</li>
                  <li>Le prix entier est retrouvé après <strong>{Number.isFinite(proj.unitsToTarget) ? proj.unitsToTarget : "—"}</strong> unité(s) vendue(s) sur {perParent}.</li>
                  <li>Coût d&apos;achat par unité : {money(proj.unitCost)}</li>
                </ul>
                {proj.gain < 0 && <p className="mt-1 text-theme-xs text-error-600">Au détail, ce prix rapporte moins que la vente entière.</p>}
              </div>
            )}
          </>
        )}
        <p className="text-[11px] text-gray-500">Les unités gardent le numéro de lot d&apos;origine. Sur les factures, elles portent le nom du produit et la contenance, sans mention « reconditionné ».</p>
      </div>
    </AppModal>
  );
}

/** Reconditionnement : ouvertures, passerelle de marge et articles au détail. */
export default function RepackPage() {
  const { db } = useDemo();
  const money = useMoney("stock");
  const [open, setOpen] = useState(false);
  const [surplus, setSurplus] = useState<string | null>(null);
  const stats = useMemo(() => allRepackStats(db), [db]);
  const t = repackTotals(stats);
  const items = db.products.filter((p) => p.repack);
  const stockOf = (id: string) => db.lots.filter((l) => l.productId === id && l.status === "disponible").reduce((s, l) => s + l.qtyAvailable, 0);

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb
        pageTitle="Reconditionnement"
        subtitle="Ouvrir un conditionnement, le vendre au détail et suivre quand il dépasse le prix de vente entier"
        trail={[{ label: "Pharmacie et stock", href: "/stock" }]}
        actions={<Can module="stock" action="update"><Button size="sm" onClick={() => setOpen(true)}>Reconditionner</Button></Can>}
      />
      <p className="rounded-2xl bg-blue-light-50 px-4 py-3 text-theme-sm text-blue-light-700 dark:bg-blue-light-500/10 dark:text-blue-light-300">
        Choisissez « Livrer par BL » pour cumuler les livraisons d’un même flacon, tous clients confondus. La vente directe au comptoir reste facturée immédiatement.
      </p>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Ouvertures en cours" value={t.open} icon={<FlaskIcon />} hint={`${stats.length} au total`} />
        <StatCard label="Coût des conditionnements ouverts" value={money(t.cost)} icon={<BoxIcon />} tone="warning" hint={`Prix entier : ${money(t.target)}`} />
        <StatCard label="Recettes au détail" value={money(t.revenue)} icon={<DollarLineIcon />} tone="secondary" hint={`${t.reached} ouverture(s) au-delà du prix entier`} />
        <StatCard label="Gain du reconditionnement" value={money(t.gain)} icon={<ChartBarIcon />} tone="brand" hint="Recettes au-delà du prix entier" />
      </div>

      <Panel title="Passerelle : du détail au prix entier">
        <div className="px-4">
          {stats.length ? <ul className="space-y-3">{stats.map((s) => <OpCard key={s.op.id} s={s} onSurplus={setSurplus} />)}</ul> : <EmptyState title="Aucun reconditionnement" description="Ouvrez un flacon ou une boîte pour le vendre au détail : son suivi apparaîtra ici." />}
        </div>
      </Panel>

      <Panel title="Articles au détail">
        <div className="custom-scrollbar overflow-x-auto px-4">
          <table className="w-full min-w-[640px] text-theme-sm">
            <thead className="text-start text-theme-xs text-gray-500">
              <tr className="border-b border-gray-100 dark:border-gray-800">
                <th className="py-2 text-start font-medium">Article</th>
                <th className="py-2 text-start font-medium">Origine</th>
                <th className="py-2 text-end font-medium">Prix entier</th>
                <th className="py-2 text-end font-medium">Au détail</th>
                <th className="py-2 text-end font-medium">Gain si tout est vendu</th>
                <th className="py-2 text-end font-medium">Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {items.map((c) => {
                const p = db.products.find((x) => x.id === c.repack!.parentId);
                const pr = p ? repackProjection(p, c.repack!.perParent, c.salePrice) : null;
                return (
                  <tr key={c.id}>
                    <td className="py-2"><Link href={`/stock/articles/${c.id}`} className="font-medium text-brand-600 hover:underline">{c.name}</Link><span className="block text-[11px] text-gray-500">{c.code}{c.repack!.inUseDays ? ` · ${c.repack!.inUseDays} j après ouverture` : ""}</span></td>
                    <td className="py-2 text-gray-600 dark:text-gray-400">{c.repack!.perParent} × {c.repack!.sizeLabel} par {p?.stockUnit.toLowerCase() ?? "conditionnement"}</td>
                    <td className="py-2 text-end tabular-nums">{formatXOF(p?.salePrice ?? 0)}</td>
                    <td className="py-2 text-end tabular-nums">{c.repack!.perParent} × {formatXOF(c.salePrice)}</td>
                    <td className={cn("py-2 text-end tabular-nums font-medium", (pr?.gain ?? 0) >= 0 ? "text-success-700 dark:text-success-400" : "text-error-600")}>{pr ? `${pr.gain >= 0 ? "+" : ""}${money(pr.gain)} (${pct(pr.gainPct)})` : "—"}</td>
                    <td className="py-2 text-end tabular-nums">{stockOf(c.id)}</td>
                  </tr>
                );
              })}
              {items.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-gray-500">Aucun article au détail pour l&apos;instant.</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>

      <RepackModal key={open ? "o" : "c"} isOpen={open} onClose={() => setOpen(false)} />
      <SurplusModal key={surplus ?? "none"} lotId={surplus} onClose={() => setSurplus(null)} />
    </div>
  );
}

function printRepack(title:string,rows:string[]){
 const page=window.open("","_blank");
 if(!page){window.alert("Autorisez la fenêtre d’impression pour ce document.");return}
 page.opener=null;
 const doc=page.document;
 doc.title=title;
 doc.body.style.cssText="max-width:750px;margin:36px auto;padding:18px;color:#162c38;font:16px/1.5 Arial";
 for(const [index,text] of [title,...rows].entries()){
   const el=doc.createElement(index?"p":"h2");
   el.style.cssText="padding:6px 0;border-bottom:1px solid #ccd8df;overflow-wrap:anywhere";
   el.textContent=text;doc.body.appendChild(el);
 }
 page.focus();page.print();
}

export function RepackOnInvoice({invoiceId}:{invoiceId:string}){
 const {db,can}=useDemo();
 const lots=new Set(db.movements.filter(m=>m.ref?.kind==="facture"&&m.ref.id===invoiceId).map(m=>m.lotId));
 return <>{(db.repackagings??[]).filter(op=>lots.has(op.childLotId)).map(op=>{
   const s=repackStats(db,op);
   return s.deliveries.some(b=>b.invoiceId===invoiceId)?<div key={op.id} className="cr-panel print:hidden">
   <RepackLedger s={s} invoiceId={invoiceId}/>
   {can("stock","read")&&<Link className="underline" href="/stock/reconditionnement">Voir les équivalences en pharmacie · {op.code}</Link>}
   </div>:null;
 })}</>
}

function DispatchPanel({s}:{s:RepackStats}){
 const {db,user,can,run}=useDemo();
 const [clientId,select]=useState("");
 const [qty,quantity]=useState(1);
 const [key,reset]=useState(()=>uid("delivery"));
 const [query,search]=useState("");
 const op=s.op;
 const [bottle,pickBottle]=useState(1);
 const [payerId,pickPayer]=useState("");
 const summary=bottleSummary(op,bottle);
 const {slips,total,ref}=summary;
 const unbilled=slips.filter(b=>!db.invoices.some(i=>i.id===b.invoiceId&&i.status!=="annulee"));
 const payers=Array.from(new Set(unbilled.map(b=>b.payerId||b.clientId)));
 const next=total+qty*op.childSalePrice;
 const left=Math.min(s.remaining,summary.remaining);
 const common=unbilled.length===slips.length;
 const [cashId,setCash]=useState("");
 const combined=summary.reached&&summary.parts.every(b=>unbilled.includes(b));
 const cashier=can("encaissement","create");
 const clients=db.clients.filter(c=>c.status==="actif"&&!c.isWalkIn&&(c.id===clientId||[c.code,c.name,c.phone].join(" ").toLowerCase().includes(query.trim().toLowerCase())));
 const submit=(action:"deliver"|"bill"|"pay",billTo?:string,bl?:string)=>{
   if(run(repackLot,{opId:op.id,action,bl,cashId:cashier&&action!=="bill"?cashId||undefined:undefined,clientId:billTo||clientId,payerId:billTo||payerId||undefined,bottle,quantity:qty,opKey:key}).ok){setCash("");reset(uid("delivery"));quantity(1);select("");search("");pickPayer("")}
 };
 if(!can("facturation","create")||!can("stock","update"))return null;
 const groups=Array.from(new Set(slips.map(b=>b.invoiceId).filter(Boolean)));
 return <div className="cr-panel mt-3 print:hidden">
 {op.parentQty>1&&<label className="cr-form">Flacon ouvert<select value={bottle} onChange={e=>{pickBottle(Number(e.target.value));quantity(1);select("");pickPayer("")}}>{Array.from({length:op.parentQty},(_,i)=><option key={i} value={i+1}>Flacon {i+1}</option>)}</select></label>}
 <strong>{ref} · {slips.length} BL · {formatXOF(total)} / {formatXOF(op.parentSalePrice)}</strong>
 {summary.reached&&<div className="space-y-2"><p>Seuil atteint avec {summary.parts.length} BL de {new Set(summary.parts.map(b=>b.clientId)).size} client(s). Surplus livré {formatXOF(summary.extra)}.</p>
 <Button size="xs" variant="outline" onClick={()=>printRepack("Récapitulatif interne · "+ref,[
 db.settings.clinicName,"1 × "+s.parent?.name+" en valeur · "+formatXOF(op.parentSalePrice),
 "Lot "+db.lots.find(l=>l.id===op.childLotId)?.ref+" · "+s.child?.name,
 ...summary.parts.map(b=>b.code+" · "+formatDate(b.date.slice(0,10))+" · "+b.customer+" · "+b.qty+" × "+formatXOF(b.unitPrice)+" · "+formatXOF(b.qty*b.unitPrice)),
 "Total des BL au franchissement du seuil · "+formatXOF(summary.parts.reduce((a,b)=>a+b.qty*b.unitPrice,0)),
 "Document de rapprochement interne. Ne vaut pas facture."
 ])}>Imprimer les {summary.parts.length} BL du seuil sur un relevé</Button></div>}
 <details>
 <summary className="cursor-pointer font-medium">Livrer par BL · facture groupée ({unbilled.length} BL en attente)</summary>
 <div className="cr-form">
 <p>Le cumul suit ce flacon, tous destinataires confondus. À chaque livraison, le stock diminue. Au seuil, Cliva crée une facture unique avec les références des BL, même si chacun paie sa part. Validez-la après encaissement, puis renseignez le numéro FNE obtenu.</p>
 {cashier&&<label>Espèces reçues pour le BL à enregistrer ou à régler<select value={cashId} onChange={e=>setCash(e.target.value)}><option value="">Sans encaissement</option>{db.accounts.filter(a=>a.establishmentId===op.establishmentId&&a.type==="caisse").map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
 {slips.map(b=>{
 const inv=db.invoices.find(i=>i.id===b.invoiceId&&i.status!=="annulee");
 if(inv&&!inv.dispatchPayers)return null;
 return <div key={b.code} className="cr-line">{b.code} · {db.clients.find(c=>c.id===(b.payerId||b.clientId))?.name} · {formatXOF(b.qty*b.unitPrice)}
 {b.paymentId?" · Réglé":cashier?<Button size="xs" disabled={!cashId} onClick={()=>submit("pay",b.clientId,b.code)}>Encaisser ce BL</Button>:" · À régler"}</div>
 })}
 <div className="cr-grid"><label>Rechercher un client<input type="search" value={query} onChange={e=>{search(e.target.value);select("");pickPayer("")}}/></label>
 <label>Destinataire<select value={clientId} onChange={e=>{select(e.target.value);pickPayer("")}}><option value="">Choisir le destinataire</option>
 {clients.map(c=><option key={c.id} value={c.id}>{c.name} · {c.code}</option>)}</select></label></div>
 {clientId&&<><label>Qui règle cette livraison ?<select value={payerId} onChange={e=>pickPayer(e.target.value)}><option value="">Le destinataire</option>{db.clients.filter(c=>c.status==="actif"&&!c.isWalkIn&&c.id!==clientId).map(c=><option key={c.id} value={c.id}>{c.name} · {c.code}</option>)}</select></label>
 {left>0&&<><label>Quantité à livrer · {formatXOF(op.childSalePrice)} par unité<input type="number" min={1} max={left} value={qty||""} onChange={e=>quantity(Number(e.target.value))}/></label>
 <Button size="sm" disabled={!Number.isSafeInteger(qty)||qty<1||qty>left} onClick={()=>submit("deliver")}>{cashier&&cashId?"Livrer et encaisser":!summary.reached&&common&&next>=op.parentSalePrice?"Livrer et créer la facture groupée":"Enregistrer le BL"} · {formatXOF(qty*op.childSalePrice)}</Button></>}
 </>}
 {combined?<Button size="xs" onClick={()=>submit("bill",summary.parts[0].clientId)}>Regrouper les {summary.parts.length} BL du seuil</Button>:summary.reached&&payers.map(id=><Button key={id} size="xs" variant="outline" onClick={()=>submit("bill",id)}>Facturer {unbilled.filter(b=>(b.payerId||b.clientId)===id).length} BL · {db.clients.find(c=>c.id===id)?.name}</Button>)}
 {slips.map(b=><div key={b.code} className="cr-line">
 <button type="button" className="underline" onClick={()=>{search("");select(b.clientId);pickPayer("")}}>{b.code} · {b.customer} {b.payerId&&b.payerId!==b.clientId?" · payeur "+db.clients.find(c=>c.id===b.payerId)?.name:""} · {b.qty} × {formatXOF(b.unitPrice)}</button>
 <Button size="xs" variant="outline" onClick={()=>printRepack("Bon de livraison · "+b.code,[db.settings.clinicName,b.customer+" · "+formatDate(b.date.slice(0,10)),b.qty+" × "+s.child?.name+" · "+formatXOF(b.qty*b.unitPrice),"Origine · "+s.parent?.name+" · "+op.code+" · lot "+db.lots.find(l=>l.id===op.childLotId)?.ref,(db.invoices.find(i=>i.id===b.invoiceId&&i.status!=="annulee")?.code||"En attente de facturation groupée")+" · Signature à la réception"]) }>Imprimer le BL</Button></div>)}
 </div></details>
 {groups.map(id=>{
   const inv=db.invoices.find(i=>i.id===id);
   if(!inv||inv.status==="annulee"||(!can("facturation","figures")&&inv.authorId!==user?.id))return null;
   return <Link className="block underline mt-2" key={id} href={"/facturation/factures/"+id}>{inv.code} · {inv.payerName} · {inv.dispatchRefs?.length} BL · {inv.fneNumber||(["brouillon","a_valider"].includes(inv.status)?"Ouvrir et valider":"Saisir le numéro FNE")}</Link>
 })}
 </div>
}

function RepackLedger({s,invoiceId}:{s:RepackStats;invoiceId?:string}){
 const {db,can,user}=useDemo(),money=useMoney("stock");
 const op=s.op;
 const parent=op.parentQty+" × "+(s.parent?.name??op.parentProductId);
 const name=s.child?.name??op.childProductId;
 const lot=db.lots.find(x=>x.id===op.childLotId);
 const source=op.code+" · lot "+(lot?.ref??"—")+" · "+parent+" → "+op.units+" × "+name;
 const rows=s.deliveries.filter(b=>!invoiceId||b.invoiceId===invoiceId);
 const summary=s.equivalentUnits+" × "+name+" = "+parent+" en valeur · "+money(s.target);
 const proof=op.equivalence??repackProof(s);
 const changed=!!op.equivalence&&JSON.stringify(proof)!==JSON.stringify(repackProof(s));
 const review=changed||s.needsReview;
 const showMoney=can("stock","figures");
 const pending=new Set(rows.filter(b=>!b.fne).map(b=>b.invoiceId)).size;
 const [missing,filter]=useState(false);
 const transfers=db.accountTransfers.filter(t=>t.note==="Surplus du reconditionnement "+op.code);
 const cashier=(id:string)=>db.accounts.find(a=>a.id===id)?.name??id;
 const canSee=(id:string)=>can("facturation","figures")||db.invoices.some(i=>i.id===id&&(i.authorId===user?.id||i.saleInfo?.sellerId===user?.id));
 return <div className="mt-3 space-y-2 text-sm print:hidden">
 {invoiceId?<strong>Bon de livraison · {source}</strong>:<>
 <strong>{s.reachedAt?summary:"Équivalence en cours · "+money(s.revenue)+" / "+money(s.target)}</strong>
 <p>{s.reachedAt?<>Seuil atteint après {s.equivalentUnits} unité(s) sur {op.units}. {s.soldUnits-s.equivalentUnits} unité(s) vendue(s) ensuite. </>:null}{s.remaining} en stock. Le conditionnement d’origine a été retiré à l’ouverture.</p>
 {review&&<p role="alert">Avoir ou écart de rapprochement. Vérifiez les ventes avant tout transfert.</p>}
 {op.thresholdValidatedAt&&showMoney&&<Button size="xs" variant="outline" onClick={()=>printRepack("Équivalence interne · "+op.code,[
 db.settings.clinicName,source,"Constat du "+formatDate(op.thresholdValidatedAt!.slice(0,10)),
 proof.qty+" × "+name+" correspondent en valeur à "+parent+" · "+money(proof.target),
 ...proof.parts.map(part=>part.bl+" · "+(db.invoices.find(i=>i.id===part.invoiceId)?.code??part.invoiceId)+" · "+part.qty+" unité(s) · part retenue "+money(part.amount)),
 review?"À rapprocher avant utilisation.":"Montant du seuil réparti sur les bons ci-dessus.",
 "Suivi interne uniquement. Ce constat ne constitue ni une facture, ni un encaissement, ni une nouvelle sortie de stock."
 ])}>Imprimer le justificatif d’équivalence</Button>}
 </>}
 <details open={invoiceId?true:undefined}>
 <summary className="cursor-pointer font-medium">Bons de livraison ({rows.length}) · {pending} facture(s) sans numéro FNE</summary>
 {!invoiceId&&<label className="flex items-center gap-2 py-2"><input type="checkbox" checked={missing} onChange={e=>filter(e.target.checked)}/>Numéros FNE à compléter</label>}
 {rows.filter(b=>!missing||!b.fne).map(b=>{
 const inv=db.invoices.find(i=>i.id===b.invoiceId)!;
 return <div key={b.bl} className="border-t border-gray-200 py-2 dark:border-gray-700">
 <p className="break-all font-medium">{b.bl} · {formatDate(b.date.slice(0,10))} · {b.qty} × {b.label}</p>
 {!invoiceId&&<p>Vente {money(b.amount)} · sur le seuil {money(b.applied)} · surplus {money(b.extra)} · cumul {money(b.cumulative)}</p>}
 {canSee(inv.id)&&<div className="flex flex-wrap items-center gap-2">
 <Link className="underline" href={"/facturation/factures/"+inv.id}>{inv.code} · {b.fne?"FNE "+b.fne:"Renseigner le numéro FNE"}</Link>
 <Button size="xs" variant="outline" onClick={()=>printRepack("Bon de livraison · "+b.bl,[
 db.settings.clinicName,formatDate(b.date.slice(0,10))+" · "+(op.bons?.find(slip=>slip.code===b.bl)?.customer??inv.payerName),
 "Facture "+inv.code+(inv.fneNumber?" · FNE "+inv.fneNumber:""),
 "Article livré · "+b.qty+" × "+b.label,"Lot "+(lot?.ref??"—")+" · péremption "+formatDate(op.expiryDate),
 "Origine · "+parent+" · "+op.code,"Livraison de cette ligne uniquement. Ce bon ne remplace pas la facture.",
 "Signature à la réception"
 ])}>Imprimer le BL</Button></div>}
 </div>
 })}
 </details>
 {!invoiceId&&user?.roleId==="dg"&&transfers.map(t=><p key={t.id}>{t.code} · {cashier(t.fromAccountId)} → {cashier(t.toAccountId)} · {money(t.amount)}</p>)}
 </div>
}

function RepackThreshold({s}:{s:RepackStats}){
 const {db,run,user}=useDemo(),money=useMoney("stock");
 const cashes=db.accounts.filter(a=>a.type==="caisse"&&a.establishmentId===s.op.establishmentId);
 const [from,setFrom]=useState(cashes.find(a=>a.name!==REPACK_FUND)?.id??"");
 const [to,setTo]=useState("");
 const available=Math.max(0,s.clearedSurplus-(s.op.surplusSetAside??0));
 const review=s.needsReview||!!s.op.equivalence&&JSON.stringify(s.op.equivalence)!==JSON.stringify(repackProof(s));
 if(user?.roleId!=="dg"||review)return null;
 return <div data-testid="repack-threshold" className="cr-panel mt-2 print:hidden">
 {!s.op.thresholdValidatedAt?<Button size="xs" variant="accent" className="h-auto! max-w-full py-1.5 text-start whitespace-normal!" onClick={()=>run(validateRepackThreshold,{id:s.op.id})}>Confirmer l’équivalence · {s.equivalentUnits} unités pour {s.op.parentQty} conditionnement(s)</Button>:
 <div className="cr-form">
 <p>Équivalence confirmée le {formatDate(s.op.thresholdValidatedAt.slice(0,10))}. Déjà transféré {money(s.op.surplusSetAside??0)} · disponible {money(available)}</p>
 {s.gainVsWhole>s.clearedSurplus&&<p>Seules les factures entièrement réglées alimentent le surplus transférable.</p>}
 {available>0&&<>
 <div className="cr-grid"><label>Caisse de départ<select value={from} onChange={e=>{setFrom(e.target.value);setTo("")}}>
 {cashes.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
 <label>Caisse de destination<select value={to} onChange={e=>setTo(e.target.value)}>
 <option value="">{REPACK_FUND} · par défaut</option>
 {cashes.filter(a=>a.id!==from&&a.name!==REPACK_FUND).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label></div>
 <Button size="xs" variant="accent" disabled={!from||(!to&&cashes.find(a=>a.id===from)?.name===REPACK_FUND)} onClick={()=>run(setAsideRepackSurplus,{id:s.op.id,fromAccountId:from,toAccountId:to||undefined})}>Transférer {money(available)}</Button>
 </>}
 </div>}
 </div>
}
