"use client";

import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { WifiIcon, WifiOffIcon } from "@/icons";
import { cn } from "@/utils";
import HeaderPopover from "./HeaderPopover";

/** Indicateur de connexion + bascule du mode hors ligne SIMULÉ. */
export default function ConnectionToggle() {
  const { session, setOffline, db, server } = useDemo();
  if (server) return <ServerStatusChip />;
  const pending = db.syncQueue.filter((o) => o.status !== "synchronise").length;
  return (
    <HeaderPopover
      className="sm:w-80"
      trigger={({ toggle, open }) => (
        <button
          onClick={toggle}
          aria-expanded={open}
          title={session.offline ? "Mode hors ligne — Simulation" : "Connecté (simulé)"}
          className={cn(
            "relative flex h-10 items-center gap-1.5 rounded-full border px-3 text-theme-xs font-medium lg:h-11",
            session.offline ? "border-warning-300 bg-warning-50 text-warning-700 dark:border-warning-700 dark:bg-warning-500/10 dark:text-warning-300" : "border-brand-200 bg-brand-25 text-brand-700 dark:border-brand-800 dark:bg-brand-500/10 dark:text-brand-300",
          )}
        >
          {session.offline ? <WifiOffIcon className="size-4" /> : <WifiIcon className="size-4" />}
          <span className="hidden 2xl:inline">{session.offline ? "Hors ligne (simulé)" : "En ligne (simulé)"}</span>
          {pending > 0 && <span className="rounded-full bg-warning-500 px-1.5 text-[10px] text-white">{pending}</span>}
        </button>
      )}
    >
      {(close) => (
        <div className="space-y-3 p-2">
          <p className="text-sm font-medium text-gray-800 dark:text-white/90">{session.offline ? "Mode hors ligne — Simulation" : "Connexion normale (simulée)"}</p>
          <p className="text-theme-xs text-gray-500 dark:text-gray-400">
            Le mode hors ligne permet de tester la saisie de notes et rapports en attente de synchronisation. Les crédits, changements de politique financière, validations de facture et ajustements de stock sensibles sont bloqués. Ce n&apos;est pas un système de synchronisation réel.
          </p>
          {pending > 0 && <p className="text-theme-xs font-medium text-warning-700 dark:text-warning-400">{pending} opération(s) en attente ou en conflit.</p>}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => {
                setOffline(!session.offline);
                close();
              }}
              className={cn("rounded-lg px-3 py-2 text-sm font-medium text-white", session.offline ? "bg-brand-500 hover:bg-brand-600" : "bg-warning-500 hover:bg-warning-600")}
            >
              {session.offline ? "Simuler le retour de connexion" : "Passer hors ligne (simulation)"}
            </button>
            <Link href="/administration/demo#synchronisation" onClick={close} className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5">
              File de synchronisation
            </Link>
          </div>
        </div>
      )}
    </HeaderPopover>
  );
}

/** Avec le serveur de la clinique : état réel de la synchronisation de ce poste. */
function ServerStatusChip() {
  const { server, syncNow } = useDemo();
  if (!server) return null;
  const label = !server.online ? "Hors ligne" : server.pending ? "Envoi…" : "Synchronisé";
  return (
    <HeaderPopover
      className="sm:w-80"
      trigger={({ toggle, open }) => (
        <button
          onClick={toggle}
          aria-expanded={open}
          title={`Serveur de la clinique : ${label}`}
          className={cn(
            "relative flex h-10 items-center gap-1.5 rounded-full border px-3 text-theme-xs font-medium lg:h-11",
            !server.online ? "border-warning-300 bg-warning-50 text-warning-700 dark:border-warning-700 dark:bg-warning-500/10 dark:text-warning-300" : "border-success-200 bg-success-50 text-success-700 dark:border-success-800 dark:bg-success-500/10 dark:text-success-300",
          )}
        >
          {server.online ? <WifiIcon className="size-4" /> : <WifiOffIcon className="size-4" />}
          <span className="hidden 2xl:inline">{label}</span>
          {server.pending > 0 && <span className="rounded-full bg-warning-500 px-1.5 text-[10px] text-white">{server.pending}</span>}
        </button>
      )}
    >
      {(close) => (
        <div className="space-y-3 p-2">
          <p className="text-sm font-medium text-gray-800 dark:text-white/90">Serveur de la clinique : {label.toLowerCase()}</p>
          <p className="text-theme-xs text-gray-500 dark:text-gray-400">
            {!server.online
              ? "Le serveur ne répond pas. Vous pouvez continuer : ce que vous saisissez est gardé sur ce poste et partira au retour du réseau. Une opération que le serveur refuse ensuite (stock déjà pris par un autre poste, par exemple) est annulée avec un message."
              : server.pending
                ? `${server.pending} opération(s) en cours d'envoi.`
                : "Tout ce qui est fait sur ce poste est enregistré sur le serveur ; les changements des autres postes arrivent toutes les 5 secondes."}
          </p>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => void syncNow()} className="rounded-lg bg-brand-500 px-3 py-2 text-sm font-medium text-white hover:bg-brand-600">Synchroniser maintenant</button>
            <Link href="/administration/serveur" onClick={close} className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5">
              Serveur et postes
            </Link>
          </div>
        </div>
      )}
    </HeaderPopover>
  );
}
