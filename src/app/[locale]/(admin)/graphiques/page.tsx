import ChartsPage from "@/components/charts/ChartsPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Graphiques" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <ChartsPage />;
}
