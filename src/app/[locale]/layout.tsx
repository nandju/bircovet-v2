import BrandingApplier from "@/components/common/BrandingApplier";
import LanguageRuntime from "@/components/common/LanguageRuntime";
import { DemoStoreProvider } from "@/context/DemoStoreContext";
import { SidebarProvider } from "@/context/SidebarContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { ToastProvider } from "@/context/ToastContext";
import { isRtl } from "@/i18n/languages";
import { type Locale, routing } from "@/i18n/routing";
import "flatpickr/dist/flatpickr.css";
import PwaRegister from "@/components/pwa/PwaRegister";
import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { DM_Sans, Inter, Outfit } from "next/font/google";
import { notFound } from "next/navigation";
import "simplebar-react/dist/simplebar.min.css";
import "../globals.css";

const outfit = Outfit({
  subsets: ["latin"],
});
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans" });

export const metadata: Metadata = {
  title: {
    template: "%s | Cliva",
    // NEXT_PUBLIC_API_URL est inlinée au build : « démonstration » n'apparaît
    // que dans le titre de la version sans API.
    default: process.env.NEXT_PUBLIC_API_URL ? "Cliva — Gestion vétérinaire" : "Cliva — Gestion vétérinaire (démonstration)",
  },
  description: process.env.NEXT_PUBLIC_API_URL
    ? "Cliva — plateforme de gestion de clinique vétérinaire."
    : "Cliva — logiciel de gestion de clinique ou de cabinet vétérinaire. Environnement de démonstration frontend avec données fictives.",
  // Application installable (PWA) : manifeste + icône et mode plein écran sur iPhone.
  manifest: "/manifest.webmanifest",
  applicationName: "Cliva",
  appleWebApp: { capable: true, title: "Cliva", statusBarStyle: "default" },
  icons: { apple: "/images/logo/cliva-192.png" },
};

export const viewport: Viewport = {
  themeColor: "#0E1822",
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function RootLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;

  if (!routing.locales.includes(locale as Locale)) {
    notFound();
  }

  setRequestLocale(locale);

  return (
    <html lang={locale} dir={isRtl(locale as Locale) ? "rtl" : "ltr"}>
      <body className={`${outfit.className} ${inter.variable} ${dmSans.variable} dark:bg-gray-900`}>
        <NextIntlClientProvider>
          <ThemeProvider>
            <ToastProvider>
              <DemoStoreProvider>
                <BrandingApplier />
                <PwaRegister />
                <LanguageRuntime />
                <SidebarProvider>{children}</SidebarProvider>
              </DemoStoreProvider>
            </ToastProvider>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
