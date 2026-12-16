import ExpiredCostPage from "@/components/stock/ExpiredCostPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Périmés et pertes" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <ExpiredCostPage />;
}
