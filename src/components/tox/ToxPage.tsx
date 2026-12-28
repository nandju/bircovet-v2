"use client";

import AnimalSwitch from "@/components/common/AnimalSwitch";
import PilotStrip from "@/components/common/PilotStrip";
import { zoneOpen } from "@/components/common/Zone";
import AppModal from "@/components/common/AppModal";
import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { CheckField, NumberField, SelectField, TextField } from "@/components/form/Field";
import { PrintFrame, PrintHeader } from "@/components/print/PrintSheet";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useQueryParam } from "@/hooks/useQueryFlag";
import { clientName, userName } from "@/lib/calc";
import { formatDate, normalize } from "@/lib/format";
import { validateTox, withdrawTox } from "@/lib/services/toxService";
import { bigUnit, ODD_CONC, oddToxConc, SPECIES_LABEL, TOX, TOX_DRUGS, TOX_SOURCES, toxAmount, toxHash, toxLastValidation, toxSpeciesOf, toxStock, toxValidationOf, toxWeightWarning, usableToxDoses, type ToxDomain, type ToxDose, type ToxSource, type ToxSpecies } from "@/lib/tox";
import { WAIT } from "@/lib/tox/farm";
import type { ToxValidation } from "@/lib/types";
import { cn } from "@/utils";
import { useEffect, useMemo, useState } from "react";

const nf = (x: number, max = 3) => x.toLocaleString("fr-FR", { maximumFractionDigits: Math.abs(x) >= 100 ? 0 : Math.abs(x) >= 10 ? 1 : max });
const range = (d: ToxDose) => `${d.min === d.max ? nf(d.min) : `${nf(d.min)} à ${nf(d.max)}`} ${d.unit}`;
const q2 = (x: number, unit: string) => { const [n, u] = bigUnit(x, unit); return `${nf(n)} ${u}`; };
const KINDS = { antidote: "Antidotes", vomir: "Faire vomir", charbon: "Fixer le toxique" } as const;
const WEIGHTS: Record<ToxSpecies, number[]> = { chien: [2, 5, 10, 15, 20, 30, 40, 50], chat: [1, 2, 3, 4, 5, 6, 7], bovin: [50, 100, 200, 300, 400, 500], ovin: [10, 20, 30, 40, 50, 60], caprin: [10, 15, 20, 30, 40, 50], porcin: [10, 25, 50, 100, 150, 200], cheval: [100, 150, 200, 300, 400, 500], volaille: [1, 2, 3] };
const Src = ({ k }: { k: ToxSource }) => <a className="text-[11px] text-gray-500 underline" href={TOX_SOURCES[k].url} target="_blank" rel="noopener noreferrer">{TOX_SOURCES[k].label}</a>;

