import TariffsPage from "@/components/billing/TariffsPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Tarifs des actes et forfaits" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <TariffsPage />;
}
