import BankPage from "@/components/finances/BankPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Banque" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <BankPage />;
}
