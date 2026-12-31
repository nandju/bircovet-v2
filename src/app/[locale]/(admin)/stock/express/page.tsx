import ExpressPage from "@/components/pharma/ExpressPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Vente express" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <ExpressPage />;
}
