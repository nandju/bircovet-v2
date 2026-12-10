import DailyReportPage from "@/components/reports/DailyReportPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Rapport du jour" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <DailyReportPage />;
}
