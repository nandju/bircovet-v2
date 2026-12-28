"use client";

import PurposeChip from "@/components/pharma/PurposeChip";
import { noDoseReason, suggestDoses } from "@/lib/pharma/suggest";
import ComponentCard from "@/components/common/ComponentCard";
import Thumb from "@/components/common/Thumb";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { PillIcon, PlusIcon, TrashBinIcon } from "@/icons";
import { clinicProducts, clinicStock, fmtQty, injectionPrice } from "@/lib/clinicUse";
import { formatXOF, uid } from "@/lib/format";
import type { ConsultationInput } from "@/lib/services/consultationsService";
import type { AdministeredItem, Product } from "@/lib/types";
import { cn } from "@/utils";
import DecimalInput from "@/components/form/input/DecimalInput";

const ROUTES = ["IM", "SC", "IV", "Orale", "Locale", "Intramammaire"];
const ctl = "h-10 w-full rounded-lg border border-gray-300 bg-transparent px-2 text-sm text-gray-800 disabled:opacity-60 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

const actLabel = (p: Product | undefined, it: AdministeredItem) => `Injection — ${p?.brandName ?? p?.name ?? "produit"} (${fmtQty(it.qty)} ${p?.clinicUse?.unit ?? ""}, ${it.route})`;

/**
 * Soins administrés au cabinet pendant la consultation (injections…).
 * Chaque soin : tiré du flacon entamé, facturé au tarif de l'espèce, jamais imprimé sur l'ordonnance.
 */
