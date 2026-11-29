import LicenceTrackingPage from "@/components/platform/LicenceTrackingPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Suivi des licences" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <LicenceTrackingPage />;
}
