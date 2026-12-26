"use client";

import AppModal from "@/components/common/AppModal";
import ComponentCard from "@/components/common/ComponentCard";
import { CheckField, SelectField, TextField } from "@/components/form/Field";
import { PrintFrame, PrintHeader } from "@/components/print/PrintSheet";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { CIQUAL_NOTE, CIQUAL_SOURCE, DANGER_SOURCE, flagsOf, MAIN_COLS, numOf, rawOf, searchCiqual, showOf, worstFlag, type Ciqual, type CiqualFood, type Danger } from "@/lib/ciqual";
import { formatDate } from "@/lib/format";
import { downloadBlob, exportCsv } from "@/utils/export";
import { xlsxBlob } from "@/utils/xlsx";
import { cn } from "@/utils";
import { useDeferredValue, useMemo, useState } from "react";

export const DangerChip = ({ level }: { level?: Danger }) =>
  level ? <span className={cn("inline-block shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium", level === "toxique" ? "bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300" : "bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300")}>{level === "toxique" ? "Toxique" : "Prudence"}</span> : null;

const SHOWN = ["kcal", "prot", "lip", "gluc", "ca", "p"];
const SHORT: Record<string, string> = { kcal: "kcal", prot: "Protéines", lip: "Lipides", gluc: "Glucides", ca: "Calcium", p: "Phosphore" };
const PAGE = 40;
const PRINT_MAX = 200;

