import NutritionPage from "@/components/nutrition/NutritionPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Alimentation chien et chat" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <NutritionPage />;
}
