"use client";

/**
 * Avertissement 1 minute avant la déconnexion pour inactivité (v133). Un simple mouvement de souris ne prolonge pas
 * la session : seul le bouton « Rester connecté » le fait. La file d'envoi hors ligne n'est jamais perdue.
 */
export default function IdleWarning({ seconds, onStay }: { seconds: number; onStay: () => void }) {
  return (
    <div className="fixed inset-0 z-999999 flex items-center justify-center bg-gray-900/40 p-4" role="alertdialog" aria-modal="true" aria-labelledby="idle-warning-title" data-testid="idle-warning">
      <div className="w-full max-w-sm rounded-2xl border border-gray-200 bg-white p-5 shadow-theme-xl dark:border-gray-800 dark:bg-gray-900">
        <h2 id="idle-warning-title" className="text-base font-semibold text-gray-900 dark:text-white">
          Vous allez être déconnecté
        </h2>
        <p className="mt-1.5 text-sm text-gray-600 dark:text-gray-300">
          Vous n&apos;avez rien fait depuis un moment. Par sécurité, vous serez déconnecté dans <strong data-testid="idle-seconds">{seconds}</strong> seconde{seconds > 1 ? "s" : ""}. Vos actions en attente
          d&apos;envoi sont conservées.
        </p>
        <button type="button" onClick={onStay} className="mt-4 h-10 w-full rounded-lg bg-brand-500 text-sm font-medium text-white hover:bg-brand-600" data-testid="idle-stay">
          Rester connecté
        </button>
      </div>
    </div>
  );
}
