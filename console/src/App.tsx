import { useCallback, useEffect, useState } from "react";
import { ConsoleCtx } from "./ctx";
import { can, load, reset, ROLE_LABEL, save, type Action } from "./store";
import type { ConsoleDB, Member } from "./types";
import { cx } from "./ui";
import Dashboard from "./pages/Dashboard";
import Clinics from "./pages/Clinics";
import ClinicPage from "./pages/ClinicPage";
import Licences from "./pages/Licences";
import Payments from "./pages/Payments";
import Plans from "./pages/Plans";
import Stats from "./pages/Stats";
import Team from "./pages/Team";
import Journal from "./pages/Journal";
import Ads from "./pages/Ads";
import Analyses from "./pages/Analyses";
import Trials from "./pages/Trials";
import ClivaWordmark from "../../src/components/common/ClivaWordmark";

const NAV: { path: string; label: string; need: Action }[] = [
  { path: "/", label: "Tableau de bord", need: "voir" },
  { path: "/cliniques", label: "Cliniques", need: "voir" },
  { path: "/essais", label: "Demandes d'essai", need: "voir" },
  { path: "/licences", label: "Clés de licence", need: "voir" },
  { path: "/paiements", label: "Paiements", need: "voir" },
  { path: "/statistiques", label: "Statistiques d'usage", need: "stats" },
  { path: "/analyses", label: "Analyses sanitaires", need: "stats" },
  { path: "/publicites", label: "Publicités", need: "voir" },
  { path: "/formules", label: "Formules", need: "voir" },
  { path: "/equipe", label: "Équipe et accès", need: "voir" },
  { path: "/journal", label: "Journal", need: "voir" },
];

