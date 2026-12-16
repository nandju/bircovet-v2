import PreRegForm from "@/components/clients/PreRegForm";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

export const metadata: Metadata = {
  title: "Inscription",
  description: "Enregistrez vos coordonnées, votre animal et le motif de votre venue.",
};

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <PreRegForm />;
}