/** Aliments de la table Ciqual : recherche, fiche complète, sélection, export Excel, CSV et PDF. */
export default function CiqualBrowser({ c, picked, setPicked, onUse }: { c: Ciqual; picked: string[]; setPicked: (l: string[]) => void; onUse: (foods: CiqualFood[]) => void }) {
  const { db, today } = useDemo();
  const [q, setQ] = useState("");
  const [group, setGroup] = useState("");
  const [sort, setSort] = useState("");
  const [safe, setSafe] = useState(false);
  const [all, setAll] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [view, setView] = useState<CiqualFood | null>(null);
  const [print, setPrint] = useState(false);
  const dq = useDeferredValue(q);

  const rows = useMemo(() => {
    let l = searchCiqual(c, dq, group);
    if (safe) l = l.filter((f) => worstFlag(flagsOf(c, f)) !== "toxique");
    if (sort) l = l.map((f) => [f, numOf(rawOf(c, f, sort))] as const).filter((x) => x[1] !== undefined).sort((a, b) => b[1]! - a[1]!).map((x) => x[0]);
    return l;
  }, [c, dq, group, safe, sort]);
  const col = (k: string) => c.cols[c.index[k]!]!;
  const extra = sort && !SHOWN.includes(sort) ? [sort] : [];
  const cols = [...SHOWN, ...extra];
  const chosen = picked.map((x) => c.byCode.get(x)).filter((x): x is CiqualFood => !!x);
  const out = chosen.length ? chosen : rows;
  const keys = all ? c.cols.map((x) => x[0]) : [...new Set([...MAIN_COLS, ...extra])];
  const toggle = (code: string) => setPicked(picked.includes(code) ? picked.filter((x) => x !== code) : [...picked, code]);

  const head = ["Code Ciqual", "Aliment", "Groupe", "Alerte chien et chat", ...keys.map((k) => `${col(k)[1]} (${col(k)[2]})`)];
  const cell = (raw: string) => (raw === "" ? null : raw === "t" || raw[0] === "<" ? showOf(raw) : Number(raw));
  const data = () => out.map((f) => {
    const flags = flagsOf(c, f);
    return [f.code, f.name, f.group, flags.map((x) => `${x.level === "toxique" ? "TOXIQUE" : "Prudence"} : ${x.why}`).join(" "), ...keys.map((k) => cell(rawOf(c, f, k)))];
  });
  const about = [
    ["Source", CIQUAL_SOURCE],
    ["Extrait le", formatDate(today)],
    ["Par", db.settings.clinicName],
    ["Unités", "Valeurs pour 100 g d'aliment tel que décrit (cru ou cuit selon le nom)."],
    ["Cases vides", "Constituant non mesuré : ce n'est pas zéro. « < x » : présent sous ce seuil. « traces » : quantité infime."],
    ["Limites", CIQUAL_NOTE],
    ["Alertes chien et chat", `Ajoutées par Cliva, absentes de la table de l'Anses. ${DANGER_SOURCE}`],
  ];
  const file = `aliments-ciqual-${today}`;
  const excel = () => downloadBlob(xlsxBlob([
    { name: "Aliments", rows: [head, ...data()], widths: [12, 46, 26, 40, ...keys.map(() => 15)] },
    { name: "Source", rows: [["Information", "Détail"], ...about], widths: [24, 110] },
  ]), `${file}.xlsx`);
  const csv = () => exportCsv(file, head, [...data().map((r) => r.map((v) => (typeof v === "number" ? String(v).replace(".", ",") : v))), [], ["", CIQUAL_SOURCE], ["", `Extrait le ${formatDate(today)}`]]);

  return (
    <ComponentCard title="Ingrédients (table Ciqual)" desc={`${c.foods.length.toLocaleString("fr-FR")} aliments et 74 constituants, pour 100 g. Pour le chien et le chat : les aliments dangereux sont signalés.`}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <TextField label="Chercher un aliment" value={q} onChange={(x) => { setQ(x); setLimit(PAGE); }} placeholder="poulet, riz, carotte, sardine…" />
        <SelectField label="Groupe" value={group} onChange={(x) => { setGroup(x); setLimit(PAGE); }} options={c.groups.map((g) => ({ value: g, label: g }))} allowEmpty placeholder="Tous les groupes" />
        <SelectField label="Classer par richesse en" value={sort} onChange={(x) => { setSort(x); setLimit(PAGE); }} options={c.cols.map((x) => ({ value: x[0], label: `${x[1]} (${x[2]})` }))} allowEmpty placeholder="Meilleure correspondance" />
      </div>
      <div className="mt-2"><CheckField label="Masquer les aliments toxiques pour le chien ou le chat" checked={safe} onChange={setSafe} /></div>

      <div className="mt-3 rounded-2xl bg-gray-50 p-3 dark:bg-white/3">
        <p className="text-sm text-gray-700 dark:text-gray-300">
          {chosen.length ? <><strong>{chosen.length} aliment{chosen.length > 1 ? "s" : ""} coché{chosen.length > 1 ? "s" : ""}</strong> · <button type="button" className="text-brand-600 hover:underline dark:text-brand-400" onClick={() => setPicked([])}>tout décocher</button></> : <>{rows.length.toLocaleString("fr-FR")} aliment{rows.length > 1 ? "s" : ""} : cochez ceux à exporter, ou exportez toute la liste.</>}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {chosen.length > 0 && <Button size="sm" onClick={() => onUse(chosen)}>Ajouter à la ration</Button>}
          <Button size="sm" variant="outline" disabled={!out.length} onClick={excel}>Excel</Button>
          <Button size="sm" variant="outline" disabled={!out.length} onClick={() => setPrint(true)}>PDF</Button>
          <Button size="sm" variant="ghost" disabled={!out.length} onClick={csv}>CSV</Button>
          <CheckField label="Exporter les 74 constituants (Excel et CSV)" checked={all} onChange={setAll} />
        </div>
      </div>

      <ul className="mt-3 divide-y divide-gray-100 dark:divide-gray-800" data-testid="ciqual-list">
        {rows.slice(0, limit).map((f) => {
          const w = worstFlag(flagsOf(c, f));
          return (
            <li key={f.code} className="flex items-start gap-3 py-2.5">
              <input type="checkbox" aria-label={`Cocher ${f.name}`} checked={picked.includes(f.code)} onChange={() => toggle(f.code)} className="mt-1 size-4.5 shrink-0 rounded border-gray-300 text-brand-500" />
              <button type="button" onClick={() => setView(f)} className="min-w-0 flex-1 text-start">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="font-medium text-gray-900 dark:text-white">{f.name}</span><DangerChip level={w} /></span>
                <span className="mt-0.5 flex flex-wrap gap-x-3 text-theme-xs text-gray-600 tabular-nums dark:text-gray-400">
                  {cols.map((k) => <span key={k} className={cn(k === sort && "font-semibold text-gray-900 dark:text-white")}>{SHORT[k] ?? col(k)[1]} {showOf(rawOf(c, f, k))}{k === "kcal" ? "" : ` ${col(k)[2]}`}</span>)}
                </span>
              </button>
            </li>
          );
        })}
        {!rows.length && <li className="py-6 text-sm text-gray-500">Aucun aliment trouvé. Essayez un mot plus simple (« bœuf » plutôt que « bœuf haché maigre »).</li>}
      </ul>
      {rows.length > limit && <Button size="sm" variant="outline" onClick={() => setLimit(limit + PAGE * 2)}>Afficher la suite ({(rows.length - limit).toLocaleString("fr-FR")} autres)</Button>}
      <p className="mt-3 text-theme-xs text-gray-500">Source : {CIQUAL_SOURCE} {CIQUAL_NOTE}</p>

      {view && <FoodSheet c={c} f={view} onClose={() => setView(null)} onUse={() => { onUse([view]); setView(null); }} />}

      <PrintFrame open={print} onClose={() => setPrint(false)} landscape title="Composition des aliments">
        <PrintHeader title="Composition des aliments" sub={`Valeurs pour 100 g · ${formatDate(today)}`} />
        {out.length > PRINT_MAX && <p className="mt-2 font-medium">{PRINT_MAX} premiers aliments sur {out.length}. Pour la liste entière, utilisez l&apos;export Excel.</p>}
        <table className="mt-3 w-full border-collapse text-[9.5px] leading-tight">
          <thead><tr className="border-b border-gray-500 align-bottom"><th className="py-1 pe-2 text-start">Aliment</th>{["kcal", "eau", "prot", "lip", "gluc", "fibres", "ca", "p", "na", "k", "mg", "fe", "zn", ...extra].map((k) => <th key={k} className="px-1 text-end">{SHORT[k] ?? col(k)[1]}<span className="block font-normal">{k === "kcal" ? "" : col(k)[2]}</span></th>)}</tr></thead>
          <tbody>
            {out.slice(0, PRINT_MAX).map((f) => {
              const w = worstFlag(flagsOf(c, f));
              return <tr key={f.code} className="border-b border-gray-200"><td className="py-1 pe-2">{f.name}{w && <strong> ({w === "toxique" ? "toxique chien ou chat" : "prudence"})</strong>}</td>{["kcal", "eau", "prot", "lip", "gluc", "fibres", "ca", "p", "na", "k", "mg", "fe", "zn", ...extra].map((k) => <td key={k} className="px-1 text-end whitespace-nowrap tabular-nums">{showOf(rawOf(c, f, k))}</td>)}</tr>;
            })}
          </tbody>
        </table>
        <p className="mt-3 text-[9.5px]">Source : {CIQUAL_SOURCE} — : non mesuré. {CIQUAL_NOTE} Alertes chien et chat ajoutées par Cliva ({DANGER_SOURCE})</p>
      </PrintFrame>
    </ComponentCard>
  );
}

