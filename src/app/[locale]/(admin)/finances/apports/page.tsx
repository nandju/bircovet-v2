import FundingPage from "@/components/finances/FundingPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Apports et financements" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <FundingPage />;
}
