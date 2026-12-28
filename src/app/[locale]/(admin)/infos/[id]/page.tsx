import ExtraPageView from "@/components/common/ExtraPageView";
import { initIdPage, type IdParams } from "@/i18n/page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Information" };

export default async function Page({ params }: IdParams) {
  const id = await initIdPage(params);
  return <ExtraPageView id={id} />;
}
