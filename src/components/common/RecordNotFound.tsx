"use client";

import { Link } from "@/i18n/navigation";

/** Dossier introuvable (lien erroné, élément supprimé ou pas encore synchronisé) : explication et chemin de retour. */
export default function RecordNotFound({ what, href, list }: { what: string; href: string; list: string }) {
  return (
    <div role="status" data-testid="record-not-found" className="mx-auto max-w-xl rounded-3xl border border-gray-200 bg-white p-6 text-center shadow-cliva dark:border-gray-800 dark:bg-white/3">
      <p className="text-3xl" aria-hidden>🔎</p>
      <h2 className="mt-2 text-lg font-semibold text-gray-900 dark:text-white">{what} introuvable</h2>
      <p className="mt-1 text-theme-sm text-gray-600 dark:text-gray-400">Le lien est peut-être erroné, l&apos;élément a été supprimé (voir la corbeille), ou il n&apos;est pas encore arrivé sur ce poste : patientez quelques secondes si vous venez de le créer ailleurs.</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <Link href={href} className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600">Retour : {list}</Link>
        <Link href="/" className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300">Tableau de bord</Link>
      </div>
    </div>
  );
}
