import ProcessesPage from "@/components/processes/ProcessesPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Fiches de process" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <ProcessesPage />;
}
