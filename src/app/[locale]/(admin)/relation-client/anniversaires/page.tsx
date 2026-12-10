import BirthdaysPage from "@/components/crm/BirthdaysPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Anniversaires des animaux" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <BirthdaysPage />;
}
