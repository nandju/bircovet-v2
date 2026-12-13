import BonusPage from "@/components/finances/BonusPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Primes d'équipe" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <BonusPage />;
}
