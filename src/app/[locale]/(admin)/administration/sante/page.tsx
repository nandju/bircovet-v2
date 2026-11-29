import HealthPage from "@/components/admin/HealthPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Santé de l'application" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <HealthPage />;
}
