import RequestsPage from "@/components/requests/RequestsPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Appels et demandes" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <RequestsPage />;
}
