import GoogleAgendaPage from "@/components/gcal/GoogleAgendaPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Google Agenda" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <GoogleAgendaPage />;
}
