import BeforeAfterPage from "@/components/reports/BeforeAfterPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Avant et avec Cliva" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <BeforeAfterPage />;
}
