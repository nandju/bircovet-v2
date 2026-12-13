import LitterPage from "@/components/litters/LitterPage";
import { initIdPage, type IdParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Portée" };

export default async function Page({ params }: IdParams) {
  const id = await initIdPage(params);
  return <LitterPage id={id} />;
}
