"use client";

import { cn } from "@/utils";

const SIZES = { xs: "size-7 rounded-lg text-[11px]", sm: "size-9 rounded-xl text-xs", md: "size-12 rounded-xl text-sm", lg: "size-20 rounded-2xl text-xl", xl: "size-28 rounded-3xl text-3xl" } as const;

/**
 * Miniature d'un animal, d'un produit ou d'un matériel. Sans photo : un pictogramme ou des initiales.
 * Les photos sont des images locales (data URL) déjà réduites.
 */
export default function Thumb({ src, alt, fallback, size = "sm", className }: { src?: string; alt: string; fallback?: React.ReactNode; size?: keyof typeof SIZES; className?: string }) {
  const initials = alt
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <span className={cn("relative inline-flex shrink-0 items-center justify-center overflow-hidden border border-gray-200 bg-gray-50 font-semibold text-gray-500 dark:border-gray-700 dark:bg-white/5 dark:text-gray-400", SIZES[size], className)}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- image locale (data URL), pas d'optimisation serveur possible
        <img src={src} alt={alt} loading="lazy" decoding="async" className="size-full object-cover" />
      ) : (
        <span aria-hidden>{fallback ?? initials}</span>
      )}
    </span>
  );
}
