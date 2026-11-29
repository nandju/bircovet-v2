import NutritionSearchPage from "@/components/stock/NutritionSearchPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Recherche par composition" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <NutritionSearchPage />;
}
