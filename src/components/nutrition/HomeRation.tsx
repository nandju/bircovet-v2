"use client";

import ComponentCard from "@/components/common/ComponentCard";
import { CheckField, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import { PrintFrame, PrintHeader } from "@/components/print/PrintSheet";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useToast } from "@/context/ToastContext";
import { useQueryParam } from "@/hooks/useQueryFlag";
import { CIQUAL_NOTE, CIQUAL_SOURCE, DANGER_SOURCE, flagsOf, searchCiqual, worstFlag, type Ciqual, type CiqualFood } from "@/lib/ciqual";
import { computeHome, HOME_SOURCE, kcal100, per100, scaleHome, SUPPLEMENT_FIELDS, type HomeRow, type HomeStatus } from "@/lib/ciqual/homeRation";
import { formatDate, uid } from "@/lib/format";
import { waNumber } from "@/lib/followup";
import { waText } from "@/lib/humanText";
import { energyNeed } from "@/lib/petNutrition";
import { saveNutritionPlan } from "@/lib/services/nutritionService";
import type { HomeItem, NutritionProfile } from "@/lib/types";
import { cn } from "@/utils";
import { downloadBlob } from "@/utils/export";
import { xlsxBlob } from "@/utils/xlsx";
import { useEffect, useMemo, useState } from "react";
import { DangerChip } from "./CiqualBrowser";
import { profileFromPatient } from "./patientProfile";
import ProfileForm from "./ProfileForm";
import { EnergyBar, Kpi } from "./RationCalculator";

export interface HomeDraft { pid: string; p: NutritionProfile; items: HomeItem[]; meals: number; note: string }
export const EMPTY_HOME: HomeDraft = { pid: "", p: { species: "chien", stage: "adulte", sterilised: false, breed: "autre", activity: "normal", bcs: 5, weight: 15 }, items: [], meals: 2, note: "" };

const n = (x?: number, d = 1) => (x === undefined || !Number.isFinite(x) ? "—" : x.toLocaleString("fr-FR", { maximumFractionDigits: d }));
const digits = (x?: number) => (x === undefined ? 0 : Math.abs(x) >= 100 ? 0 : Math.abs(x) >= 10 ? 1 : 2);
const STATUS: Record<HomeStatus, { label: string; cls: string }> = {
  ok: { label: "Couvert", cls: "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300" },
  bas: { label: "Insuffisant", cls: "bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300" },
  haut: { label: "Excès", cls: "bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300" },
  incomplet: { label: "Mesure manquante", cls: "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-400" },
};

const lower = (x: HomeRow) => (/^[A-Z]{2}/.test(x.label) ? x.label : x.label[0]!.toLowerCase() + x.label.slice(1));
const status = (x: HomeRow) => STATUS[x.status].label;
const need = (x: HomeRow) => [x.min !== undefined && `≥ ${n(x.min, digits(x.min))}`, x.max !== undefined && `≤ ${n(x.max, digits(x.max))}`].filter(Boolean).join(" · ");