/** Intoxications : produits, signes, antidotes et posologies validées par la clinique. Chien et chat, ou élevage. */
export default function ToxPage({ domain = "compagnie" }: { domain?: ToxDomain }) {
  const farm = domain === "elevage";
  const content = TOX[domain];
  const { db, user, run } = useDemo();
  const [species, setSpecies] = useState<ToxSpecies>(content.species[0]!);
  const [kg, setKg] = useState(NaN);
  const [count, setCount] = useState(1);
  const [pid, setPid] = useState("");
  const [q, setQ] = useState("");
  const [validate, setValidate] = useState(false);
  const [print, setPrint] = useState(false);
  const animals = useMemo(() => db.patients.filter((p) => !p.archived && p.vitalStatus === "vivant" && toxSpeciesOf(p.species)).sort((a, b) => a.name.localeCompare(b.name)).map((p) => ({ value: p.id, label: `${p.name} · ${p.species} · ${clientName(db, p.ownerId)}` })), [db]);
  const pt = db.patients.find((p) => p.id === pid);
  const last = pt?.vitals.filter((x) => x.weightKg > 0).sort((a, b) => b.date.localeCompare(a.date))[0];
  const choose = (id: string) => {
    setPid(id);
    const p = db.patients.find((x) => x.id === id);
    const sp = p && toxSpeciesOf(p.species);
    if (!p || !sp) return;
    setSpecies(sp);
    setKg(p.vitals.filter((x) => x.weightKg > 0).sort((a, b) => b.date.localeCompare(a.date))[0]?.weightKg ?? NaN);
  };
  const param = useQueryParam("patient");
  useEffect(() => {
    if (param) choose(param);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [param]);
  const v = toxValidationOf(db, domain);
  // « Antidotes et posologies » peut être fermé ou mis à l'essai par l'éditeur ; produits et signes restent visibles.
  const dosesOpen = zoneOpen("z:antidotes");
  const doses = dosesOpen ? usableToxDoses(db, species) : [];
  const isVet = user?.roleId === "dg" || user?.roleId === "vet";
  const words = normalize(q).split(/\s+/).filter(Boolean);
  const products = content.products.filter((p) => (!p.species || p.species.includes(species)) && words.every((w) => normalize(`${p.name} ${p.examples} ${p.signs}`).includes(w)));
  const warn = Number.isFinite(kg) ? toxWeightWarning(species, kg) : undefined;
  const go = (id: string) => document.getElementById(`dose-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });

  return (
    <div className="space-y-4">
      <PageBreadcrumb pageTitle="Intoxications et antidotes" subtitle={farm ? "Animaux d'élevage : produits toxiques, signes, antidotes et posologies" : "Chien et chat : produits toxiques, signes, antidotes et posologies"} trail={[{ label: "Toutes espèces", href: farm ? "/exploitations/intoxications" : "/intoxications" }]} />
      <AnimalSwitch page="intoxications" farm={farm} />
      <ComponentCard title={farm ? "Animaux" : "Animal"}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className={cn(farm && "col-span-2")}>
            <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">Espèce</p>
            <div className={farm ? "grid grid-cols-3 gap-2" : "flex gap-2"}>{content.species.map((x) => <button key={x} type="button" aria-pressed={species === x} onClick={() => { setSpecies(x); if (pt && toxSpeciesOf(pt.species) !== x) { setPid(""); setKg(NaN); } }} className={cn("h-11 flex-1 rounded-lg border text-sm font-medium", species === x ? "border-brand-500 bg-brand-500 text-white" : "border-gray-300 text-gray-700 dark:border-gray-700 dark:text-gray-300")}>{SPECIES_LABEL[x]}</button>)}</div>
          </div>
          <NumberField label={farm ? "Poids d'un animal" : "Poids"} suffix="kg" value={kg} onChange={setKg} min={0} step={0.1} />
          {farm ? <NumberField label="Nombre d'animaux à traiter" value={count} onChange={setCount} min={1} step={1} /> : <SelectField label="Dossier (facultatif)" value={pid} onChange={choose} options={animals} allowEmpty placeholder="Sans dossier" className="col-span-2" />}
        </div>
        {farm && <p className="rounded-xl bg-error-50 px-3 py-2 text-sm font-medium text-error-700 dark:bg-error-500/15 dark:text-error-300">Animaux de consommation : ni lait, ni viande, ni œufs livrés avant la fin du délai d&apos;attente fixé par le vétérinaire.</p>}
        {warn && <p className="text-sm font-medium text-error-700 dark:text-error-300">{warn}</p>}
        {last && last.weightKg === kg && <p className="text-sm text-gray-500">Poids du {formatDate(last.date.slice(0, 10))} : repesez si possible.</p>}
        {pt && pt.allergies.length > 0 && <p className="text-sm font-medium text-error-700 dark:text-error-300">Allergies connues : {pt.allergies.join(", ")}</p>}
      </ComponentCard>

      <PilotStrip id="z:antidotes" />
      {!dosesOpen ? null : v ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-gray-600 dark:text-gray-400">
          <p>Posologies validées par {userName(db, v.byId)} le {formatDate(v.at.slice(0, 10))}. Vérifiez l&apos;étiquette du flacon.</p>
          <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => setPrint(true)}>Fiche à afficher (PDF)</Button>{isVet && <><Button size="sm" variant="ghost" onClick={() => setValidate(true)}>Revoir</Button><Button size="sm" variant="ghost" onClick={() => run(withdrawTox, { domain })}>Retirer la validation</Button></>}</div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-warning-50 px-4 py-3 text-sm text-warning-800 dark:bg-warning-500/15 dark:text-warning-200">
          <p className="min-w-0 flex-1"><strong>{toxLastValidation(db, domain) ? "Le contenu a changé depuis votre validation." : "Posologies à valider."}</strong> Elles s&apos;affichent une fois relues par un vétérinaire de la clinique.</p>
          {isVet && <Button size="sm" onClick={() => setValidate(true)}>Relire et valider</Button>}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="space-y-4">
          <ComponentCard title="Produits toxiques">
            <TextField label="Chercher un produit ou un signe" value={q} onChange={setQ} placeholder={farm ? "manioc, engrais, tremblements…" : "raticide, chocolat, bave…"} />
            <ul className="divide-y divide-gray-100 dark:divide-gray-800" data-testid="tox-products">
              {products.map((p) => {
                const ids = p.antidotes ?? (p.antidote ? [p.antidote] : []);
                const all = content.doses.filter((x) => ids.includes(x.id) && x.kind === "antidote");
                const own = all.filter((x) => x.species.includes(species));
                return (
                  <li key={p.key} className="py-3 text-sm">
                    <p className="font-semibold text-gray-900 dark:text-white">{p.name}</p>
                    <p className="text-gray-500">{p.examples}</p>
                    <p><strong>Signes :</strong> {p.signs}.</p>
                    <p><strong>Que faire :</strong> {p.todo}</p>
                    <p><strong>Antidote :</strong> {own.length ? own.map((x, n) => <span key={x.id}>{n > 0 && ", "}{TOX_DRUGS[x.drug]!.name}{doses.some((y) => y.id === x.id) && <> <button type="button" className="text-brand-600 underline dark:text-brand-400" onClick={() => go(x.id)}>voir la dose</button></>}</span>) : all.length ? `${[...new Set(all.map((x) => TOX_DRUGS[x.drug]!.name))].join(", ")}, mais sans dose sourcée pour cette espèce : décision du vétérinaire` : "aucun, traiter les signes"}</p>
                    {own.length > 0 && farm && species === "caprin" && p.key === "f-op" && <p className="text-gray-500">Atropine : la source ne donne pas de dose pour la chèvre.</p>}
                    <Src k={p.source} />
                  </li>
                );
              })}
              {!products.length && <li className="py-4 text-sm text-gray-500">Aucun produit trouvé dans cette liste. Un produit absent peut quand même être toxique.</li>}
            </ul>
          </ComponentCard>
        </div>
        <div className="space-y-4">
          {dosesOpen && v && !doses.length && <ComponentCard title="Antidotes"><p className="text-sm text-gray-600 dark:text-gray-400">Aucune dose sourcée pour cette espèce. Retirez la source et traitez les signes.</p></ComponentCard>}
          {(Object.keys(KINDS) as (keyof typeof KINDS)[]).map((k) => {
            const l = doses.filter((d) => d.kind === k);
            return l.length > 0 && <ComponentCard key={k} title={KINDS[k]}><div className="space-y-3">{l.map((d) => <DoseCard key={`${d.id}-${d.min}-${d.max}-${v?.conc?.[d.drug] ?? ""}`} d={d} kg={kg} count={farm && count > 1 ? Math.floor(count) : 1} clinic={v?.conc?.[d.drug]} />)}</div></ComponentCard>;
          })}
          <ComponentCard title="Conduite à tenir"><ol className="list-decimal space-y-1 ps-5 text-sm">{content.steps.map((x) => <li key={x}>{x}</li>)}</ol></ComponentCard>
          <ComponentCard title="À ne pas faire"><ul className="list-disc space-y-1 ps-5 text-sm text-error-700 dark:text-error-300">{content.avoid.map((x) => <li key={x}>{x}</li>)}</ul></ComponentCard>
        </div>
      </div>

      {validate && <ValidateModal domain={domain} onClose={() => setValidate(false)} />}
      <PrintFrame open={print && !!v} onClose={() => setPrint(false)} title="Intoxications et antidotes" landscape>
        <PrintHeader title="Intoxications et antidotes" sub={SPECIES_LABEL[species]} />
        <table className="mt-3 w-full border-collapse text-[9px] leading-tight">
          <thead><tr className="border-b border-gray-600"><th className="py-1 text-start">Médicament (dose basse du repère)</th>{WEIGHTS[species].map((w) => <th key={w} className="px-1 text-end">{w} kg</th>)}</tr></thead>
          <tbody>{doses.map((d) => { const c = v?.conc?.[d.drug]; return <tr key={d.id} className="border-b border-gray-200"><td className="py-1 pe-2"><strong>{TOX_DRUGS[d.drug]!.name}</strong> · {d.use} · {d.route} · {range(d)}{c ? ` · flacon ${nf(c)} ${TOX_DRUGS[d.drug]!.concUnit}` : ""}<br />{d.how} {d.caution} {d.wait !== WAIT && d.wait}</td>{WEIGHTS[species].map((w) => { const a = toxAmount(d, d.min, w, c)!; return <td key={w} className="px-1 text-end whitespace-nowrap">{a.ml !== undefined ? `${nf(a.ml)} ml` : q2(a.amount, a.unit)}</td>; })}</tr>; })}</tbody>
        </table>
        <div className="mt-2 grid grid-cols-2 gap-5 text-[9px] leading-tight"><ol className="list-decimal ps-5">{content.steps.map((x) => <li key={x}>{x}</li>)}</ol><div><p className="font-bold">À ne pas faire</p><ul className="list-disc ps-5">{content.avoid.map((x) => <li key={x}>{x}</li>)}</ul></div></div>
        {v && <p className="mt-2 text-[8.5px] leading-tight">{farm && <strong>{WAIT} </strong>}Validé par {userName(db, v.byId)} le {formatDate(v.at.slice(0, 10))}. Les volumes ne valent que pour les flacons indiqués. Sources : {[...new Set(doses.map((d) => d.source))].map((k) => TOX_SOURCES[k].label).join(" ; ")}.</p>}
      </PrintFrame>
    </div>
  );
}

function DoseCard({ d, kg, count, clinic }: { d: ToxDose; kg: number; count: number; clinic?: number }) {
  const { db, today, establishment } = useDemo();
  const drug = TOX_DRUGS[d.drug]!;
  const [dose, setDose] = useState(d.min);
  const [conc, setConc] = useState(clinic ?? NaN);
  const a = toxAmount(d, dose, kg, conc);
  const outside = dose < d.min * 0.999 || dose > d.max * 1.001;
  const stock = toxStock(db, d.drug, today, establishment?.id);
  return (
    <article id={`dose-${d.id}`} data-testid={`dose-${d.id}`} className="rounded-2xl border border-gray-200 p-4 text-sm dark:border-gray-800">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0"><h4 className="text-base font-semibold text-gray-900 dark:text-white">{drug.name} <span className="font-normal text-gray-500">· {d.route}</span></h4><p className="text-gray-600 dark:text-gray-400">{d.use}</p></div>
        <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", stock.qty > 0 ? "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300" : "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-400")}>{stock.qty > 0 ? `En stock : ${nf(stock.qty)}${stock.next ? ` · exp. ${formatDate(stock.next)}` : ""}` : stock.known ? "Rupture" : "Pas dans la pharmacie"}</span>
      </div>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-3" aria-live="polite">
        {a ? <>{a.ml !== undefined && <strong className="text-2xl text-gray-900 tabular-nums dark:text-white">{nf(a.ml)} ml</strong>}{a.unit !== "ml" && <span className={cn("tabular-nums", a.ml === undefined && "text-2xl font-semibold text-gray-900 dark:text-white")}>{q2(a.amount, a.unit)}</span>}</> : <span className="text-warning-700 dark:text-warning-300">Entrez le poids pour calculer.</span>}
        <span className="text-gray-500">repère : {range(d)}</span>
      </p>
      {a && count > 1 && <p className="text-gray-700 dark:text-gray-300">Pour {nf(count)} animaux : <strong>{a.ml !== undefined ? q2(a.ml * count, "ml") : q2(a.amount * count, a.unit)}</strong></p>}
      {a?.capped && <p className="font-medium text-warning-700 dark:text-warning-300">Plafond atteint : {nf(d.cap!)} {a.unit} au plus par animal.</p>}
      {a?.ml !== undefined && a.ml < 0.1 && <p className="font-medium text-warning-700 dark:text-warning-300">Moins de 0,1 ml : diluez pour mesurer juste.</p>}
      <div className="mt-2 flex flex-wrap items-end gap-3">
        {(d.min !== d.max || outside) && <div className="w-36"><NumberField label="Dose retenue" suffix={d.unit} value={dose} onChange={setDose} min={0} /></div>}
        {drug.concUnit && <div><div className="w-40"><NumberField label="Flacon en main" suffix={drug.concUnit} value={conc} onChange={setConc} min={0} /></div><p className="mt-1 text-theme-xs text-gray-500">Courant : {drug.conc?.map((x) => <button key={x} type="button" className="me-1.5 rounded-full border border-gray-300 px-2 py-1 text-gray-700 dark:border-gray-700 dark:text-gray-300" onClick={() => setConc(x)}>{nf(x)} {drug.concUnit}</button>)}</p></div>}
      </div>
      {oddToxConc(d.drug, conc) && <p className="mt-1 font-medium text-error-700 dark:text-error-300">{ODD_CONC}</p>}
      {outside && <p className="mt-1 font-medium text-error-700 dark:text-error-300">Dose hors du repère : vérifiez avant d&apos;injecter.</p>}
      {d.how && <p className="mt-2">{d.how}</p>}
      {d.caution && <p className="mt-1 font-medium text-error-700 dark:text-error-300">{d.caution}</p>}
      {d.wait && <p className="mt-1 text-gray-600 dark:text-gray-400">{d.wait}</p>}
      <p className="mt-2"><Src k={d.source} /></p>
    </article>
  );
}

/** Le vétérinaire garde, corrige ou retire chaque dose, règle ses flacons, puis valide. */
function ValidateModal({ domain, onClose }: { domain: ToxDomain; onClose: () => void }) {
  const { db, run } = useDemo();
  const prev = toxLastValidation(db, domain);
  const list = TOX[domain].doses;
  const drugs = [...new Set(list.map((d) => d.drug))].filter((k) => TOX_DRUGS[k]!.concUnit);
  const [doses, setDoses] = useState<ToxValidation["doses"]>(() => ({ ...prev?.doses }));
  const [conc, setConc] = useState<Record<string, number>>(() => ({ ...prev?.conc }));
  const [read, setRead] = useState(false);
  const set = (id: string, x: ToxValidation["doses"][string]) => setDoses({ ...doses, [id]: { ...doses[id], ...x } });
  const num = (x: number) => (Number.isFinite(x) ? x : undefined);
  const save = () => { if (run(validateTox, { domain, hash: toxHash(domain), doses, conc }).ok) onClose(); };
  return (
    <AppModal isOpen onClose={onClose} size="xl" title="Relire et valider les posologies" description="Corrigez ou retirez ce qui ne vous convient pas." footer={<><Button size="sm" variant="outline" onClick={onClose}>Annuler</Button><Button size="sm" disabled={!read} onClick={save}>Valider</Button></>}>
      <ul className="divide-y divide-gray-100 dark:divide-gray-800">
        {list.map((d) => {
          const e = doses[d.id] ?? {};
          return (
            <li key={d.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-start sm:justify-between">
              <div className={cn("min-w-0 flex-1 text-sm", e.off && "opacity-50")}><p className="font-medium text-gray-900 dark:text-white">{TOX_DRUGS[d.drug]!.name} <span className="font-normal text-gray-500">· {d.species.map((x) => SPECIES_LABEL[x].toLowerCase()).join(", ")} · {d.route}</span></p><p>{d.use}. Référence : <strong>{range(d)}</strong>{d.cap ? `, au plus ${d.cap} ml par animal` : ""}. {d.how} {d.caution} {d.wait}</p><Src k={d.source} /></div>
              <div className="flex shrink-0 items-end gap-2">{!e.off && <><div className="w-28"><NumberField label={`De (${d.unit})`} value={e.min ?? d.min} onChange={(x) => set(d.id, { min: num(x) })} min={0} /></div><div className="w-28"><NumberField label={`À (${d.unit})`} value={e.max ?? d.max} onChange={(x) => set(d.id, { max: num(x) })} min={0} /></div></>}<Button size="xs" variant="outline" onClick={() => set(d.id, { off: !e.off })}>{e.off ? "Remettre" : "Retirer"}</Button></div>
            </li>
          );
        })}
      </ul>
      <h3 className="mt-3 font-semibold text-gray-900 dark:text-white">Vos flacons</h3>
      <p className="text-sm text-gray-500">Lisez la concentration sur l&apos;étiquette. Laissez vide ce que vous n&apos;avez pas : Cliva donnera alors les mg, pas les ml.</p>
      <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">{drugs.map((k) => [k, TOX_DRUGS[k]!] as const).map(([k, x]) => <NumberField key={k} label={x.name} suffix={x.concUnit} error={oddToxConc(k, conc[k]) ? ODD_CONC : undefined} value={conc[k] ?? NaN} onChange={(y) => { const c = { ...conc }; if (Number.isFinite(y)) c[k] = y; else delete c[k]; setConc(c); }} min={0} />)}</div>
      <div className="mt-4"><CheckField label="J'ai relu les produits, les doses, les voies et les flacons. Ces posologies peuvent être utilisées dans ma clinique." checked={read} onChange={setRead} /></div>
    </AppModal>
  );
}
