"use client";

import AppModal from "@/components/common/AppModal";
import DemoNotice from "@/components/common/DemoNotice";
import { CheckField, FormGrid, NumberField, SelectField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { vaccineProducts } from "@/components/consultations/VaccinesEditor";
import { useDemo } from "@/context/DemoStoreContext";
import { lotUsable } from "@/lib/calc";
import { formatDate, formatXOF, isoLocal, uid } from "@/lib/format";
import { currentHeadcount } from "@/lib/services/farmsService";
import { dosesPerUnit, farmVaccination } from "@/lib/services/vaccinationService";
import { useEffect, useState } from "react";

export interface FarmVaccinationPreset {
  farmId: string;
  lotId?: string;
  species?: string;
  count?: number;
  productId?: string;
  planId?: string;
  stepId?: string;
  title?: string;
}

/** Séance de vaccination en élevage : flacons sortis du stock, doses perdues, historique, programme et facture en une saisie. */
export default function FarmVaccinationModal({ preset, onClose, onDone }: { preset: FarmVaccinationPreset | null; onClose: () => void; onDone?: () => void }) {
  const { db, run, today, establishment } = useDemo();
  const f = preset ? db.farms.find((x) => x.id === preset.farmId) : undefined;
  const [v, setV] = useState({ lotId: "", species: "", count: 0, productId: "", units: 1, per: 1, stockLotId: "", date: "", route: "", note: "", price: 0, invoice: true });
  useEffect(() => {
    if (!preset || !f) return;
    const lot = f.lots.find((l) => l.id === preset.lotId);
    const species = preset.species ?? lot?.species ?? f.lots[0]?.species ?? "Volaille";
    const prods = vaccineProducts(db.products, species);
    const prod = db.products.find((p) => p.id === preset.productId) ?? prods[0];
    const count = preset.count ?? (lot ? currentHeadcount(f, lot.id) : 0);
    const per = dosesPerUnit(prod);
    setV({ lotId: lot?.id ?? "", species, count, productId: prod?.id ?? "", units: Math.max(1, Math.ceil(count / per)), per, stockLotId: "", date: isoLocal().slice(0, 10), route: "", note: "", price: 0, invoice: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset?.farmId, preset?.stepId, preset?.lotId]);
  if (!preset || !f) return null;
  const prods = vaccineProducts(db.products, v.species);
  const p = db.products.find((x) => x.id === v.productId);
  const lots = db.lots.filter((l) => l.productId === v.productId && l.establishmentId === establishment?.id && lotUsable(l, today)).sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  const stock = lots.reduce((s, l) => s + l.qtyAvailable, 0);
  const doses = v.units * v.per;
  const wasted = doses - v.count;
  const unit = (p?.stockUnit ?? "flacon").toLowerCase();
  const pick = (productId: string) => {
    const np = db.products.find((x) => x.id === productId);
    const per = dosesPerUnit(np);
    setV({ ...v, productId, per, stockLotId: "", units: Math.max(1, Math.ceil((v.count || 0) / per)) });
  };
  const setCount = (count: number) => setV({ ...v, count, units: Math.max(1, Math.ceil((count || 0) / v.per)) });
  const save = () => {
    const r = run(farmVaccination, { farmId: f.id, lotId: v.lotId || undefined, species: v.species, count: v.count, productId: v.productId, units: v.units, dosesPerUnit: v.per, stockLotId: v.stockLotId || undefined, date: v.date, route: v.route || undefined, note: v.note || undefined, planId: preset.planId, stepId: preset.stepId, pricePerHead: v.price, invoice: v.invoice && v.price > 0, opKey: uid("fvac") });
    if (r.ok) {
      onDone?.();
      onClose();
    }
  };
  return (
    <AppModal
      isOpen
      onClose={onClose}
      title={preset.title ?? "Séance de vaccination"}
      description={f.name}
      footer={
        <>
          <Button size="sm" variant="outline" onClick={onClose}>Annuler</Button>
          <Button size="sm" onClick={save} disabled={!v.productId || !(v.count > 0) || !(v.units > 0) || wasted < 0}>Enregistrer la séance</Button>
        </>
      }
    >
      <div className="space-y-4" data-testid="farm-vaccination">
        <DemoNotice>Les flacons ouverts sortent du stock ; les doses non utilisées sont notées comme perte. {preset.stepId ? "L'historique de l'exploitation et le programme de prophylaxie sont mis à jour." : "L'historique de l'exploitation est mis à jour."}</DemoNotice>
        <FormGrid>
          <SelectField label="Bande ou lot" value={v.lotId} onChange={(x) => { const l = f.lots.find((y) => y.id === x); setV({ ...v, lotId: x, species: l?.species ?? v.species, count: l ? currentHeadcount(f, l.id) : v.count, units: l ? Math.max(1, Math.ceil(currentHeadcount(f, l.id) / v.per)) : v.units }); }} options={f.lots.filter((l) => l.status === "actif").map((l) => ({ value: l.id, label: `${l.name} · ${l.species} (${currentHeadcount(f, l.id).toLocaleString("fr-FR")})` }))} allowEmpty placeholder="Tout l'élevage / sans lot" />
          <TextField label="Date" type="date" value={v.date} onChange={(x) => setV({ ...v, date: x })} max={today} />
          <NumberField label="Animaux vaccinés" value={v.count} onChange={(x) => setCount(x || 0)} min={1} step={1} />
          <SelectField label="Vaccin" required value={v.productId} onChange={pick} options={prods.map((x) => ({ value: x.id, label: x.brandName ?? x.name }))} />
          <NumberField label={`Doses par ${unit}`} value={v.per} onChange={(x) => setV({ ...v, per: Math.max(1, x || 1), units: Math.max(1, Math.ceil((v.count || 0) / Math.max(1, x || 1))) })} min={1} step={1} hint="Lu dans le nom du produit quand il l'indique" />
          <NumberField label={`${unit.charAt(0).toUpperCase()}${unit.slice(1)}s ouverts`} value={v.units} onChange={(x) => setV({ ...v, units: x || 0 })} min={1} step={1} hint={`En stock : ${stock} ${unit}(s)`} />
          <SelectField label="Lot du vaccin" value={v.stockLotId} onChange={(x) => setV({ ...v, stockLotId: x })} options={lots.map((l) => ({ value: l.id, label: `${l.ref} · exp. ${formatDate(l.expiryDate)} · ${l.qtyAvailable}` }))} allowEmpty placeholder="Péremption la plus proche" />
          <TextField label="Voie (facultatif)" value={v.route} onChange={(x) => setV({ ...v, route: x })} placeholder="Ex. eau de boisson, nébulisation, injection" />
        </FormGrid>
        <p className={`rounded-lg px-3 py-2 text-theme-sm ${wasted < 0 ? "bg-error-50 text-error-700" : "bg-gray-50 text-gray-700 dark:bg-white/5 dark:text-gray-300"}`}>
          {v.units} × {v.per.toLocaleString("fr-FR")} = <strong>{doses.toLocaleString("fr-FR")} doses</strong> pour {v.count.toLocaleString("fr-FR")} animaux
          {wasted > 0 ? ` · ${wasted.toLocaleString("fr-FR")} dose(s) ouverte(s) non utilisée(s), notées comme perte` : wasted < 0 ? " · pas assez de doses : ouvrez un flacon de plus" : " · aucune perte"}
          {stock < v.units && <strong className="text-error-600"> · stock insuffisant</strong>}
        </p>
        <FormGrid>
          <NumberField label="Prix par animal" value={v.price} onChange={(x) => setV({ ...v, price: x || 0 })} min={0} step={5} suffix="F CFA" hint={v.price > 0 ? `Total : ${formatXOF(Math.round(v.price * v.count))}` : "0 : pas de facture"} />
          <TextField label="Remarque (facultatif)" value={v.note} onChange={(x) => setV({ ...v, note: x })} placeholder="Ex. 3 sujets absents" />
        </FormGrid>
        {v.price > 0 && <CheckField label="Préparer la facture de l'éleveur (brouillon)" checked={v.invoice} onChange={(x) => setV({ ...v, invoice: x })} />}
      </div>
    </AppModal>
  );
}
