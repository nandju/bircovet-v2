import ToxPage from "@/components/tox/ToxPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Intoxications et antidotes" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <ToxPage />;
}
