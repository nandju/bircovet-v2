import ReproCasePage from "@/components/repro/ReproCasePage";
import { initIdPage, type IdParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Dossier de reproduction" };

export default async function Page({ params }: IdParams) {
  const id = await initIdPage(params);
  return <ReproCasePage id={id} />;
}
