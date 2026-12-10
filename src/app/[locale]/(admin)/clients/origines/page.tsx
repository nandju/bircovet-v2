import AcquisitionPage from "@/components/clients/AcquisitionPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Origine des clients" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <AcquisitionPage />;
}
