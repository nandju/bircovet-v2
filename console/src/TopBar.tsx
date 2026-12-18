import { useEffect, useRef, useState } from "react";
import { health } from "./analytics";
import { useConsole } from "./ctx";
import { cover, ROLE_LABEL, today } from "./store";
import { cx, Icon } from "./ui";
import ClivaWordmark from "../../src/components/common/ClivaWordmark";

/** Barre du haut : recherche d'une clinique, ce qui attend (cloche), date et profil. */
export default function TopBar({ onMenu }: { onMenu: () => void }) {
  const { db, me, go } = useConsole();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<"search" | "bell" | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const f = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(null); };
    document.addEventListener("mousedown", f);
    return () => document.removeEventListener("mousedown", f);
  }, []);
  const t = today();
  const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const hits = q.trim() ? db.clinics.filter((c) => norm(`${c.name} ${c.city} ${c.code} ${c.contactName}`).includes(norm(q.trim()))).slice(0, 8) : [];
  const todo = [
    ...db.clinics.filter((c) => c.status === "actif" && cover(c, t, db.graceDays).state === "en_retard").map((c) => ({ key: `r-${c.id}`, tone: "red", text: `${c.name} : abonnement en retard`, href: `/cliniques/${c.id}` })),
    ...db.clinics.filter((c) => c.status === "actif" && cover(c, t, db.graceDays).state === "a_renouveler").map((c) => ({ key: `a-${c.id}`, tone: "amber", text: `${c.name} : à renouveler`, href: `/cliniques/${c.id}` })),
    ...(db.trials ?? []).filter((x) => x.status === "en_attente").map((x) => ({ key: `t-${x.request.id}`, tone: "blue", text: `Essai demandé : ${x.request.org || x.request.name}`, href: "/essais" })),
    ...db.clinics.filter((c) => (c.status === "actif" || c.status === "interne") && health(db, c, t).level === "a_risque").map((c) => ({ key: `h-${c.id}`, tone: "amber", text: `${c.name} : santé à risque`, href: `/cliniques/${c.id}` })),
  ];
  const initials = me.name.replace(/^Dr\.?\s+/i, "").split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return (
    <header ref={box} className="sticky top-0 z-20 border-b border-gray-200/80 bg-[#f7f5f0]/90 px-4 py-3 backdrop-blur md:px-6">
      <div className="mx-auto flex max-w-7xl items-center gap-3">
        <button type="button" onClick={onMenu} aria-label="Ouvrir le menu" className="rounded-xl border border-gray-200 bg-white px-2.5 py-1.5 text-lg lg:hidden">☰</button>
        <span className="lg:hidden"><ClivaWordmark className="h-6 w-auto" /></span>
        <div className="relative min-w-0 flex-1 max-sm:hidden">
          <span className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-gray-400 [&>svg]:size-4">{Icon.search}</span>
          <input value={q} onChange={(e) => { setQ(e.target.value); setOpen("search"); }} onFocus={() => setOpen("search")} onKeyDown={(e) => { if (e.key === "Enter" && hits[0]) { go(`/cliniques/${hits[0].id}`); setQ(""); setOpen(null); } }}
            placeholder="Chercher une clinique, une ville, un code…" aria-label="Chercher une clinique" className="h-10 w-full max-w-md rounded-full border border-gray-200 bg-white ps-9 pe-4 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100" />
          {open === "search" && hits.length > 0 && (
            <ul className="absolute top-12 z-30 w-full max-w-md overflow-hidden rounded-2xl border border-gray-200 bg-white py-1 shadow-xl">
              {hits.map((c) => (
                <li key={c.id}><button type="button" onClick={() => { go(`/cliniques/${c.id}`); setQ(""); setOpen(null); }} className="flex w-full items-center justify-between gap-3 px-4 py-2 text-start text-sm hover:bg-gray-50"><span className="min-w-0 truncate font-medium">{c.name}</span><span className="shrink-0 text-xs text-gray-500">{c.code} · {c.city}</span></button></li>
              ))}
            </ul>
          )}
        </div>
        <p className="hidden text-sm text-gray-500 xl:block">{new Date(`${t}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}</p>
        <div className="relative ms-auto sm:ms-0">
          <button type="button" onClick={() => setOpen(open === "bell" ? null : "bell")} aria-label={`${todo.length} sujet(s) à traiter`} aria-expanded={open === "bell"} className="relative flex size-10 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 [&>svg]:size-5">
            {Icon.bell}
            {todo.length > 0 && <span className="absolute -end-1 -top-1 min-w-5 rounded-full bg-red-500 px-1 text-center text-[11px] leading-5 font-semibold text-white">{todo.length}</span>}
          </button>
          {open === "bell" && (
            <div className="absolute end-0 top-12 z-30 w-80 rounded-2xl border border-gray-200 bg-white p-2 shadow-xl">
              <p className="px-2 py-1 text-xs font-medium text-gray-500">À traiter</p>
              {todo.length ? (
                <ul className="max-h-80 overflow-y-auto">
                  {todo.map((x) => (
                    <li key={x.key}><button type="button" onClick={() => { go(x.href); setOpen(null); }} className="flex w-full items-start gap-2 rounded-xl px-2 py-2 text-start text-sm hover:bg-gray-50">
                      <span className={cx("mt-1.5 size-2 shrink-0 rounded-full", x.tone === "red" ? "bg-red-500" : x.tone === "amber" ? "bg-amber-500" : "bg-brand-500")} />{x.text}
                    </button></li>
                  ))}
                </ul>
              ) : <p className="px-2 py-3 text-sm text-gray-500">Rien à traiter.</p>}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="flex size-10 items-center justify-center rounded-full bg-ink text-sm font-semibold text-lime" aria-hidden>{initials}</span>
          <span className="hidden min-w-0 leading-tight md:block"><span className="block truncate text-sm font-medium text-ink">{me.name}</span><span className="block text-xs text-gray-500">{ROLE_LABEL[me.role]}</span></span>
        </div>
      </div>
    </header>
  );
}
