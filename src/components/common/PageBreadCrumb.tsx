"use client";

import { useNavTrail } from "@/hooks/useNavTrail";
import { Link } from "@/i18n/navigation";
import { useDemo } from "@/context/DemoStoreContext";
import { canOpenPath } from "@/layout/navigation";
import { ChevronLeftIcon } from "@/icons";
import { RecordLinksBar } from "./RecordLinks";

interface BreadcrumbProps {
  pageTitle: string;
  subtitle?: string;
  trail?: { label: string; href: string }[];
  actions?: React.ReactNode;
  /** Dossiers liés (client, patient, exploitation) : accès direct à leur fiche. */
  records?: { clientId?: string; patientId?: string; farmId?: string };
}

const Chevron = () => <ChevronLeftIcon className="size-3.5 rotate-180 rtl:rotate-0" />;

const PageBreadcrumb: React.FC<BreadcrumbProps> = ({ pageTitle, subtitle, trail = [], actions, records }) => {
  const prev = useNavTrail(pageTitle);
  const { can } = useDemo();
  return (
    <div className="mb-5 flex flex-col gap-3 sm:mb-6 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        {prev && (
          <Link href={prev.path} className="mb-2 inline-flex max-w-full items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-1 text-theme-xs font-medium text-gray-700 shadow-theme-xs transition hover:border-brand-300 hover:text-brand-700 print:hidden dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300" title={`Revenir à : ${prev.title}`}>
            <ChevronLeftIcon className="size-3.5 shrink-0 rtl:rotate-180" />
            <span className="truncate">Retour : {prev.title}</span>
          </Link>
        )}
        <nav aria-label="Fil d'Ariane" className="mb-1.5 print:hidden">
          <ol className="flex flex-wrap items-center gap-1 text-theme-xs text-gray-500 dark:text-gray-400">
            <li>
              <Link className="inline-flex items-center gap-1 hover:text-brand-600" href="/">
                Accueil
                <Chevron />
              </Link>
            </li>
            {trail.map((t) => (
              <li key={t.href}>
                {canOpenPath(can, t.href) ? (
                  <Link className="inline-flex items-center gap-1 hover:text-brand-600" href={t.href}>
                    {t.label}
                    <Chevron />
                  </Link>
                ) : (
                  // Section que ce profil n'ouvre pas : le nom reste, sans lien.
                  <span className="inline-flex items-center gap-1">
                    {t.label}
                    <Chevron />
                  </span>
                )}
              </li>
            ))}
            <li className="max-w-[60vw] truncate text-gray-700 dark:text-white/80">{pageTitle}</li>
          </ol>
        </nav>
        <h1 className="truncate text-xl font-semibold text-gray-800 dark:text-white/90">{pageTitle}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{subtitle}</p>}
        {records && <RecordLinksBar {...records} />}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 print:hidden">{actions}</div>}
    </div>
  );
};

export default PageBreadcrumb;
