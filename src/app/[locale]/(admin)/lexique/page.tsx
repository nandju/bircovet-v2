import LexiconPage from "@/components/share/LexiconPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Lexique vétérinaire" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <LexiconPage />;
}
