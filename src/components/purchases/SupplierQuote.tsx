"use client";

import AppModal from "@/components/common/AppModal";
import { TextField } from "@/components/form/Field";
import { PrintHeader } from "@/components/print/PrintSheet";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { formatDate, formatXOF } from "@/lib/format";
import { recordSupplierQuote } from "@/lib/services/suppliersService";
import type { PurchaseOrder } from "@/lib/types";
import { useEffect, useState } from "react";
import DecimalInput from "@/components/form/input/DecimalInput";

/** Bon de commande pour le fournisseur : produits et quantités seulement. Il répond par son devis, avec ses prix du moment. */
export function SupplierOrderSheet({ po }: { po: PurchaseOrder }) {
  const { db } = useDemo();
  const sup = db.suppliers.find((s) => s.id === po.supplierId);
  return (
    <article className="mx-auto w-[190mm] bg-white p-[10mm] text-[11px] leading-snug text-gray-900">
      <PrintHeader forClient title={`Bon de commande n° ${po.code}`} />
      <p className="mt-3"><strong>À l&apos;attention de :</strong> {sup?.name ?? "—"}{sup?.phone ? ` · ${sup.phone}` : ""}</p>
      <p className="mt-1">Merci de nous adresser votre devis (prix et disponibilité) pour les produits suivants. Livraison souhaitée vers le {formatDate(po.expectedDate)}.</p>
      <table className="mt-3 w-full border-collapse">
        <thead><tr className="border-b-2 border-gray-800"><th className="py-1 text-start">N°</th><th className="py-1 text-start">Produit ou molécule</th><th className="py-1 text-end">Quantité</th></tr></thead>
        <tbody>
          {po.lines.filter((l) => l.quote?.status !== "indisponible").map((l, i) => {
            const p = db.products.find((x) => x.id === l.productId);
            return (
              <tr key={l.id} className="border-b border-gray-300">
                <td className="py-1.5">{i + 1}</td>
                <td className="py-1.5">{p ? `${p.name}${p.brandName && p.brandName !== p.name ? ` (${p.brandName})` : ""}` : `${l.label} — tout produit équivalent, merci de préciser`}</td>
                <td className="py-1.5 text-end">{l.qtyOrdered} {p ? p.stockUnit.toLowerCase() : ""}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {po.notes && <p className="mt-3 whitespace-pre-line">{po.notes}</p>}
      <p className="mt-8 text-end">Signature et cachet</p>
    </article>
  );
}

type Q = { status: "meme_prix" | "nouveau_prix" | "indisponible"; unitPrice: number; productId: string };

/** Devis du fournisseur reçu : même prix, nouveau prix ou indisponible, ligne par ligne. */
export function SupplierQuoteModal({ po, onClose }: { po: PurchaseOrder | null; onClose: () => void }) {
  const { db, run } = useDemo();
  const [ref, setRef] = useState("");
  const [q, setQ] = useState<Record<string, Q>>({});
  useEffect(() => {
    if (!po) return;
    setRef(po.supplierQuote?.ref ?? "");
    setQ(Object.fromEntries(po.lines.map((l) => [l.id, { status: l.quote?.status ?? "meme_prix", unitPrice: l.unitPrice, productId: l.productId }])));
  }, [po]);
  if (!po) return null;
  const total = po.lines.reduce((s, l) => s + (q[l.id]?.status === "indisponible" ? 0 : l.qtyOrdered * (q[l.id]?.status === "nouveau_prix" ? q[l.id]!.unitPrice : l.unitPrice)), 0);
  const save = () =>
    run(recordSupplierQuote, { id: po.id, ref, lines: po.lines.map((l) => ({ lineId: l.id, status: q[l.id]!.status, unitPrice: q[l.id]!.unitPrice, productId: !l.productId && q[l.id]!.productId ? q[l.id]!.productId : undefined })) }).ok && onClose();
  return (
    <AppModal isOpen onClose={onClose} size="lg" title={`Devis du fournisseur — ${po.code}`} description="Pour chaque produit : même prix, nouveau prix ou indisponible."
      footer={<><Button size="sm" variant="outline" onClick={onClose}>Annuler</Button><Button size="sm" onClick={save}>Enregistrer le devis</Button></>}>
      <div className="space-y-3">
        <TextField label="Référence du devis fournisseur" value={ref} onChange={setRef} placeholder="N° ou date du devis" />
        {po.lines.map((l) => {
          const p = db.products.find((x) => x.id === l.productId);
          const v = q[l.id];
          if (!v) return null;
          const set = (patch: Partial<Q>) => setQ((s) => ({ ...s, [l.id]: { ...v, ...patch } }));
          return (
            <div key={l.id} className="space-y-1.5 rounded-xl border border-gray-200 p-2.5 dark:border-gray-700">
              <p className="text-sm font-medium text-gray-800 dark:text-white/90">{p?.name ?? `${l.label} (à coter)`} · {l.qtyOrdered} {p?.stockUnit.toLowerCase() ?? ""} · estimé {formatXOF(l.unitPrice)}</p>
              <div className="flex flex-wrap items-center gap-3 text-sm">
                {(["meme_prix", "nouveau_prix", "indisponible"] as const).map((k) => (
                  <label key={k} className="flex items-center gap-1.5"><input type="radio" name={`q-${l.id}`} checked={v.status === k} onChange={() => set({ status: k })} />{k === "meme_prix" ? "Même prix" : k === "nouveau_prix" ? "Nouveau prix" : "Indisponible"}</label>
                ))}
                {v.status === "nouveau_prix" && <DecimalInput min={0} step={50} aria-label={`Nouveau prix ${p?.name ?? l.label}`} value={v.unitPrice} onChange={(e) => set({ unitPrice: Number(e.target.value) })} className="h-8 w-28 rounded-lg border border-gray-300 bg-transparent px-2 dark:border-gray-700" />}
              </div>
              {!l.productId && v.status !== "indisponible" && (
                <select aria-label="Produit proposé" value={v.productId} onChange={(e) => set({ productId: e.target.value })} className="h-8 w-full rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700">
                  <option value="">Produit proposé par le fournisseur : à rattacher au catalogue pour le réceptionner…</option>
                  {db.products.filter((x) => x.status === "actif").map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
              )}
            </div>
          );
        })}
        <p className="text-end text-sm font-semibold">Total du devis : {formatXOF(total)}{po.approval ? ` · validé par le DG : ${formatXOF(po.approval.amount)}` : ""}</p>
        {po.approval && total > po.approval.amount && <p className="text-theme-xs text-warning-700">Plus cher que le montant validé : la commande reviendra au DG.</p>}
      </div>
    </AppModal>
  );
}