const hashPath = () => (location.hash.replace(/^#/, "") || "/").split("?")[0]!;

export default function App() {
  const [db, setDb] = useState<ConsoleDB>(load);
  const [meId, setMeId] = useState<string | null>(() => sessionStorage.getItem("cliva.console.me"));
  const [path, setPath] = useState(hashPath);
  const [toasts, setToasts] = useState<{ id: number; msg: string; tone: "ok" | "err" }[]>([]);
  const [menu, setMenu] = useState(false);
  useEffect(() => save(db), [db]);
  useEffect(() => {
    const f = () => {
      setPath(hashPath());
      setMenu(false);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  const toast = useCallback((msg: string, tone: "ok" | "err" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
  }, []);
  const me = db.members.find((m) => m.id === meId && m.active);
  if (!me) return <Login db={db} onLogin={(id) => { sessionStorage.setItem("cliva.console.me", id); setMeId(id); }} onReset={() => setDb(reset())} />;
  const act: import("./ctx").Ctx["act"] = async (f) => {
    try {
      const [next, msg] = await f();
      setDb(next);
      toast(msg);
      return true;
    } catch (e) {
      toast(e instanceof Error ? e.message : "Action impossible.", "err");
      return false;
    }
  };
  const go = (p: string) => (location.hash = p);
  let page: React.ReactNode;
  const m = /^\/cliniques\/([^/]+)$/.exec(path);
  if (m) page = <ClinicPage id={decodeURIComponent(m[1]!)} />;
  else if (path === "/cliniques") page = <Clinics />;
  else if (path === "/licences") page = <Licences />;
  else if (path === "/paiements") page = <Payments />;
  else if (path === "/statistiques") page = can(me, "stats") ? <Stats /> : <p>Accès réservé.</p>;
  else if (path === "/analyses") page = can(me, "stats") ? <Analyses /> : <p>Accès réservé.</p>;
  else if (path === "/publicites") page = <Ads />;
  else if (path === "/essais") page = <Trials />;
  else if (path === "/formules") page = <Plans />;
  else if (path === "/equipe") page = <Team />;
  else if (path === "/journal") page = <Journal />;
  else page = <Dashboard />;
  return (
    <ConsoleCtx.Provider value={{ db, me, act, go, toast }}>
      <div className="min-h-screen lg:flex">
        <aside className={cx("fixed inset-y-0 start-0 z-40 w-64 bg-ink p-4 text-cream transition-transform lg:static lg:translate-x-0", menu ? "translate-x-0" : "-translate-x-full")}>
          <p className="flex items-end gap-2"><ClivaWordmark tone="light" className="h-8 w-auto" /><span className="mb-0.5 rounded-md bg-lime px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-ink uppercase">Console</span></p>
          <p className="mt-2 mb-5 text-xs text-cream/60">Espace de l&apos;éditeur, séparé des cliniques</p>
          <nav className="space-y-0.5">
            {NAV.filter((n) => can(me, n.need)).map((n) => {
              const active = n.path === "/" ? path === "/" : path.startsWith(n.path);
              return <a key={n.path} href={`#${n.path}`} className={cx("block rounded-lg px-3 py-2 text-sm font-medium", active ? "bg-lime text-ink" : "text-cream/80 hover:bg-white/10 hover:text-cream")}>{n.label}</a>;
            })}
          </nav>
          <div className="mt-6 border-t border-white/10 pt-4 text-xs text-cream/60">
            <p className="font-medium text-cream">{me.name}</p>
            <p>{ROLE_LABEL[me.role]}</p>
            <button type="button" className="mt-2 text-lime underline" onClick={() => { sessionStorage.removeItem("cliva.console.me"); setMeId(null); }}>Se déconnecter</button>
          </div>
        </aside>
        {menu && <div className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setMenu(false)} />}
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-gray-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
            <button type="button" onClick={() => setMenu(true)} aria-label="Menu" className="rounded-lg border border-gray-200 px-2.5 py-1 text-lg">☰</button>
            <ClivaWordmark className="h-6 w-auto" /><span className="text-sm font-semibold">Console</span>
          </header>
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">Démonstration : cliniques, montants et chiffres d&apos;exemple, clé de signature de démonstration. En production, la console se connecte au serveur de l&apos;éditeur.</div>
          <main className="mx-auto max-w-6xl space-y-5 p-4 md:p-6">{page}</main>
        </div>
      </div>
      <div className="fixed bottom-4 end-4 z-[60] space-y-2">
        {toasts.map((t) => <div key={t.id} role="status" className={cx("max-w-sm rounded-xl px-4 py-2.5 text-sm text-white shadow-lg", t.tone === "ok" ? "bg-ink" : "bg-red-600")}>{t.msg}</div>)}
      </div>
    </ConsoleCtx.Provider>
  );
}

function Login({ db, onLogin, onReset }: { db: ConsoleDB; onLogin: (id: string) => void; onReset: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <p className="flex items-end gap-2"><ClivaWordmark className="h-10 w-auto" /><span className="mb-1 rounded-md bg-ink px-1.5 py-0.5 text-xs font-bold tracking-wide text-lime uppercase">Console</span></p>
        <p className="mt-1 text-sm text-gray-600">Licences, abonnements, paiements et statistiques d&apos;usage des cliniques. Application séparée de Cliva.</p>
        <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">Démonstration : choisissez un profil. En production : e-mail, mot de passe et double authentification, comptes créés par le propriétaire.</p>
        <div className="mt-4 space-y-2">
          {db.members.filter((m) => m.active).map((m) => (
            <button key={m.id} type="button" onClick={() => onLogin(m.id)} className="flex w-full items-center justify-between rounded-xl border border-gray-200 px-4 py-3 text-start hover:border-brand-500 hover:bg-brand-50">
              <span><span className="block text-sm font-medium">{m.name}</span><span className="block text-xs text-gray-500">{m.email}</span></span>
              <span className="text-xs font-medium text-brand-700">{ROLE_LABEL[m.role]}</span>
            </button>
          ))}
        </div>
        <button type="button" onClick={onReset} className="mt-4 text-xs text-gray-500 underline">Remettre les données d&apos;exemple</button>
      </div>
    </div>
  );
}
