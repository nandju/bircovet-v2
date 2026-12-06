import TrainingContactsPage from "@/components/trainings/TrainingContactsPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Annuaire des participants" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <TrainingContactsPage />;
}
