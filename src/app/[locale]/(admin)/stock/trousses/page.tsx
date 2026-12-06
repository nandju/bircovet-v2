import KitsPage from "@/components/stock/KitsPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Trousses et caisses" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <KitsPage />;
}
