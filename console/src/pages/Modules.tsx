import { useState } from "react";
import { MODULE_VIEWS, moduleUse, type ModuleRow } from "../analytics";
import { useConsole } from "../ctx";
import { groupLabel, itemLabel } from "../labels";
import { addMonths, liveClinics, monthOf, today } from "../store";
import { Badge, Btn, Card, cx, inputCls, Kpi, monthLabel, saveFile } from "../ui";
import { csv } from "../analytics";

const num = (n: number) => n.toLocaleString("fr-FR");

/** Pages de Cliva réellement utilisées, et celles à améliorer. */
export default function Modules() {
  const { db, go } = useConsole();
  const [month, setMonth] = useState(addMonths(monthOf(today()), -1));
  const [clinicId, setClinicId] = useState("");
  const [view, setView] = useState<(typeof MODULE_VIEWS)[number]["key"]>("top");
  const { rows, reporting } = moduleUse(db, month, clinicId || undefined);
  const list = MODULE_VIEWS.find((v) => v.key === view)!.pick(rows);
  const name = (r: ModuleRow) => (r.id === "/" ? "Accueil" : itemLabel(r.key));
  const where = (r: ModuleRow) => (r.id === "/" ? "" : [groupLabel(r.group), r.parent ? itemLabel(r.parent) : ""].filter(Boolean).join(" › "));
  const opens = rows.reduce((s, r) => s + r.n, 0);
  const max = Math.max(1, ...rows.map((r) => r.n));
  const exportCsv = () => void saveFile(new Blob([csv([["Page", "Menu", "Ouvertures", "Mois d'avant", "Cliniques", "Cliniques qui y ont accès", "Personnes", "Enregistrements", "Refus", "Constat"], ...rows.map((r) => [name(r), where(r), r.n, r.prev ?? "", r.clinics, r.access, r.u, r.s, r.e, r.flags.map((f) => f.text).join(" / ")])])], { type: "text/csv;charset=utf-8" }), `cliva-modules-${month}.csv`);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl"><h1 className="text-2xl font-semibold text-ink">Modules utilisés</h1><p className="text-sm text-gray-500">Page par page, ce que les cliniques ouvrent vraiment, et ce qui mérite d&apos;être amélioré. Des nombres seulement : jamais un nom ni un dossier.</p></div>
        <Btn kind="outline" onClick={exportCsv}>Exporter (CSV)</Btn>
      </div>
      <div className="flex flex-wrap gap-3">
        <input type="month" aria-label="Mois" className={cx(inputCls, "max-w-44")} value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
        <select aria-label="Clinique" className={cx(inputCls, "max-w-72")} value={clinicId} onChange={(e) => setClinicId(e.target.value)}><option value="">Toutes les cliniques</option>{liveClinics(db).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </div>
      {!reporting ? (
        <Card><p className="text-sm text-gray-600">Aucune clinique n&apos;a envoyé ses pages utilisées pour {monthLabel(month)}. Le comptage commence quand la clinique a la version v124 de Cliva ou une plus récente.</p></Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Kpi label="Pages ouvertes" value={num(opens)} sub={`${reporting} clinique(s) comptée(s)`} />
            <Kpi label="Pages à améliorer" value={String(rows.filter((r) => r.flags.some((f) => f.kind === "refus" || f.kind === "baisse")).length)} sub="beaucoup de refus, ou en baisse" />
            <Kpi label="Pages jamais ouvertes" value={String(rows.filter((r) => r.n === 0 && r.access > 0).length)} sub="alors que les cliniques y ont accès" />
          </div>
          <Card>
            <div className="mb-3 flex flex-wrap gap-1.5" role="tablist">{MODULE_VIEWS.map((v) => <button key={v.key} type="button" role="tab" aria-selected={view === v.key} onClick={() => setView(v.key)} className={cx("rounded-full px-3 py-1.5 text-sm", view === v.key ? "bg-ink font-medium text-cream" : "bg-gray-100 text-gray-700")}>{v.label} ({v.pick(rows).length})</button>)}</div>
            <p className="mb-2 text-xs text-gray-500">{MODULE_VIEWS.find((v) => v.key === view)!.help}</p>
            {!list.length && <p className="py-4 text-sm text-gray-500">Rien dans cette liste pour ce mois.</p>}
            <ul className="divide-y divide-gray-100" data-testid="module-list">
              {list.map((r) => (
                <li key={r.id} className="py-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3"><p className="min-w-0 text-sm font-medium text-ink">{name(r)} <span className="font-normal text-gray-500">{where(r)}</span></p><p className="text-sm tabular-nums"><strong>{num(r.n)}</strong> ouverture{r.n > 1 ? "s" : ""}{r.delta !== null && <span className={cx("ms-1.5 text-xs", r.delta <= -40 ? "text-red-600" : "text-gray-500")}>{r.delta >= 0 ? "+" : "−"} {Math.abs(r.delta)} %</span>}</p></div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-gray-100"><div className="h-1.5 rounded-full bg-brand-500" style={{ width: `${(r.n / max) * 100}%` }} /></div>
                  <p className="mt-1.5 text-xs text-gray-500">{r.clinics} clinique(s) sur {r.access} · {r.u} personne(s) · {num(r.s)} enregistrement(s) · {num(r.e)} refus</p>
                  {(r.flags.length > 0 || r.reviews > 0) && <div className="mt-1.5 flex flex-wrap items-center gap-1.5">{r.flags.map((f) => <Badge key={f.kind} tone={f.kind === "refus" ? "red" : f.kind === "fort" ? "green" : "amber"}>{f.text}</Badge>)}{r.reviews > 0 && <button type="button" className="text-xs font-medium text-brand-700 underline" onClick={() => go("/retours")}>{r.reviews} avis à lire</button>}</div>}
                </li>
              ))}
            </ul>
          </Card>
          <p className="text-xs text-gray-500">Un refus est une action que Cliva n&apos;a pas acceptée : case oubliée, droit manquant, montant impossible. Beaucoup de refus au même endroit : l&apos;écran est à rendre plus clair. Ces chiffres montrent où regarder ; la raison se demande à la clinique.</p>
        </>
      )}
    </>
  );
}
