import LegacyImportPage from "@/components/clients/LegacyImportPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Reprise des dossiers" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <LegacyImportPage />;
}
