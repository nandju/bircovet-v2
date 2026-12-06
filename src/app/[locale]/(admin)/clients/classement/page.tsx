import ClientRankingPage from "@/components/clients/ClientRankingPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Classement des clients" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <ClientRankingPage />;
}
