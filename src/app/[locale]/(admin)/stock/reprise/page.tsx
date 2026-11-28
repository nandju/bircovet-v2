import StockEntryPage from "@/components/stock/StockEntryPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Reprise du stock" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <StockEntryPage />;
}
