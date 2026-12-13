import SharePage from "@/components/share/SharePage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Partager des fiches" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <SharePage />;
}
