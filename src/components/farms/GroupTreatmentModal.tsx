"use client";

/**
 * v104 : vacciner, déparasiter ou traiter un troupeau par groupes. Chaque groupe a son nombre d'animaux et sa
 * quantité par animal (ex. 4 ml pour les adultes, 2 ml pour les jeunes) : c'est l'équipe qui la saisit, d'après la
 * notice du produit. Cliva fait le total, les flacons à ouvrir, la sortie de stock, l'historique et la facture.
 */
import AppModal from "@/components/common/AppModal";
import DemoNotice from "@/components/common/DemoNotice";
import ItemPicker, { type PickItem } from "@/components/billing/ItemPicker";
import { CheckField, FormGrid, NumberField, SelectField, TextField } from "@/components/form/Field";
import DecimalInput from "@/components/form/input/DecimalInput";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { lotUsable } from "@/lib/calc";
import { speciesOf } from "@/lib/farmProfile";
import { formatDate, formatXOF, isoLocal, uid } from "@/lib/format";
import { herdGroups, HERD_CATEGORY_LABEL } from "@/lib/herd";
import { currentHeadcount } from "@/lib/services/farmsService";
import { contentPerUnit, farmGroupTreatment, groupTotals, type GroupTreatmentInput } from "@/lib/services/vaccinationService";
import { useEffect, useMemo, useState } from "react";

export interface GroupTreatmentPreset {
  farmId: string;
  species?: string;
  kind?: GroupTreatmentInput["kind"];
  lotId?: string;
}

type G = { key: string; label: string; count: number; dose: number; lotId?: string };
const KINDS = [
  { value: "vaccination", label: "Vaccination" },
  { value: "deparasitage", label: "Déparasitage" },
  { value: "traitement", label: "Traitement" },
];
const UNITS = ["ml", "comprimé", "dose", "g", "sachet"];
const fmt = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });

