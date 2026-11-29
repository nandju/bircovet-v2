import BackupPage from "@/components/backup/BackupPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sauvegardes" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <BackupPage />;
}
