import LibraryPage from "@/components/library/LibraryPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Bibliothèque de liens" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <LibraryPage />;
}
