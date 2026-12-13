import MonthClosingPage from "@/components/finances/MonthClosingPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Clôture du mois" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <MonthClosingPage />;
}
