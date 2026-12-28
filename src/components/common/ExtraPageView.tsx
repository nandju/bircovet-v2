"use client";

import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { useDemo } from "@/context/DemoStoreContext";
import { extraPages } from "@/lib/opening";

/** Page d'information écrite par l'éditeur dans sa console : texte simple et lien, jamais de code. */
export default function ExtraPageView({ id }: { id: string }) {
  useDemo();
  const p = extraPages().find((x) => x.id === id);
  if (!p) return <div className="space-y-4"><PageBreadcrumb pageTitle="Information" /><p className="text-theme-sm text-gray-500">Cette page n&apos;est plus proposée.</p></div>;
  return (
    <div className="space-y-4">
      <PageBreadcrumb pageTitle={p.label} subtitle="Page proposée par l'éditeur de Cliva" />
      <ComponentCard title={p.label}>
        <div className="max-w-2xl space-y-3 text-base leading-relaxed text-gray-800 dark:text-gray-200" data-testid="extra-page">
          {p.text.split(/\n{2,}/).map((x, i) => <p key={i} className="whitespace-pre-line">{x}</p>)}
        </div>
        {p.link && <a href={p.link} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex h-11 items-center rounded-lg bg-brand-500 px-4 text-sm font-medium text-white hover:bg-brand-600">{p.linkLabel || "Ouvrir le lien"}</a>}
      </ComponentCard>
    </div>
  );
}
