import SignInForm from "@/components/auth/SignInForm";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

export const metadata: Metadata = {
  title: "Connexion",
  description: process.env.NEXT_PUBLIC_API_URL ? "Connexion à la plateforme Cliva." : "Connexion à la plateforme Cliva (démonstration).",
};

export default async function SignIn({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <SignInForm />;
}