/** Fiche complète d'un aliment : les 74 constituants, par famille. */
function FoodSheet({ c, f, onClose, onUse }: { c: Ciqual; f: CiqualFood; onClose: () => void; onUse: () => void }) {
  const flags = flagsOf(c, f);
  const groups = ["Énergie", "Composants", "Glucides", "Lipides", "Minéraux", "Vitamines"];
  return (
    <AppModal isOpen onClose={onClose} size="lg" title={f.name} description={`${f.group}${f.sub && f.sub !== f.group ? ` · ${f.sub}` : ""}${f.sci ? ` · ${f.sci}` : ""} · code Ciqual ${f.code}`}
      footer={<><Button size="sm" variant="outline" onClick={onClose}>Fermer</Button><Button size="sm" disabled={worstFlag(flags) === "toxique"} onClick={onUse}>Ajouter à la ration</Button></>}>
      {flags.map((x) => <p key={x.why} className={cn("mb-2 rounded-xl px-3 py-2 text-sm", x.level === "toxique" ? "bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300" : "bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300")}>{x.level === "toxique" ? "Toxique. " : "Prudence. "}{x.why}</p>)}
      <p className="mb-2 text-theme-xs text-gray-500">Pour 100 g. Un tiret veut dire « non mesuré », pas « zéro ».</p>
      <div className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
        {groups.map((g) => (
          <section key={g}>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white">{g}</h3>
            <dl className="mt-1 divide-y divide-gray-100 text-sm dark:divide-gray-800">
              {c.cols.filter((x) => x[3] === g).map((x) => {
                const raw = rawOf(c, f, x[0]);
                return <div key={x[0]} className={cn("flex justify-between gap-3 py-1", raw === "" && "text-gray-400")}><dt className="min-w-0">{x[1]}</dt><dd className="shrink-0 tabular-nums">{showOf(raw)}{raw !== "" && raw !== "t" ? ` ${x[2]}` : ""}</dd></div>;
              })}
            </dl>
          </section>
        ))}
      </div>
      <p className="mt-3 text-theme-xs text-gray-500">Source : {CIQUAL_SOURCE}</p>
    </AppModal>
  );
}
