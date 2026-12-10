import WrittenReportsPage from "@/components/reports/WrittenReportsPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Comptes rendus" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <WrittenReportsPage />;
}
