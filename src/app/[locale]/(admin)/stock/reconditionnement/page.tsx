import RepackPage from "@/components/stock/RepackPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Reconditionnement" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <RepackPage />;
}
