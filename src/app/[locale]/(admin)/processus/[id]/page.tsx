import ProcessDetail from "@/components/processes/ProcessDetail";
import { initIdPage, type IdParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Fiche de process" };

export default async function Page({ params }: IdParams) {
  const id = await initIdPage(params);
  return <ProcessDetail id={id} />;
}
