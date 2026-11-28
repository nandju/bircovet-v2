"use client";

import { useDemo } from "@/context/DemoStoreContext";
import { externalPartners, interactionMatrix, positionsOf } from "@/lib/organisation";
import { cn } from "@/utils";

/** Qui travaille avec qui : matrice des postes, échanges internes et partenaires extérieurs. */
export default function Interactions({ paper }: { paper?: boolean }) {
  const { db } = useDemo();
  const pos = positionsOf(db);
  const m = interactionMatrix(db);
  const ext = externalPartners(db);
  const title = (id: string) => pos.find((p) => p.id === id)?.title ?? "?";
  const pairs = [...m.entries()].map(([k, subjects]) => ({ a: k.split("|")[0], b: k.split("|")[1], subjects: [...new Set(subjects)] }));
  const th = paper ? "border border-gray-400 px-1 py-0.5" : "border border-gray-200 px-2 py-1.5 dark:border-gray-700";
  const h = paper ? "mt-4 text-[12px] font-semibold" : "mt-6 text-sm font-semibold text-gray-800 dark:text-white/90";
  if (!pos.length) return <p className="text-sm text-gray-500">Créez d&apos;abord les postes de l&apos;organigramme.</p>;
  return (
    <div className={paper ? "text-[10px]" : "text-theme-sm"}>
      <h4 className={cn(h, "mt-0")}>Matrice des interactions internes</h4>
      <div className={cn(!paper && "overflow-x-auto")}>
        <table className="mt-2 border-collapse">
          <thead>
            <tr>
              <th className={cn(th, "text-start")}>Poste</th>
              {pos.map((p, i) => <th key={p.id} className={cn(th, "w-10 text-center")} title={p.title}>{i + 1}</th>)}
            </tr>
          </thead>
          <tbody>
            {pos.map((p, i) => (
              <tr key={p.id}>
                <th className={cn(th, "text-start font-normal whitespace-nowrap")}><span className="me-1 font-semibold">{i + 1}.</span>{p.title}</th>
                {pos.map((q) => {
                  const subj = p.id === q.id ? undefined : m.get([p.id, q.id].sort().join("|"));
                  return (
                    <td key={q.id} className={cn(th, "text-center", p.id === q.id && (paper ? "bg-gray-200" : "bg-gray-100 dark:bg-white/5"))} title={subj?.join(" · ")}>
                      {subj ? <span className={cn("inline-block size-2.5 rounded-full", paper ? "bg-gray-800" : "bg-brand-500")} /> : null}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h4 className={h}>Échanges entre postes</h4>
      {pairs.length ? (
        <ul className={cn("mt-2", paper ? "space-y-0.5" : "space-y-1.5")}>
          {pairs.map((x) => (
            <li key={`${x.a}${x.b}`}>
              <span className="font-medium">{title(x.a)} ↔ {title(x.b)}</span> : {x.subjects.join(" ; ")}
            </li>
          ))}
        </ul>
      ) : <p className="mt-2 text-gray-500">Aucune interaction interne saisie dans les fiches de poste.</p>}
      <h4 className={h}>Partenaires extérieurs</h4>
      {ext.length ? (
        <div className={cn(!paper && "overflow-x-auto")}>
          <table className="mt-2 w-full border-collapse">
            <thead><tr><th className={cn(th, "text-start")}>Partenaire</th><th className={cn(th, "text-start")}>Poste</th><th className={cn(th, "text-start")}>Pour</th><th className={cn(th, "text-start")}>Fréquence</th></tr></thead>
            <tbody>
              {ext.flatMap((e) =>
                e.items.map((it, j) => (
                  <tr key={`${e.partner}-${j}`}>
                    {j === 0 && <td className={cn(th, "align-top font-medium")} rowSpan={e.items.length}>{e.partner}</td>}
                    <td className={th}>{title(it.positionId)}</td>
                    <td className={th}>{it.subject}</td>
                    <td className={th}>{it.frequency ?? "—"}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
      ) : <p className="mt-2 text-gray-500">Aucun partenaire extérieur saisi.</p>}
    </div>
  );
}
