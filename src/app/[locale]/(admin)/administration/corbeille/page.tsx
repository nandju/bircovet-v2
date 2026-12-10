import TrashPage from "@/components/admin/TrashPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Corbeille et suppressions" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <TrashPage />;
}
