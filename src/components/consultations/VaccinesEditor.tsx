"use client";

import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { PlusIcon, TrashBinIcon } from "@/icons";
import { lotUsable } from "@/lib/calc";
import { addDays, formatDate, formatXOF, uid } from "@/lib/format";
import type { Product, VaccineGiven } from "@/lib/types";
import { cn } from "@/utils";
import DecimalInput from "@/components/form/input/DecimalInput";

const ctl = "h-10 w-full rounded-lg border border-gray-300 bg-transparent px-2 text-sm text-gray-800 disabled:opacity-60 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

/** Vaccins du stock, ceux de l'espèce d'abord. */
export function vaccineProducts(products: Product[], species?: string) {
  const s = (species ?? "").toLowerCase().slice(0, 4);
  const fits = (p: Product) => !!s && (p.targetSpecies ?? "").toLowerCase().includes(s);
  return products.filter((p) => p.category === "vaccin" && p.status === "actif" && !p.deleted).sort((a, b) => Number(fits(b)) - Number(fits(a)) || a.name.localeCompare(b.name, "fr"));
}

/**
 * Vaccins faits : choisis dans le stock. À l'enregistrement, la dose sort du stock (lot le plus proche de la péremption,
 * ou le lot choisi), le carnet est rempli avec le lot et le rappel, et une ligne de facture est créée. Jamais sur l'ordonnance.
 */
export default function VaccinesEditor({ items, onChange, species, date, locked, establishmentId }: { items: VaccineGiven[]; onChange: (next: VaccineGiven[]) => void; species?: string; date: string; locked?: boolean; establishmentId?: string }) {
  const { db, today, establishment } = useDemo();
  const est = establishmentId ?? establishment?.id;
  const products = vaccineProducts(db.products, species);
  const lotsOf = (productId: string) => db.lots.filter((l) => l.productId === productId && (!est || l.establishmentId === est) && lotUsable(l, today)).sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  const day = (date || today).slice(0, 10);
  const priceOf = (p: Product | undefined, qty: number) => Math.round((p?.salePrice ?? 0) * qty);
  const set = (id: string, patch: Partial<VaccineGiven>) =>
    onChange(
      items.map((it) => {
        if (it.id !== id) return it;
        const n = { ...it, ...patch };
        if (patch.productId && patch.productId !== it.productId) {
          n.lotId = undefined;
          n.price = priceOf(db.products.find((x) => x.id === patch.productId), n.qty);
        }
        return n;
      }),
    );
  const add = () => {
    const p = products.find((x) => lotsOf(x.id).length) ?? products[0];
    if (!p) return;
    onChange([...items, { id: uid("vg"), productId: p.id, qty: 1, price: priceOf(p, 1) }]);
  };

  return (
    <div data-testid="vaccines-editor" className="space-y-2">
      {products.length === 0 && <p className="text-theme-sm text-gray-500">Aucun vaccin dans le catalogue : créez l&apos;article (catégorie « Vaccin ») dans Stock.</p>}
      {items.length === 0 && products.length > 0 && <p className="text-theme-sm text-gray-500">Aucun vaccin fait pour l&apos;instant.</p>}
      <ul className="space-y-2">
        {items.map((it) => {
          const p = db.products.find((x) => x.id === it.productId);
          const lots = lotsOf(it.productId);
          const stock = lots.reduce((s, l) => s + l.qtyAvailable, 0);
          const done = !!it.draws?.length;
          const unit = (p?.stockUnit ?? "dose").toLowerCase();
          return (
            <li key={it.id} className="rounded-2xl border border-gray-200 p-2.5 dark:border-gray-700">
              <div className="flex items-center gap-2">
                <select aria-label="Vaccin" className={cn(ctl, "min-w-0 flex-1")} value={it.productId} disabled={locked} onChange={(e) => set(it.id, { productId: e.target.value })}>
                  {products.map((x) => <option key={x.id} value={x.id}>{x.brandName ?? x.name}</option>)}
                </select>
                {!locked && (
                  <button type="button" onClick={() => onChange(items.filter((x) => x.id !== it.id))} className="shrink-0 text-gray-400 hover:text-error-500" aria-label="Retirer le vaccin">
                    <TrashBinIcon className="size-4" />
                  </button>
                )}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-[1.7fr_0.8fr_1fr_1.3fr]">
                <label className="text-[11px] text-gray-500">
                  Lot
                  <select aria-label="Lot du vaccin" className={ctl} value={it.lotId ?? ""} disabled={locked || done} onChange={(e) => set(it.id, { lotId: e.target.value || undefined })}>
                    <option value="">Péremption la plus proche</option>
                    {lots.map((l) => <option key={l.id} value={l.id}>{l.ref} · exp. {formatDate(l.expiryDate)} · {l.qtyAvailable}</option>)}
                  </select>
                </label>
                <label className="text-[11px] text-gray-500">
                  Quantité ({unit})
                  <DecimalInput aria-label="Quantité de vaccin" min={1} step={1} inputMode="numeric" className={ctl} value={Number.isFinite(it.qty) ? it.qty : ""} disabled={locked} onChange={(e) => set(it.id, { qty: Number(e.target.value), price: priceOf(p, Number(e.target.value)) })} />
                </label>
                <label className="text-[11px] text-gray-500">
                  Prix facturé
                  <DecimalInput aria-label="Prix du vaccin" min={0} step={500} inputMode="numeric" className={ctl} value={Number.isFinite(it.price) ? it.price : ""} disabled={locked} onChange={(e) => set(it.id, { price: Number(e.target.value) })} />
                </label>
                <label className="text-[11px] text-gray-500">
                  Prochain rappel
                  <input aria-label="Prochain rappel" type="date" className={ctl} value={it.nextDue ?? ""} disabled={locked} onChange={(e) => set(it.id, { nextDue: e.target.value || undefined })} />
                </label>
              </div>
              {!locked && (
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-gray-500">Rappel dans :</span>
                  {[["3 semaines", 21], ["4 semaines", 28], ["6 mois", 182], ["1 an", 365]].map(([label, n]) => (
                    <button key={label} type="button" onClick={() => set(it.id, { nextDue: addDays(day, n as number) })} className={cn("rounded-full border px-2 py-0.5", it.nextDue === addDays(day, n as number) ? "border-brand-500 bg-brand-50 text-brand-700" : "border-gray-300 text-gray-600 hover:bg-gray-50 dark:border-gray-700")}>{label}</button>
                  ))}
                  {it.nextDue && <button type="button" onClick={() => set(it.id, { nextDue: undefined })} className="text-gray-500 underline">aucun</button>}
                </div>
              )}
              <p className="mt-1 text-[11px] text-gray-500">
                {done ? `Sorti du stock (lot ${it.draws!.map((x) => x.lotRef).join(", ")}) et inscrit au carnet.` : `En stock : ${stock} ${unit}(s)`}
                {!done && stock < it.qty && <strong className="text-error-600"> · stock insuffisant</strong>}
                {p && ` · tarif ${formatXOF(p.salePrice)} / ${unit}`}
              </p>
            </li>
          );
        })}
      </ul>
      {!locked && products.length > 0 && (
        <Button size="xs" variant="outline" startIcon={<PlusIcon />} onClick={add}>
          Ajouter un vaccin
        </Button>
      )}
    </div>
  );
}
