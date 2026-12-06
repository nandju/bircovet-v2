import AdviceLibraryPage from "@/components/advice/AdviceLibraryPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Conseils aux propriétaires" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <AdviceLibraryPage />;
}
