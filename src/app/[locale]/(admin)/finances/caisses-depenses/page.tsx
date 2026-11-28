import PettyCashPage from "@/components/finances/PettyCashPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Caisses de dépenses" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <PettyCashPage />;
}
