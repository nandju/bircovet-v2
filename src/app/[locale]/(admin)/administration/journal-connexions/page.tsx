import LoginLogPage from "@/components/admin/LoginLogPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Journal des connexions" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <LoginLogPage />;
}
