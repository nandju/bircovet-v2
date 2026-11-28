import ClinicUsePage from "@/components/stock/ClinicUsePage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Usage en clinique" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <ClinicUsePage />;
}
