import ProductComparePage from "@/components/stock/ProductComparePage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Comparateur de produits" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <ProductComparePage />;
}