export default function AdministeredEditor({ value: v, onChange, locked }: { value: ConsultationInput; onChange: (v: ConsultationInput) => void; locked?: boolean }) {
  const { db, establishment, today } = useDemo();
  const products = clinicProducts(db);
  const pt = db.patients.find((p) => p.id === v.patientId);
  const species = pt?.species;
  // Poids : celui de la consultation, sinon la dernière pesée du dossier.
  const kg = v.weightKg ?? (pt ? [...pt.vitals].sort((a, b) => b.date.localeCompare(a.date)).find((x) => x.weightKg)?.weightKg : undefined);
  const items = v.administered ?? [];
  const pOf = (id: string) => db.products.find((p) => p.id === id);

  /** Met à jour les soins et leurs lignes d'acte (même identifiant). */
  const apply = (next: AdministeredItem[]) => {
    const ids = new Set(next.map((x) => x.id));
    const prevIds = new Set(items.map((x) => x.id));
    let acts = v.acts.filter((a) => !prevIds.has(a.id) || ids.has(a.id));
    for (const it of next) {
      const line = { id: it.id, label: actLabel(pOf(it.productId), it), qty: 1, unitPrice: it.price };
      acts = acts.some((a) => a.id === it.id) ? acts.map((a) => (a.id === it.id ? line : a)) : [...acts, line];
    }
    onChange({ ...v, administered: next, acts });
  };
  const add = () => {
    const p = products[0];
    if (!p?.clinicUse) return;
    const qty = p.clinicUse.defaultQty ?? 1;
    apply([...items, { id: uid("adm"), productId: p.id, qty, route: "IM", price: injectionPrice(p.clinicUse, species, qty) }]);
  };
  const set = (id: string, patch: Partial<AdministeredItem>, reprice = false) =>
    apply(
      items.map((it) => {
        if (it.id !== id) return it;
        const n = { ...it, ...patch };
        if (patch.productId || patch.qty !== undefined) delete n.draws;
        const p = pOf(n.productId);
        if (reprice && p?.clinicUse) n.price = injectionPrice(p.clinicUse, species, n.qty);
        return n;
      }),
    );

  return (
    <ComponentCard
      title="Soins faits sur place"
      desc="Traitement immédiat (injections, perfusion…) : sorti des flacons entamés et facturé — jamais sur l'ordonnance"
      actions={!locked && products.length > 0 && <Button size="xs" variant="outline" startIcon={<PlusIcon />} onClick={add}>Injection</Button>}
    >
      {products.length === 0 && (
        <p className="text-theme-sm text-gray-500">
          Aucun produit n&apos;est réglé pour l&apos;usage en clinique. Dans la fiche d&apos;un injectable : <em>Modifier → Usage en clinique</em> (contenance du flacon, tarif par espèce). <Link href="/stock/usage-clinique" className="text-brand-600 underline">Usage en clinique</Link>
        </p>
      )}
      {items.length === 0 && products.length > 0 && <p className="text-theme-sm text-gray-500">Aucune injection pour cette consultation.</p>}
      <ul className="space-y-2">
        {items.map((it) => {
          const p = pOf(it.productId);
          const st = p && establishment ? clinicStock(db, p, establishment.id, today) : null;
          const unit = p?.clinicUse?.unit ?? "";
          const recorded = !!it.draws?.length;
          return (
            <li key={it.id} className="rounded-2xl border border-gray-200 p-2.5 dark:border-gray-700">
              <div className="flex items-center gap-2">
                <Thumb src={p?.photo} alt={p?.name ?? "?"} size="sm" fallback={<PillIcon className="size-4" />} />
                <select aria-label="Produit injecté" className={cn(ctl, "min-w-0 flex-1")} value={it.productId} disabled={locked} onChange={(e) => set(it.id, { productId: e.target.value }, true)}>
                  {products.map((x) => <option key={x.id} value={x.id}>{x.brandName ?? x.name}</option>)}
                </select>
                {!locked && (
                  <button type="button" onClick={() => apply(items.filter((x) => x.id !== it.id))} className="shrink-0 text-gray-400 hover:text-error-500" aria-label="Retirer l'injection">
                    <TrashBinIcon className="size-4" />
                  </button>
                )}
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <label className="text-[11px] text-gray-500">
                  Quantité ({unit})
                  <DecimalInput min={0} step="any" inputMode="decimal" className={ctl} value={Number.isFinite(it.qty) ? it.qty : ""} disabled={locked} onChange={(e) => set(it.id, { qty: Number(e.target.value) }, p?.clinicUse?.pricing === "unite")} />
                </label>
                <label className="text-[11px] text-gray-500">
                  Voie
                  <select className={ctl} value={it.route} disabled={locked} onChange={(e) => set(it.id, { route: e.target.value })}>
                    {ROUTES.map((r) => <option key={r}>{r}</option>)}
                  </select>
                </label>
                <label className="text-[11px] text-gray-500">
                  Prix facturé
                  <DecimalInput min={0} step={500} inputMode="numeric" className={ctl} value={Number.isFinite(it.price) ? it.price : ""} disabled={locked} onChange={(e) => set(it.id, { price: Number(e.target.value) })} />
                </label>
              </div>
              {(() => {
                const sugs = !locked && !recorded ? suggestDoses(db, p, species, kg, it.route) : [];
                if (!sugs.length) {
                  if (locked || recorded || !p) return null;
                  const why = kg ? noDoseReason(db, p, species) : "Pesez l'animal (constantes) pour obtenir la dose au poids.";
                  return why ? <p className="mt-1.5 text-[11px] text-gray-500">{why}</p> : null;
                }
                return sugs.map((sug, k) => {
                  const same = Math.abs(sug.qty - it.qty) < 0.005;
                  return (
                    <div key={k} data-testid="dose-suggestion" className="mt-2 flex flex-wrap items-center gap-2 rounded-xl bg-brand-25 px-3 py-1.5 text-theme-xs text-brand-800 dark:bg-brand-500/10 dark:text-brand-300">
                      <PurposeChip purpose={sug.purpose} sure={sug.sure} />
                      <span>Pour {kg?.toLocaleString("fr-FR")} kg : <strong>{sug.text}</strong> <span className="opacity-75">({sug.detail})</span></span>
                      {sug.warning && <span className="text-warning-700">{sug.warning}</span>}
                      {same ? <span className="font-medium">✓ quantité retenue</span> : <button type="button" onClick={() => set(it.id, { qty: sug.qty }, p?.clinicUse?.pricing === "unite")} className="rounded-full bg-accent-400 px-2.5 py-0.5 font-medium text-brand-800 hover:bg-accent-300">Prendre {sug.text}</button>}
                    </div>
                  );
                });
              })()}
              <p className="mt-1.5 text-[11px] text-gray-500">
                {p?.clinicUse && (p.clinicUse.pricing === "unite" ? `Tarif ${species ?? ""} : ${formatXOF(injectionPrice(p.clinicUse, species, 1))} par ${unit}` : `Tarif ${species ?? "par défaut"} : ${formatXOF(injectionPrice(p.clinicUse, species, it.qty))} l'injection`)}
                {recorded ? ` · prélevé (lot ${[...new Set(it.draws!.map((x) => x.lotRef))].join(", ")})` : st ? ` · en clinique : ${fmtQty(st.inOpen)} ${unit} entamé(s) + ${st.fullUnits} ${p!.stockUnit.toLowerCase()}(s) plein(s)` : ""}
                {!recorded && st && st.inOpen < it.qty && st.fullUnits > 0 ? ` · un nouveau ${p!.stockUnit.toLowerCase()} sera entamé` : ""}
                {!recorded && st && st.available < it.qty ? <strong className="text-error-600"> · stock insuffisant</strong> : null}
              </p>
            </li>
          );
        })}
      </ul>
      {items.length > 0 && <p className="text-[11px] text-gray-500">Le prélèvement dans les flacons se fait à l&apos;enregistrement de la consultation ; chaque injection devient une ligne d&apos;acte facturable.</p>}
    </ComponentCard>
  );
}