/** Apports face aux repères, à l'écran et à l'impression. */
function NeedTable({ rows, compact }: { rows: HomeRow[]; compact?: boolean }) {
  return (
    <table className={cn("min-w-full", compact ? "text-[10px]" : "text-sm")}>
      <thead><tr className="border-b border-gray-200 text-theme-xs text-gray-500 dark:border-gray-800"><th className="py-1.5 pe-3 text-start font-medium">Nutriment</th><th className="py-1.5 pe-3 text-end font-medium">Par jour</th><th className="py-1.5 pe-3 text-end font-medium">Pour 1 000 kcal</th><th className="py-1.5 pe-3 text-end font-medium">Repère</th><th className="py-1.5 text-end font-medium">Avis</th></tr></thead>
      <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
        {rows.map((x) => (
          <tr key={x.key}>
            <td className="py-1.5 pe-3">{x.label}{!compact && x.missing.length > 0 && <span className="block text-[11px] text-gray-500">sans mesure précise : {x.missing.join(", ")}</span>}</td>
            <td className="py-1.5 pe-3 text-end whitespace-nowrap tabular-nums">{x.key === "caP" ? "" : `${n(x.perDay, digits(x.perDay))} ${x.unit}`}</td>
            <td className="py-1.5 pe-3 text-end whitespace-nowrap tabular-nums">{n(x.perMcal, digits(x.perMcal))} {x.unit}</td>
            <td className="py-1.5 pe-3 text-end whitespace-nowrap tabular-nums">{need(x)}</td>
            <td className="py-1.5 text-end">{compact ? status(x) : <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap", STATUS[x.status].cls)}>{status(x)}</span>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Ajoute des aliments à la ration : les toxiques sont refusés, les doublons ignorés. */
export function addFoods(c: Ciqual, items: HomeItem[], foods: CiqualFood[]) {
  const refused = foods.filter((f) => worstFlag(flagsOf(c, f)) === "toxique");
  const add = foods.filter((f) => !refused.includes(f) && !items.some((i) => i.code === f.code));
  return { items: [...items, ...add.map((f): HomeItem => ({ id: uid("hmi"), code: f.code, name: f.name, grams: f.group === "matières grasses" ? 5 : 100 }))], refused, added: add.length };
}

/** Ration ménagère du chien et du chat : aliments Ciqual, énergie, minimums FEDIAF, dossier, impression. */
export default function HomeRation({ c, draft, setDraft }: { c: Ciqual; draft: HomeDraft; setDraft: (d: HomeDraft) => void }) {
  const { db, run, today, can } = useDemo();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [print, setPrint] = useState(false);
  const [withTable, setWithTable] = useState(false);
  const { pid, p, items, meals, note } = draft;
  const set = (x: Partial<HomeDraft>) => setDraft({ ...draft, ...x });
  const pt = db.patients.find((x) => x.id === pid);
  const owner = pt ? db.clients.find((x) => x.id === pt.ownerId) : undefined;
  const dog = p.species === "chien";

  const choose = (id: string) => {
    const x = db.patients.find((y) => y.id === id);
    if (!x) return set({ pid: "" });
    const prof = profileFromPatient(x, today);
    const last = (db.nutritionPlans ?? []).find((y) => y.patientId === id && y.home?.length);
    set({ pid: id, p: last ? { ...prof, ...last.profile, weight: prof.weight, bcs: prof.bcs, ageMonths: prof.ageMonths } : prof, ...(last && !items.length ? { items: last.home!, meals: last.meals, note: last.note ?? "" } : {}) });
  };
  const param = useQueryParam("patient");
  useEffect(() => {
    if (param && param !== pid) choose(param);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [param]);

  const e = useMemo(() => (p.weight > 0 ? energyNeed(p) : undefined), [p]);
  const r = useMemo(() => (e ? computeHome(c, items, p, e) : undefined), [c, items, p, e]);
  const found = useMemo(() => (q.trim().length > 1 ? searchCiqual(c, q).slice(0, 8) : []), [c, q]);
  const foods = items.filter((i) => i.code);
  const cover = r && e ? (r.kcal / e.energy) * 100 : 0;
  const add = (f: CiqualFood) => {
    const out = addFoods(c, items, [f]);
    if (out.refused.length) return toast.show("error", `${f.name} : ${flagsOf(c, f).find((x) => x.level === "toxique")?.why}`);
    set({ items: out.items });
    setQ("");
  };
  const upd = (id: string, x: Partial<HomeItem>) => set({ items: items.map((i) => (i.id === id ? { ...i, ...x } : i)) });
  const hasMineral = items.some((i) => !i.code && (i.values?.ca ?? 0) > 0 && i.grams > 0);
  const low = r?.rows.filter((x) => x.status === "bas") ?? [];
  const high = r?.rows.filter((x) => x.status === "haut") ?? [];
  const unsure = r?.rows.filter((x) => x.status === "incomplet") ?? [];
  const cautions = items.flatMap((i) => { const f = i.code ? c.byCode.get(i.code) : undefined; return f ? flagsOf(c, f).map((x) => ({ name: f.name, ...x })) : []; });
  const g = (x: number) => `${n(x, x < 10 ? 1 : 0)} g`;

  const given = items.filter((i) => i.grams > 0);
  const text = pt || given.length
    ? [`Ration ménagère${pt ? ` de ${pt.name}` : ""} : quantités pour une journée, en ${meals} repas.`, ...given.map((i) => `- ${i.name} : ${g(i.grams)} (${g(i.grams / meals)} par repas)`), "Pesez les aliments tels qu'ils sont nommés (crus ou cuits). Ne changez pas les quantités et ne retirez pas le complément sans notre accord.", "Ne donnez jamais : oignon, ail, poireau, raisin, chocolat, café, thé, alcool, noix de macadamia, bonbons ou chewing-gums sans sucre.", ...(note ? [note] : []), db.settings.clinicName].join("\n")
    : "";
  const wa = owner ? waNumber(owner.phoneCode, owner.phone) : "";
  const save = () => {
    if (!pt || !e || !r) return;
    run(saveNutritionPlan, {
      patientId: pt.id, profile: { ...p, targetWeight: e.weightUsed }, energy: e.energy, method: `Ration ménagère · ${e.method}`, meals, note, home: items,
      foods: given.map((i) => { const f = i.code ? c.byCode.get(i.code) : undefined; return { name: i.name, me: f ? Math.round(kcal100(per100(c, f, p.species), p.species) * 10) : 0, grams: i.grams }; }),
    });
  };
  const excel = () => {
    if (!r || !e) return;
    downloadBlob(xlsxBlob([
      { name: "Ration", rows: [["Aliment", "Code Ciqual", "Grammes par jour", "Grammes par repas", "kcal par jour"], ...given.map((i) => [i.name, i.code ?? "complément", i.grams, Math.round((i.grams / meals) * 10) / 10, Math.round(r.parts.find((y) => y.name === i.name)?.kcal ?? 0)]), [], ["Total", "", Math.round(r.grams), "", Math.round(r.kcal)], ["Besoin du jour (kcal)", "", "", "", Math.round(e.energy)]], widths: [48, 14, 18, 18, 16] },
      { name: "Analyse", rows: [["Nutriment", "Unité", "Apport par jour", "Pour 1 000 kcal", "Minimum pour 1 000 kcal", "Maximum pour 1 000 kcal", "Avis", "Aliments sans mesure précise"], ...r.rows.map((x) => [x.label, x.unit, x.perDay === undefined ? null : Math.round(x.perDay * 1000) / 1000, x.perMcal === undefined ? null : Math.round(x.perMcal * 1000) / 1000, x.min === undefined ? null : Math.round(x.min * 1000) / 1000, x.max === undefined ? null : Math.round(x.max * 1000) / 1000, status(x), x.missing.join(" ; ")])], widths: [28, 10, 16, 16, 22, 22, 18, 60] },
      { name: "Source", rows: [["Information", "Détail"], ["Animal", pt ? `${pt.name} · ${pt.species} · ${n(p.weight)} kg` : `${dog ? "Chien" : "Chat"} · ${n(p.weight)} kg`], ["Date", formatDate(today)], ["Établi par", db.settings.clinicName], ["Composition", CIQUAL_SOURCE], ["Besoins", HOME_SOURCE], ["Limites", CIQUAL_NOTE]], widths: [20, 110] },
    ]), `ration-menagere-${pt?.name ?? p.species}-${today}.xlsx`);
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
      <ProfileForm pid={pid} onChoose={choose} p={p} setP={(x) => set({ p: x })} startOpen={!pid} className="xl:col-span-2 xl:self-start" />
      <div className="space-y-4 xl:col-span-3">
        <ComponentCard title="Aliments de la ration" desc="Choisissez l'aliment tel qu'il sera pesé : cru si on le pèse cru, cuit si on le pèse cuit.">
          <div className="relative">
            <TextField label="Ajouter un aliment" value={q} onChange={setQ} placeholder="poulet, riz, carotte, huile de colza…" />
            {found.length > 0 && (
              <ul className="mt-1 divide-y divide-gray-100 rounded-xl border border-gray-200 dark:divide-gray-800 dark:border-gray-700" data-testid="home-found">
                {found.map((f) => {
                  const w = worstFlag(flagsOf(c, f));
                  return <li key={f.code}><button type="button" onClick={() => add(f)} className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-start text-sm hover:bg-gray-50 dark:hover:bg-white/5"><span className={cn("min-w-0", w === "toxique" && "text-gray-400 line-through")}>{f.name}</span><DangerChip level={w} /></button></li>;
                })}
              </ul>
            )}
          </div>
          {items.length > 0 && (
            <ul className="mt-4 divide-y divide-gray-100 dark:divide-gray-800" data-testid="home-items">
              {items.map((i) => {
                const f = i.code ? c.byCode.get(i.code) : undefined;
                const k = f ? kcal100(per100(c, f, p.species), p.species) : 0;
                return (
                  <li key={i.id} className="py-3">
                    <div className="flex items-end gap-3">
                      <div className="min-w-0 flex-1 self-center">
                        {i.code ? <p className="text-sm font-medium text-gray-900 dark:text-white">{i.name} <DangerChip level={f && worstFlag(flagsOf(c, f))} /></p> : <TextField label="Nom du complément" value={i.name} onChange={(x) => upd(i.id, { name: x })} />}
                        {i.code && <p className="text-theme-xs text-gray-500 tabular-nums">{f ? `${n(k, 0)} kcal/100 g · ${n((k * i.grams) / 100, 0)} kcal par jour` : "Aliment absent de cette version de la table"}</p>}
                      </div>
                      <div className="w-28 shrink-0"><NumberField label="Par jour" suffix="g" value={i.grams} onChange={(x) => upd(i.id, { grams: Number.isFinite(x) ? x : 0 })} min={0} step={5} /></div>
                      <button type="button" aria-label={`Retirer ${i.name}`} onClick={() => set({ items: items.filter((x) => x.id !== i.id) })} className="mb-1 grid size-9 shrink-0 place-items-center rounded-lg text-gray-400 hover:bg-error-50 hover:text-error-600">✕</button>
                    </div>
                    {!i.code && (
                      <details className="mt-2 rounded-xl bg-gray-50 p-3 dark:bg-white/3" open={!Object.keys(i.values ?? {}).length || undefined}>
                        <summary className="cursor-pointer text-theme-xs font-medium">Valeurs de l&apos;étiquette du complément</summary>
                        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
                          {SUPPLEMENT_FIELDS.map((s) => <NumberField key={s.key} label={s.label} suffix={s.unit} value={i.values?.[s.key] ?? NaN} onChange={(x) => { const v = { ...(i.values ?? {}) }; if (Number.isFinite(x)) v[s.key] = x; else delete v[s.key]; upd(i.id, { values: v }); }} min={0} />)}
                        </div>
                      </details>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <Button size="sm" variant="outline" onClick={() => set({ items: [...items, { id: uid("hmi"), name: "Complément minéral et vitaminé", grams: 5, values: {} }] })}>Ajouter un complément</Button>
            {r && e && foods.length > 0 && r.kcal > 0 && <Button size="sm" variant="soft" onClick={() => set({ items: scaleHome(items, r.kcal, e.energy) })}>Ajuster au besoin ({n(e.energy, 0)} kcal)</Button>}
            <div className="w-36"><SelectField label="Repas par jour" value={String(meals)} onChange={(x) => set({ meals: Number(x) })} options={[1, 2, 3, 4].map((x) => ({ value: String(x), label: String(x) }))} /></div>
          </div>
        </ComponentCard>

        {r && e && foods.length > 0 && (
          <ComponentCard title="Énergie et équilibre">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Kpi l="Apport du jour" v={`${n(r.kcal, 0)} kcal`} sub={`${n(cover, 0)} % du besoin`} strong />
              <Kpi l="Besoin du jour" v={`${n(e.energy, 0)} kcal`} sub={`sur ${n(e.weightUsed)} kg`} />
              <Kpi l="Quantité" v={`${n(r.grams, 0)} g`} sub={`${n(r.grams / meals, 0)} g par repas`} />
              <Kpi l="Calcium/phosphore" v={n(r.caP, 2)} sub="visé : 1 à 2" />
            </div>
            <div className="mt-3"><EnergyBar need={e.energy} parts={r.parts.filter((x) => x.kcal > 0).map((x) => ({ label: x.name, kcal: x.kcal }))} /></div>
            <div className="mt-3 space-y-2 text-sm">
              {low.length > 0 && <p className="rounded-xl bg-error-50 px-3 py-2 text-error-700 dark:bg-error-500/15 dark:text-error-300"><strong>Ration déséquilibrée.</strong> Insuffisant : {low.map(lower).join(", ")}.{!hasMineral && low.some((x) => x.key === "ca" || x.key === "caP") ? " Viande et céréales manquent de calcium : ajoutez un complément minéral et vitaminé." : ""}</p>}
              {high.length > 0 && <p className="rounded-xl bg-warning-50 px-3 py-2 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300">En excès : {high.map(lower).join(", ")}.</p>}
              {unsure.length > 0 && <p className="rounded-xl bg-gray-100 px-3 py-2 text-gray-700 dark:bg-white/10 dark:text-gray-300">On ne peut pas conclure pour : {unsure.map(lower).join(", ")}. Un aliment au moins n&apos;a pas de mesure précise dans la table.</p>}
              {cautions.map((x) => <p key={x.name + x.why} className="rounded-xl bg-warning-50 px-3 py-2 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300"><strong>{x.name}.</strong> {x.why}</p>)}
              <p className="rounded-xl bg-gray-100 px-3 py-2 text-gray-700 dark:bg-white/10 dark:text-gray-300">{dog ? "" : <><strong>Chat : la taurine est indispensable</strong> et la table ne la donne pas ; vérifiez que le complément en apporte. </>}La taurine, la choline et les acides aminés ne sont pas calculés ici.</p>
            </div>
            <div className="custom-scrollbar mt-4 overflow-x-auto"><NeedTable rows={r.rows.filter((x) => x.macro)} /></div>
            <details className="mt-3"><summary className="cursor-pointer text-sm font-medium text-brand-600 dark:text-brand-400">Oligo-éléments et vitamines ({r.rows.filter((x) => !x.macro).length})</summary><div className="custom-scrollbar mt-2 overflow-x-auto"><NeedTable rows={r.rows.filter((x) => !x.macro)} /></div></details>
            <div className="mt-4"><TextAreaField label="Consigne pour le propriétaire (facultatif)" value={note} onChange={(x) => set({ note: x })} rows={2} placeholder="Ex. : introduire sur 10 jours, contrôle de poids dans 4 semaines" /></div>
            <div className="mt-3 flex flex-wrap gap-2">
              {pt && can("patients", "update") && <Button size="sm" onClick={save}>Enregistrer dans le dossier de {pt.name}</Button>}
              <Button size="sm" variant="outline" onClick={() => setPrint(true)}>PDF</Button>
              <Button size="sm" variant="outline" onClick={excel}>Excel</Button>
              <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard?.writeText(text); toast.show("success", "Conseil copié : collez-le dans un message ou un document."); }}>Copier le conseil</Button>
              {wa && <a className="inline-flex h-9 items-center rounded-lg border border-success-300 px-3 text-sm font-medium text-success-700 hover:bg-success-50 dark:text-success-300" href={`https://wa.me/${wa}?text=${waText(text)}`} target="_blank" rel="noreferrer">Envoyer par WhatsApp</a>}
            </div>
            <p className="mt-3 text-theme-xs text-gray-500">Aide au calcul, à valider par le vétérinaire. Composition : {CIQUAL_SOURCE} {HOME_SOURCE} La vitamine E de la table (mg) est comptée comme 1 UI par mg.</p>
          </ComponentCard>
        )}
      </div>

      <PrintFrame open={print} onClose={() => setPrint(false)} title={`Ration ménagère${pt ? ` : ${pt.name}` : ""}`} toolbar={<CheckField label="Joindre l'analyse nutritionnelle (pour un confrère ou le dossier)" checked={withTable} onChange={setWithTable} />}>
        <PrintHeader forClient title="Ration ménagère" />
        <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1">
          <p><strong>Animal :</strong> {pt ? `${pt.name} · ${pt.species}${pt.breed ? ` ${pt.breed}` : ""}` : dog ? "Chien" : "Chat"} · {n(p.weight)} kg</p>
          {owner && <p><strong>Propriétaire :</strong> {owner.name}</p>}
        </div>
        <table className="mt-4 w-full border-collapse">
          <thead><tr className="border-b border-gray-500"><th className="py-1 text-start">Aliment</th><th className="text-end">Par jour</th><th className="text-end">Par repas ({meals} par jour)</th></tr></thead>
          <tbody>{given.map((i) => <tr key={i.id} className="border-b border-gray-200"><td className="py-1.5">{i.name}</td><td className="text-end font-semibold">{g(i.grams)}</td><td className="text-end">{g(i.grams / meals)}</td></tr>)}</tbody>
        </table>
        <ul className="mt-4 list-disc space-y-1 ps-5">
          <li>Pesez chaque aliment tel qu&apos;il est nommé : cru s&apos;il est noté cru, cuit s&apos;il est noté cuit.</li>
          <li>Gardez les mêmes aliments et les mêmes quantités. Ne retirez pas le complément sans l&apos;avis du vétérinaire.</li>
          <li>Ne donnez jamais : oignon, ail, poireau, raisin, chocolat, café, thé, alcool, noix de macadamia, bonbons ou chewing-gums sans sucre.</li>
        </ul>
        {note && <p className="mt-3 whitespace-pre-line"><strong>Consigne du vétérinaire :</strong> {note}</p>}
        {withTable && r && <div className="mt-5"><p className="mb-1 font-semibold">Analyse pour {n(r.kcal, 0)} kcal par jour (besoin : {n(e?.energy, 0)} kcal)</p><NeedTable rows={r.rows} compact /></div>}
        <div className="mt-10 flex justify-end"><div className="w-64 border-t border-gray-500 pt-1 text-center text-[10.5px]">Signature et cachet du vétérinaire</div></div>
        <p className="mt-4 text-[9px] text-gray-600">Composition des aliments : {CIQUAL_SOURCE}{withTable ? ` ${HOME_SOURCE} ${CIQUAL_NOTE}` : ""} Aliments toxiques : {DANGER_SOURCE}</p>
      </PrintFrame>
    </div>
  );
}
