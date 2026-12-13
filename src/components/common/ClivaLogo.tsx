"use client";

import { LogoMark } from "@/icons";
import ClivaWordmark from "./ClivaWordmark";
import { useDemo } from "@/context/DemoStoreContext";
import { DEFAULT_BRANDING } from "@/lib/branding";
import { cn } from "@/utils";

/** Logo de la plateforme — reflète la personnalisation (nom, logo, slogan) des paramètres. */
export default function ClivaLogo({ compact = false, hideSlogan = false, className, light = false, size = "md" }: { compact?: boolean; hideSlogan?: boolean; className?: string; light?: boolean; size?: "sm" | "md" | "lg" }) {
  const { db } = useDemo();
  const branding = db?.settings.branding ?? DEFAULT_BRANDING;
  const name = branding.platformName || DEFAULT_BRANDING.platformName;
  // Le slogan enregistré commence souvent par le nom (« Cliva — … ») : on évite la répétition sous le nom.
  // Ancien slogan par défaut (avant v80) : remplacé par la formule « clinique ou cabinet ».
  const savedSlogan = /^\s*(cliva\s*[—–:-]\s*)?la clinique vétérinaire qui avance avec vous\.?\s*$/i.test(branding.slogan || "") ? "" : branding.slogan;
  const rawSlogan = savedSlogan || DEFAULT_BRANDING.slogan || "La clinique ou le cabinet vétérinaire qui avance avec vous.";
  const stripped = rawSlogan.replace(new RegExp(`^\\s*${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*[—–:-]\\s*`, "i"), "");
  const slogan = stripped.charAt(0).toUpperCase() + stripped.slice(1);
  const logo = branding.logoDataUrl;

  const markSize = size === "sm" ? "size-8" : size === "lg" ? "size-12" : "size-9";
  // Sans logo personnalisé et sous le nom Cliva : le logo officiel (lettres + symbole).
  if (!logo && name.trim().toLowerCase() === "cliva") {
    if (compact) return <LogoMark className={cn(markSize, "shrink-0", className)} aria-label="Cliva" />;
    const h = size === "sm" ? "h-7" : size === "lg" ? "h-12" : "h-9";
    return (
      <span className={cn("inline-flex flex-col items-start gap-1", className)}>
        {light ? (
          <ClivaWordmark tone="light" className={cn(h, "w-auto")} />
        ) : (
          <>
            <ClivaWordmark tone="dark" className={cn(h, "w-auto dark:hidden")} />
            <ClivaWordmark tone="light" className={cn(h, "hidden w-auto dark:block")} />
          </>
        )}
        {!hideSlogan && slogan && <span className={cn("line-clamp-2 max-w-48 text-[11px] leading-snug font-medium", light ? "text-white/70" : "text-gray-500 dark:text-gray-400")}>{slogan}</span>}
      </span>
    );
  }
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- logo personnalisé (data URL local)
        <img src={logo} alt={name} className={cn(markSize, "shrink-0 rounded-lg object-contain")} />
      ) : (
        <LogoMark className={cn(markSize, "shrink-0")} />
      )}
      {!compact && (
        <span className="flex min-w-0 flex-col">
          <span className={cn("text-lg leading-tight font-bold tracking-wide", light ? "text-white" : "text-gray-900 dark:text-white")}>{name.toUpperCase()}</span>
          {!hideSlogan && slogan && (
            <span className={cn("line-clamp-2 max-w-44 text-[11px] leading-snug font-medium", light ? "text-white/70" : "text-gray-500 dark:text-gray-400")}>{slogan}</span>
          )}
        </span>
      )}
    </span>
  );
}
