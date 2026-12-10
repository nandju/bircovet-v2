import type { Product } from "./types";

/**
 * Prix forfaitaires d'un produit : « 3 comprimés pour 1 500 F » au lieu de 3 × 700 F (traitement complet, cure).
 * Quand la quantité vendue correspond à un forfait, le prix unitaire devient le prix du forfait divisé par sa quantité.
 */
export function packFor(p: Pick<Product, "packPrices">, qty: number) {
  return (p.packPrices ?? []).find((x) => x.qty === qty);
}

export function unitPriceFor(p: Pick<Product, "salePrice" | "packPrices">, qty: number): number {
  const pack = packFor(p, qty);
  return pack ? pack.price / pack.qty : p.salePrice;
}

export function cleanPacks(list: Product["packPrices"]): Product["packPrices"] {
  const out = (list ?? []).filter((x) => Number.isInteger(x.qty) && x.qty >= 2 && x.qty <= 1000 && x.price > 0).map((x) => ({ qty: x.qty, price: Math.round(x.price), label: (x.label ?? "").trim().slice(0, 40) || undefined }));
  return out.length ? [...new Map(out.map((x) => [x.qty, x])).values()].sort((a, b) => a.qty - b.qty) : undefined;
}
