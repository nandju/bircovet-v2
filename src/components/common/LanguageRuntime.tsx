"use client";

import { getUiLang, startRuntimeTranslation } from "@/i18n/runtime";
import { useEffect } from "react";

/** Applique la langue choisie sur cet appareil (français par défaut, anglais sur demande). */
export default function LanguageRuntime() {
  useEffect(() => {
    if (getUiLang() !== "en") return;
    document.documentElement.lang = "en";
    let stop: (() => void) | undefined;
    let cancelled = false;
    void import("@/i18n/en/dict").then(async ({ EN }) => {
      const words = await EN;
      if (!cancelled) stop = startRuntimeTranslation(words);
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);
  return null;
}