export default function GroupTreatmentModal({ preset, onClose, onDone }: { preset: GroupTreatmentPreset | null; onClose: () => void; onDone?: () => void }) {
  const { db, run, today, establishment } = useDemo();
  const f = preset ? db.farms.find((x) => x.id === preset.farmId) : undefined;
  const speciesList = useMemo(() => (f ? herdGroups(f).map((h) => h.species) : []), [f]);
  const [v, setV] = useState({ kind: "deparasitage" as GroupTreatmentInput["kind"], species: "", productId: "", productLabel: "", doseUnit: "ml", perUnit: NaN, units: NaN, stockLotId: "", date: "", route: "", note: "", price: 0, invoice: false, remember: true });
  const [groups, setGroups] = useState<G[]>([]);

  const defaultGroups = (species: string): G[] => {
    if (!f) return [];
    const h = herdGroups(f).find((x) => x.species === species);
    if (preset?.lotId) {
      const l = f.lots.find((x) => x.id === preset.lotId);
      if (l) return [{ key: uid("g"), label: l.category || l.name, count: currentHeadcount(f, l.id), dose: NaN, lotId: l.id }];
    }
    if (h && h.byCategory.length > 1) return h.byCategory.map((c) => ({ key: uid("g"), label: c.category === "jeune" ? "Jeunes" : c.category === "autre" ? "Autres" : HERD_CATEGORY_LABEL[c.category], count: c.count, dose: NaN }));
    if (h && h.lots.length) return h.lots.map((l) => ({ key: uid("g"), label: l.category || l.name, count: currentHeadcount(f, l.id), dose: NaN, lotId: l.id }));
    return [{ key: uid("g"), label: "Adultes", count: 0, dose: NaN }, { key: uid("g"), label: "Jeunes", count: 0, dose: NaN }];
  };

  useEffect(() => {
    if (!preset || !f) return;
    const species = preset.species ?? (preset.lotId ? speciesOf(f.lots.find((l) => l.id === preset.lotId)?.species ?? "") : undefined) ?? speciesList[0] ?? "Bovin";
    setV((x) => ({ ...x, kind: preset.kind ?? "deparasitage", species, productId: "", productLabel: "", date: isoLocal().slice(0, 10), units: NaN, perUnit: NaN, stockLotId: "", note: "", route: "" }));
    setGroups(defaultGroups(species));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset?.farmId, preset?.lotId, preset?.species, preset?.kind]);

  if (!preset || !f) return null;
  const items: PickItem[] = db.products.filter((p) => p.status === "actif").map((p) => ({ kind: "produit", id: p.id, label: p.brandName ?? p.name, price: p.salePrice || undefined, hint: p.category }));
  const p = db.products.find((x) => x.id === v.productId);
  const stockLots = v.productId ? db.lots.filter((l) => l.productId === v.productId && l.establishmentId === establishment?.id && lotUsable(l, today)).sort((a, b) => a.expiryDate.localeCompare(b.expiryDate)) : [];
  const inStock = stockLots.reduce((s, l) => s + l.qtyAvailable, 0);
  const t = groupTotals(groups.map((g) => ({ ...g, dose: Number.isFinite(g.dose) ? g.dose : 0 })), Number.isFinite(v.perUnit) ? v.perUnit : undefined);
  const units = Number.isFinite(v.units) ? v.units : t.units;
  const stockUnit = (p?.stockUnit ?? "flacon").toLowerCase();

  const pick = (it: PickItem) => {
    const np = db.products.find((x) => x.id === it.id);
    const c = contentPerUnit(np);
    const saved = db.settings.groupDoses?.[it.id];
    setV({ ...v, productId: it.id, productLabel: "", perUnit: c?.qty ?? NaN, doseUnit: c?.unit ?? v.doseUnit, units: NaN, stockLotId: "" });
    if (saved?.length) {
      const norm = (s: string) => s.trim().toLowerCase();
      const next = groups.map((g) => ({ ...g, dose: saved.find((s) => norm(s.label) === norm(g.label))?.dose ?? g.dose }));
      const missing = saved.filter((s) => !groups.some((g) => norm(g.label) === norm(s.label)));
      setGroups([...next, ...(next.every((g) => !Number.isFinite(g.dose)) ? missing.map((s) => ({ key: uid("g"), label: s.label, count: 0, dose: s.dose })) : [])]);
    }
  };
  const setG = (i: number, patch: Partial<G>) => setGroups(groups.map((g, j) => (j === i ? { ...g, ...patch } : g)));
  const save = () => {
    const r = run(farmGroupTreatment, {
      farmId: f.id, kind: v.kind, species: v.species, productId: v.productId || undefined, productLabel: v.productLabel || undefined,
      groups: groups.map((g) => ({ label: g.label, count: g.count, dose: Number.isFinite(g.dose) ? g.dose : 0, lotId: g.lotId })),
      doseUnit: v.doseUnit, perUnit: Number.isFinite(v.perUnit) ? v.perUnit : undefined, units: units, stockLotId: v.stockLotId || undefined,
      date: v.date, route: v.route || undefined, note: v.note || undefined, pricePerHead: v.price, invoice: v.invoice, remember: v.remember, opKey: uid("grp"),
    });
    if (r.ok) { onDone?.(); onClose(); }
  };
  const savedFor = v.productId ? db.settings.groupDoses?.[v.productId] : undefined;

  return (
    <AppModal isOpen onClose={onClose} size="lg" title="Traiter un groupe" description={`${f.name} · vaccin, déparasitant ou traitement, par catégorie d'animaux`}
      footer={<><Button size="sm" variant="outline" onClick={onClose}>Annuler</Button><Button size="sm" onClick={save} disabled={!(t.heads > 0) || !(t.qty > 0) || (!v.productId && !v.productLabel.trim())}>Enregistrer</Button></>}>
      <div className="space-y-4" data-testid="group-treatment">
        <FormGrid>
          <SelectField label="Acte" value={v.kind} onChange={(x) => setV({ ...v, kind: x as GroupTreatmentInput["kind"] })} options={KINDS} />
          <SelectField label="Espèce" value={v.species} onChange={(x) => { setV({ ...v, species: x }); setGroups(defaultGroups(x)); }} options={(speciesList.length ? speciesList : [v.species]).map((s) => ({ value: s, label: s }))} />
          <TextField label="Date" type="date" value={v.date} onChange={(x) => setV({ ...v, date: x })} max={today} />
        </FormGrid>
        <ItemPicker label="Produit" placeholder="Tapez 2 ou 3 lettres (ex. ivo, cogl…)" value={p ? (p.brandName ?? p.name) : v.productLabel} items={items} onPick={pick} onText={(text) => setV({ ...v, productId: "", productLabel: text })} />
        {!v.productId && v.productLabel && <p className="text-theme-xs text-gray-500">Produit hors stock (apporté par l&apos;éleveur) : rien ne sort du stock de la clinique.</p>}
        {savedFor && <p className="text-theme-xs text-success-700 dark:text-success-400">Doses reprises de la dernière fois pour ce produit : {savedFor.map((s) => `${s.label} ${fmt(s.dose)} ${v.doseUnit}`).join(", ")}. Vérifiez-les.</p>}

        <div className="space-y-2">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <p className="text-sm font-semibold text-gray-800 dark:text-white/90">Groupes</p>
            <label className="text-theme-xs text-gray-600 dark:text-gray-400">Unité de la dose
              <select aria-label="Unité de la dose" value={v.doseUnit} onChange={(e) => setV({ ...v, doseUnit: e.target.value })} className="ms-2 h-8 rounded-lg border border-gray-300 bg-transparent px-2 text-theme-xs dark:border-gray-700">{UNITS.map((u) => <option key={u}>{u}</option>)}</select>
            </label>
          </div>
          {groups.map((g, i) => (
            <div key={g.key} className="grid grid-cols-[minmax(0,1fr)_6rem_7rem_6rem_auto] items-center gap-2" data-testid="group-row">
              <input aria-label={`Groupe ${i + 1}`} value={g.label} onChange={(e) => setG(i, { label: e.target.value })} placeholder="Ex. Adultes, Jeunes, Femelles gestantes" className="h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700" />
              <DecimalInput aria-label={`Animaux ${g.label}`} placeholder="Animaux" value={g.count || ""} onChange={(e) => setG(i, { count: Math.round(Number(e.target.value) || 0) })} className="h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-end tabular-nums dark:border-gray-700" />
              <span className="flex items-center gap-1"><DecimalInput aria-label={`Dose ${g.label}`} placeholder="Par animal" value={Number.isFinite(g.dose) ? g.dose : ""} onChange={(e) => setG(i, { dose: e.target.value === "" ? NaN : Number(e.target.value) })} className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-2 text-end tabular-nums dark:border-gray-700" /><span className="text-theme-xs text-gray-500">{v.doseUnit}</span></span>
              <span className="text-end text-theme-sm tabular-nums text-gray-700 dark:text-gray-300">{g.count > 0 && g.dose > 0 ? `${fmt(g.count * g.dose)} ${v.doseUnit}` : "—"}</span>
              <button type="button" aria-label={`Retirer ${g.label}`} onClick={() => setGroups(groups.filter((_, j) => j !== i))} className="px-1 text-error-600">×</button>
            </div>
          ))}
          <Button size="xs" variant="outline" onClick={() => setGroups([...groups, { key: uid("g"), label: "", count: 0, dose: NaN }])}>+ Groupe</Button>
          <p className="text-[11px] text-gray-500">La quantité par animal vient de la notice du produit et du poids des animaux : Cliva ne propose pas de dose. À valider par le vétérinaire.</p>
        </div>

        <FormGrid>
          <NumberField label={`Contenu d'un ${stockUnit}`} suffix={v.doseUnit} value={v.perUnit} onChange={(x) => setV({ ...v, perUnit: x, units: NaN })} min={0} hint="Lu dans le nom du produit quand il l'indique" />
          {v.productId && <NumberField label={`${stockUnit.charAt(0).toUpperCase()}${stockUnit.slice(1)}s ouverts`} value={units ?? NaN} onChange={(x) => setV({ ...v, units: x })} min={1} step={1} hint={`En stock : ${inStock}`} />}
          {v.productId && <SelectField label="Lot du produit" value={v.stockLotId} onChange={(x) => setV({ ...v, stockLotId: x })} options={stockLots.map((l) => ({ value: l.id, label: `${l.ref} · exp. ${formatDate(l.expiryDate)} · ${l.qtyAvailable}` }))} allowEmpty placeholder="Péremption la plus proche" />}
          <TextField label="Voie (facultatif)" value={v.route} onChange={(x) => setV({ ...v, route: x })} placeholder="Ex. sous-cutanée, orale, pour-on" />
        </FormGrid>
        <p data-testid="group-total" className="rounded-lg bg-gray-50 px-3 py-2 text-theme-sm text-gray-700 dark:bg-white/5 dark:text-gray-300">
          <strong>{t.heads.toLocaleString("fr-FR")} animaux</strong> · total <strong>{fmt(t.qty)} {v.doseUnit}</strong>
          {t.units !== undefined && ` · ${t.units} ${stockUnit}(s) à ouvrir, reste ${fmt(t.left!)} ${v.doseUnit}`}
          {v.productId && units !== undefined && inStock < units && <strong className="text-error-600"> · stock insuffisant</strong>}
        </p>
        <FormGrid>
          <NumberField label="Prix par animal (facultatif)" value={v.price} onChange={(x) => setV({ ...v, price: x || 0 })} min={0} step={25} suffix="F CFA" hint={v.price > 0 ? `Total : ${formatXOF(Math.round(v.price * t.heads))}` : "0 : pas de facture"} />
          <TextField label="Remarque (facultatif)" value={v.note} onChange={(x) => setV({ ...v, note: x })} placeholder="Ex. 2 chevreaux absents, rappel dans 3 mois" />
        </FormGrid>
        <div className="flex flex-wrap gap-4">
          {v.price > 0 && <CheckField label="Préparer la facture (brouillon)" checked={v.invoice} onChange={(x) => setV({ ...v, invoice: x })} />}
          {v.productId && <CheckField label="Retenir ces doses pour ce produit" checked={v.remember} onChange={(x) => setV({ ...v, remember: x })} />}
        </div>
        <DemoNotice>Les {stockUnit}s ouverts sortent du stock. L&apos;historique de l&apos;exploitation garde le détail par groupe.</DemoNotice>
      </div>
    </AppModal>
  );
}
