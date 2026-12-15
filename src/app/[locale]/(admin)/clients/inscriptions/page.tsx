import PreRegistrationsPage from "@/components/clients/PreRegistrationsPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Pré-inscriptions" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <PreRegistrationsPage />;
}
