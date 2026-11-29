import OrganisationPage from "@/components/organisation/OrganisationPage";
import { initPage, type LocaleParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Organisation" };

export default async function Page({ params }: LocaleParams) {
  await initPage(params);
  return <OrganisationPage />;
}
