import { useCallback, useEffect, useState } from "react";
import { ConsoleCtx } from "./ctx";
import { can, cover, jobLate, load, reset, ROLE_LABEL, save, staleClinics, today, type Action } from "./store";
import type { ConsoleDB, Member } from "./types";
import { cx, Icon } from "./ui";
import TopBar from "./TopBar";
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
import Openings from "./pages/Openings";
import Feedback from "./pages/Feedback";
import Modules from "./pages/Modules";
import Maintenance from "./pages/Maintenance";
import ClivaWordmark from "../../src/components/common/ClivaWordmark";

const NAV: { group: string; items: { path: string; label: string; need: Action; icon: React.ReactNode; badge?: (db: ConsoleDB) => number }[] }[] = [
  { group: "Pilotage", items: [
    { path: "/", label: "Tableau de bord", need: "voir", icon: Icon.home },
    { path: "/statistiques", label: "Statistiques d'usage", need: "stats", icon: Icon.chart },
    { path: "/analyses", label: "Analyses sanitaires", need: "stats", icon: Icon.pulse },
  ] },
  { group: "Clients", items: [
    { path: "/cliniques", label: "Cliniques", need: "voir", icon: Icon.clinic },
    { path: "/essais", label: "Demandes d'essai", need: "voir", icon: Icon.trial, badge: (db) => (db.trials ?? []).filter((t) => t.status === "en_attente").length },
    { path: "/publicites", label: "Publicités", need: "voir", icon: Icon.ad },
  ] },
  { group: "Abonnements", items: [
    { path: "/paiements", label: "Paiements", need: "voir", icon: Icon.wallet, badge: (db) => db.clinics.filter((c) => c.status === "actif" && cover(c, today(), db.graceDays).state === "en_retard").length },
    { path: "/maintenance", label: "Maintenance", need: "voir", icon: Icon.wrench, badge: (db) => (db.jobs ?? []).filter((j) => jobLate(j)).length },
    { path: "/licences", label: "Clés de licence", need: "voir", icon: Icon.key },
    { path: "/formules", label: "Formules", need: "voir", icon: Icon.plan },
  ] },
  { group: "Produit", items: [
    { path: "/modules", label: "Modules utilisés", need: "stats", icon: Icon.pulse },
    { path: "/ouverture", label: "Ouvert ou fermé", need: "voir", icon: Icon.toggle, badge: (db) => staleClinics(db).length },
    { path: "/retours", label: "Avis des pilotes", need: "voir", icon: Icon.chat, badge: (db) => (db.feedback ?? []).filter((f) => f.status === "nouveau").length },
  ] },
  { group: "Équipe", items: [
    { path: "/equipe", label: "Équipe et accès", need: "voir", icon: Icon.team },
    { path: "/journal", label: "Journal", need: "voir", icon: Icon.log },
  ] },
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
  else if (path === "/modules") page = can(me, "stats") ? <Modules /> : <p>Accès réservé.</p>;
  else if (path === "/ouverture") page = <Openings />;
  else if (path === "/maintenance") page = <Maintenance />;
  else if (path === "/retours") page = <Feedback />;
  else if (path === "/journal") page = <Journal />;
  else page = <Dashboard />;
  return (
    <ConsoleCtx.Provider value={{ db, me, act, go, toast }}>
      <div className="min-h-screen lg:flex">
        <div className="lg:w-64 lg:shrink-0 lg:bg-ink">
        <aside className={cx("fixed inset-y-0 start-0 z-40 flex w-64 flex-col overflow-y-auto bg-ink p-4 text-cream transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0", menu ? "translate-x-0" : "-translate-x-full")}>
          <p className="flex items-end gap-2 px-2"><ClivaWordmark tone="light" className="h-8 w-auto" /><span className="mb-0.5 rounded-md bg-lime px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-ink uppercase">Console</span></p>
          <p className="mt-2 mb-5 px-2 text-xs text-cream/50">Espace de l&apos;éditeur, séparé des cliniques</p>
          <nav className="flex-1 space-y-5" aria-label="Menu">
            {NAV.map((g) => {
              const items = g.items.filter((n) => can(me, n.need));
              if (!items.length) return null;
              return (
                <div key={g.group}>
                  <p className="mb-1.5 px-3 text-[11px] font-medium text-cream/40">{g.group}</p>
                  <div className="space-y-0.5">
                    {items.map((n) => {
                      const active = n.path === "/" ? path === "/" : path.startsWith(n.path);
                      const count = n.badge?.(db) ?? 0;
                      return (
                        <a key={n.path} href={`#${n.path}`} aria-current={active ? "page" : undefined} className={cx("flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition [&>svg]:size-[18px] [&>svg]:shrink-0", active ? "bg-lime text-ink shadow-sm" : "text-cream/75 hover:bg-white/8 hover:text-cream")}>
                          {n.icon}<span className="min-w-0 flex-1 truncate">{n.label}</span>
                          {count > 0 && <span className={cx("rounded-full px-1.5 text-[11px] leading-5 font-semibold", active ? "bg-ink text-lime" : "bg-red-500 text-white")}>{count}</span>}
                        </a>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </nav>
          <div className="mt-6 rounded-2xl bg-white/5 p-3 text-xs text-cream/60">
            <p className="font-medium text-cream">{me.name}</p>
            <p>{ROLE_LABEL[me.role]}</p>
            <button type="button" className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-lime px-3 py-2 text-sm font-semibold text-ink [&>svg]:size-4" onClick={() => { sessionStorage.removeItem("cliva.console.me"); setMeId(null); }}>{Icon.logout} Se déconnecter</button>
          </div>
        </aside>
        </div>
        {menu && <div className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setMenu(false)} />}
        <div className="min-w-0 flex-1">
          <TopBar onMenu={() => setMenu(true)} />
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">Démonstration : cliniques, montants et chiffres d&apos;exemple, clé de signature de démonstration. En production, la console se connecte au serveur de l&apos;éditeur.</div>
          <main className="mx-auto max-w-7xl space-y-5 p-4 md:p-6">{page}</main>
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
