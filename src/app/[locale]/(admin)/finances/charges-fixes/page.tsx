import FixedChargesPage from "@/components/finances/FixedChargesPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Charges fixes" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <FixedChargesPage />;
}
