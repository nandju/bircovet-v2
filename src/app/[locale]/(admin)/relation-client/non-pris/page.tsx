import UntakenMedsPage from "@/components/crm/UntakenMedsPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Médicaments non pris" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <UntakenMedsPage />;
}
