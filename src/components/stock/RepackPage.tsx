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
import { allRepackStats, repackProjection, repackTotals, type RepackStats } from "@/lib/repack";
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
      {s.reachedAt && <RepackThreshold s={s} />}
      {s.remaining > 0 && kits.length > 0 && (
        <Can module="stock" action="update">
          <div className="mt-2 flex justify-end">
            <Button size="xs" variant="outline" onClick={() => onSurplus(s.op.childLotId)}>Envoyer le surplus vers une trousse ou caisse</Button>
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
        Les unités au détail sont des articles comme les autres : elles se vendent au comptoir et chaque vente est facturée normalement (FNE comprise). Cette page est un <strong>suivi interne de la marge</strong> ; elle ne change rien à la facturation.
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

/**
 * Prix du flacon atteint : le DG le constate (le flacon entier est « vendu » en gestion), puis met le surplus de côté
 * dans la caisse de reconditionnement. Chaque vente au détail reste une vente facturée normalement (FNE).
 */
function RepackThreshold({ s }: { s: RepackStats }) {
  const { db, run, user } = useDemo();
  const money = useMoney("stock");
  const isDg = user?.roleId === "dg";
  const cashes = db.accounts.filter((a) => a.type === "caisse" && a.name !== REPACK_FUND);
  const [from, setFrom] = useState(cashes[0]?.id ?? "");
  const toSetAside = Math.max(0, s.gainVsWhole) - (s.op.surplusSetAside ?? 0);
  return (
    <div data-testid="repack-threshold" className="mt-2 rounded-xl border border-accent-300 bg-accent-50 px-3 py-2 text-theme-sm text-brand-800">
      {!s.op.thresholdValidatedAt ? (
        <div className="flex flex-wrap items-center gap-2">
          <span>Le prix du conditionnement entier est atteint : à constater (comme la vente d&apos;un flacon entier).</span>
          {isDg && <Button size="xs" variant="accent" onClick={() => run(validateRepackThreshold, { id: s.op.id })}>Constater</Button>}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <span>Constaté le {formatDate(s.op.thresholdValidatedAt.slice(0, 10))}. Surplus mis de côté : <strong>{money(s.op.surplusSetAside ?? 0)}</strong>{toSetAside > 0 ? <> · <strong>{money(toSetAside)}</strong> à mettre de côté</> : null}.</span>
          {isDg && toSetAside > 0 && (
            <>
              <select aria-label="Depuis la caisse" value={from} onChange={(e) => setFrom(e.target.value)} className="h-8 rounded-lg border border-gray-300 bg-white px-2 text-theme-xs dark:border-gray-700 dark:bg-gray-900">
                {cashes.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
              <Button size="xs" variant="accent" onClick={() => run(setAsideRepackSurplus, { id: s.op.id, fromAccountId: from })}>Mettre de côté</Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
