import ClinicalCasesPage from "@/components/consultations/ClinicalCasesPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Cas cliniques" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <ClinicalCasesPage />;
}
