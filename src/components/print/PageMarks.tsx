"use client";

import { useDemo } from "@/context/DemoStoreContext";
import { clinicContacts } from "@/lib/clinicContacts";

const css = (s: string) => `"${s.replace(/[\\"]/g, "\\$&").replace(/</g, "\\3c ").replace(/\s+/g, " ").trim()}"`;

/**
 * Rappel de la clinique et numéro de page dans les marges de CHAQUE page imprimée (Chrome, Edge, Android).
 * Un navigateur qui ne connaît pas ces marges garde l'en-tête en haut et le pied à la fin du document.
 */
export default function PageMarks({ title, landscape }: { title: string; landscape?: boolean }) {
  const { db, establishment } = useDemo();
  const cc = clinicContacts(db, establishment);
  const clinic = db.settings.clinicName || db.settings.legalName || cc.name;
  const font = "font: 8pt sans-serif; color: #667085;";
  const rules = `@page { size: A4 ${landscape ? "landscape" : "portrait"}; margin: 12mm 12mm 16mm;
    @top-left { content: ${css(clinic)}; ${font} }
    @top-right { content: ${css(title)}; ${font} }
    @bottom-left { content: ${css([clinic, cc.phone].filter(Boolean).join(" · "))}; ${font} }
    @bottom-right { content: "Page " counter(page) " / " counter(pages); ${font} }
  }
  @page :first { @top-left { content: none } @top-right { content: none } }`;
  return <style dangerouslySetInnerHTML={{ __html: rules }} />;
}
