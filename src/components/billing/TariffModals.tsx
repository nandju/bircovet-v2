"use client";

import { SpeciesPicker } from "@/components/common/SpeciesTags";
import AppModal from "@/components/common/AppModal";
import {
  CheckField,
  FormGrid,
  NumberField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { PlusIcon, TrashBinIcon } from "@/icons";
import { formatXOF, uid } from "@/lib/format";
import { PROPHY_SPECIES } from "@/lib/prophylaxis";
import {
  savePackage,
  saveTariff,
  type PackageInput,
  type TariffInput,
} from "@/lib/services/tariffService";
import { PHASES, TARIFF_CATEGORIES, packageSummary } from "@/lib/tariffs";
import type { ActTariff, CarePackage, CarePhase } from "@/lib/types";
import { cn } from "@/utils";
import { useEffect, useState } from "react";

const pct = (price: number, floor: number) =>
  price > 0 ? Math.round(((price - floor) / price) * 100) : 0;
const emptyTariff = (): TariffInput => ({
  name: "",
  category: "chirurgie",
  unit: "acte",
  price: 0,
  floorPrice: 0,
  variants: [],
  description: "",
  status: "actif",
});

/** Création / modification d'un acte du tarif : prix, plancher, variantes par espèce et poids. */
export function TariffModal({
  tariff,
  isOpen,
  onClose,
}: {
  tariff?: ActTariff;
  isOpen: boolean;
  onClose: () => void;
}) {
  const { run } = useDemo();
  const [v, setV] = useState<TariffInput>(emptyTariff());
  useEffect(() => {
    if (isOpen)
      setV(
        tariff
          ? { ...tariff, variants: tariff.variants.map((x) => ({ ...x })) }
          : emptyTariff(),
      );
  }, [isOpen, tariff]);
  const set = <K extends keyof TariffInput>(k: K, x: TariffInput[K]) =>
    setV((s) => ({ ...s, [k]: x }));
  const setVar = (i: number, p: Partial<TariffInput["variants"][number]>) =>
    set(
      "variants",
      v.variants.map((x, j) => (j === i ? { ...x, ...p } : x)),
    );
  const save = () => {
    if (run(saveTariff, v).ok) onClose();
  };
  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title={
        tariff
          ? `Modifier ${tariff.code} — ${tariff.name}`
          : "Nouvel acte au tarif"
      }
      description="Le prix plancher est la limite de négociation : l'équipe peut descendre jusque-là sans vous ; en dessous, seul le DG peut accorder le prix."
      footer={
        <>
          <Button size="sm" variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button size="sm" onClick={save} disabled={!v.name.trim()}>
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormGrid cols={3}>
          <TextField
            label="Nom de l'acte"
            required
            value={v.name}
            onChange={(x) => set("name", x)}
            className="sm:col-span-2"
          />
          <SelectField
            label="Catégorie"
            value={v.category}
            onChange={(x) => set("category", x)}
            options={TARIFF_CATEGORIES}
          />
          <TextField
            label="Unité de facturation"
            value={v.unit}
            onChange={(x) => set("unit", x)}
            hint="acte, jour, examen, cliché, km…"
          />
          <NumberField
            label="Prix affiché"
            suffix="FCFA"
            value={v.price}
            onChange={(x) => set("price", x)}
            min={0}
            step={500}
            hint={
              v.variants.length
                ? "Prix si l'animal n'entre dans aucune variante"
                : undefined
            }
          />
          <NumberField
            label="Prix plancher"
            suffix="FCFA"
            value={v.floorPrice}
            onChange={(x) => set("floorPrice", x)}
            min={0}
            step={500}
            error={v.floorPrice > v.price ? "Plus haut que le prix" : undefined}
            hint={
              v.price > 0
                ? `Marge de négociation : ${pct(v.price, v.floorPrice)} %${v.floorPrice === v.price ? " (non négociable)" : ""}`
                : undefined
            }
          />
        </FormGrid>
        <section className="space-y-2 rounded-2xl bg-gray-50 p-3 dark:bg-white/5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-gray-800 dark:text-white/90">
                Prix selon l&apos;espèce et le poids
              </p>
              <p className="text-theme-xs text-gray-500">
                Ex. Castration : Chat ; Chien jusqu&apos;à 10 kg ; de 10 à 25 kg
                ; plus de 25 kg (sans poids maximal). Cliva choisit la ligne
                d&apos;après l&apos;espèce et le dernier poids de l&apos;animal.
              </p>
            </div>
            <Button
              size="xs"
              variant="outline"
              startIcon={<PlusIcon />}
              onClick={() =>
                set("variants", [
                  ...v.variants,
                  {
                    label: "",
                    species: [],
                    maxKg: undefined,
                    price: v.price,
                    floorPrice: v.floorPrice,
                  },
                ])
              }
            >
              Ajouter une variante
            </Button>
          </div>
          {v.variants.map((x, i) => (
            <div
              key={x.id ?? i}
              className="grid grid-cols-2 items-end gap-2 rounded-xl bg-white p-2.5 sm:grid-cols-[1.2fr_1fr_7.5rem_8.5rem_8.5rem_auto] dark:bg-gray-900"
            >
              <TextField
                label="Nom"
                value={x.label}
                onChange={(y) => setVar(i, { label: y })}
              />
              <SelectField
                label="Espèce"
                value={x.species[0] ?? ""}
                onChange={(y) => setVar(i, { species: y ? [y] : [] })}
                options={PROPHY_SPECIES.map((s) => ({ value: s, label: s }))}
                allowEmpty
                placeholder="Toutes"
              />
              <NumberField
                label="Jusqu'à"
                suffix="kg"
                value={x.maxKg ?? Number.NaN}
                onChange={(y) =>
                  setVar(i, {
                    maxKg: Number.isFinite(y) && y > 0 ? y : undefined,
                  })
                }
                min={0}
              />
              <NumberField
                label="Prix"
                value={x.price}
                onChange={(y) => setVar(i, { price: y })}
                min={0}
                step={500}
              />
              <NumberField
                label="Plancher"
                value={x.floorPrice}
                onChange={(y) => setVar(i, { floorPrice: y })}
                min={0}
                step={500}
                error={x.floorPrice > x.price ? "Trop haut" : undefined}
              />
              <Button
                size="sm"
                variant="ghost"
                className="mb-1"
                title="Retirer"
                onClick={() =>
                  set(
                    "variants",
                    v.variants.filter((_, j) => j !== i),
                  )
                }
              >
                <TrashBinIcon className="size-4" />
              </Button>
            </div>
          ))}
        </section>
        <TextAreaField
          label="Ce qui est compris (affiché sur le devis)"
          value={v.description ?? ""}
          onChange={(x) => set("description", x)}
          rows={2}
        />
        <CheckField
          label="Acte actif (proposé dans les devis et les consultations)"
          checked={v.status === "actif"}
          onChange={(x) => set("status", x ? "actif" : "inactif")}
        />
      </div>
    </AppModal>
  );
}

const emptyPackage = (): PackageInput => ({
  name: "",
  category: "chirurgie",
  description: "",
  lines: [],
  clientNote: "",
  validDays: 30,
  status: "actif",
});

/** Forfait : actes et produits avant, pendant et après l'intervention. */
export function PackageModal({
  pkg,
  species,
  isOpen,
  onClose,
}: {
  pkg?: CarePackage;
  species?: string[];
  isOpen: boolean;
  onClose: () => void;
}) {
  const { db, run } = useDemo();
  const [v, setV] = useState<PackageInput>(emptyPackage());
  useEffect(() => {
    if (isOpen)
      setV(
        pkg
          ? { ...pkg, lines: pkg.lines.map((l) => ({ ...l })) }
          : { ...emptyPackage(), species: species ?? [] },
      );
  }, [isOpen, pkg]); // eslint-disable-line react-hooks/exhaustive-deps -- le filtre ne sert qu'à l'ouverture
  const set = <K extends keyof PackageInput>(k: K, x: PackageInput[K]) =>
    setV((s) => ({ ...s, [k]: x }));
  const setLine = (i: number, p: Partial<PackageInput["lines"][number]>) =>
    set(
      "lines",
      v.lines.map((x, j) => (j === i ? { ...x, ...p } : x)),
    );
  const acts = (db.tariffs ?? [])
    .filter((t) => t.status === "actif")
    .map((t) => ({ value: t.id, label: `${t.name} — ${formatXOF(t.price)}` }));
  const products = db.products
    .filter((p) => p.status === "actif" && p.salePrice > 0)
    .map((p) => ({
      value: p.id,
      label: `${p.name} — ${formatXOF(p.salePrice)}`,
    }));
  const preview = packageSummary(db, {
    id: "x",
    code: "",
    ...v,
    lines: v.lines.map((l) => ({ ...l, id: l.id ?? uid("pl") })),
  });
  const add = (phase: CarePhase, kind: "acte" | "produit") =>
    set("lines", [
      ...v.lines,
      { id: uid("pl"), kind, refId: "", qty: 1, phase },
    ]);
  const save = () => {
    if (run(savePackage, { ...v, lines: v.lines.filter((l) => l.refId) }).ok)
      onClose();
  };
  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title={pkg ? `Modifier ${pkg.code} — ${pkg.name}` : "Nouveau forfait"}
      description="Tout ce qu'il faut pour l'intervention : examens avant, actes pendant, hospitalisation et ordonnance après. Les lignes « au choix » se cochent au moment du devis."
      footer={
        <>
          <span className="me-auto text-theme-sm text-gray-600 dark:text-gray-400">
            Total {formatXOF(preview.total)} · plancher{" "}
            {formatXOF(preview.floor)}{" "}
            <span className="text-gray-400">
              (prix de base, avant choix de l&apos;animal)
            </span>
          </span>
          <Button size="sm" variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button size="sm" onClick={save} disabled={!v.name.trim()}>
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormGrid cols={3}>
          <TextField
            label="Nom du forfait"
            required
            value={v.name}
            onChange={(x) => set("name", x)}
            className="sm:col-span-2"
            hint="Ex. Castration du chien, Amputation d'un membre"
          />
          <SelectField
            label="Catégorie"
            value={v.category}
            onChange={(x) => set("category", x)}
            options={TARIFF_CATEGORIES}
          />
        </FormGrid>
        <SpeciesPicker value={v.species ?? []} onChange={(x) => set("species", x)} />
        {!acts.length && (
          <p className="rounded-xl bg-warning-50 px-3 py-2 text-theme-sm text-warning-700 dark:bg-warning-500/10 dark:text-warning-300">
            Ajoutez d&apos;abord les actes dans l&apos;onglet Actes : un forfait
            se compose d&apos;actes du tarif et de produits du catalogue.
          </p>
        )}
        {PHASES.map((ph) => (
          <section
            key={ph.value}
            className="space-y-2 rounded-2xl border border-gray-100 p-3 dark:border-gray-800"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-gray-800 dark:text-white/90">
                {ph.long}
              </p>
              <span className="flex gap-1.5">
                <Button
                  size="xs"
                  variant="outline"
                  startIcon={<PlusIcon />}
                  onClick={() => add(ph.value, "acte")}
                  disabled={!acts.length}
                >
                  Acte
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  startIcon={<PlusIcon />}
                  onClick={() => add(ph.value, "produit")}
                >
                  Produit
                </Button>
              </span>
            </div>
            {v.lines.map((l, i) =>
              l.phase !== ph.value ? null : (
                <div
                  key={l.id ?? i}
                  className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[1.6fr_5rem_1fr_auto_auto]"
                >
                  <SelectField
                    label={l.kind === "acte" ? "Acte" : "Produit"}
                    value={l.refId}
                    onChange={(x) => setLine(i, { refId: x })}
                    options={l.kind === "acte" ? acts : products}
                  />
                  <NumberField
                    label="Qté"
                    value={l.qty}
                    onChange={(x) => setLine(i, { qty: x })}
                    min={1}
                  />
                  <TextField
                    label="Précision"
                    value={l.note ?? ""}
                    onChange={(x) => setLine(i, { note: x })}
                    hint="Ex. 7 jours, si plus de 7 ans"
                  />
                  <label className="mb-3 flex items-center gap-1.5 text-theme-xs text-gray-600 dark:text-gray-400">
                    <input
                      type="checkbox"
                      className="size-4 accent-brand-500"
                      checked={!!l.optional}
                      onChange={(e) =>
                        setLine(i, { optional: e.target.checked })
                      }
                    />{" "}
                    Au choix
                  </label>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="mb-1"
                    title="Retirer"
                    onClick={() =>
                      set(
                        "lines",
                        v.lines.filter((_, j) => j !== i),
                      )
                    }
                  >
                    <TrashBinIcon className="size-4" />
                  </Button>
                </div>
              ),
            )}
            {!v.lines.some((l) => l.phase === ph.value) && (
              <p className="text-theme-xs text-gray-400">
                Rien pour cette étape.
              </p>
            )}
          </section>
        ))}
        <FormGrid cols={3}>
          <TextAreaField
            label="Consignes remises au client"
            value={v.clientNote ?? ""}
            onChange={(x) => set("clientNote", x)}
            rows={2}
            className="sm:col-span-2"
            placeholder="Jeûne, heure d'arrivée, durée d'hospitalisation, collerette…"
          />
          <NumberField
            label="Validité du devis"
            suffix="jours"
            value={v.validDays}
            onChange={(x) => set("validDays", x)}
            min={1}
          />
        </FormGrid>
        <TextAreaField
          label="Description interne"
          value={v.description ?? ""}
          onChange={(x) => set("description", x)}
          rows={2}
        />
        <CheckField
          label="Forfait actif"
          checked={v.status === "actif"}
          onChange={(x) => set("status", x ? "actif" : "inactif")}
        />
      </div>
    </AppModal>
  );
}

export const negoTone = (ok: boolean) =>
  cn(
    "rounded-xl px-3 py-2 text-theme-sm",
    ok
      ? "bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-300"
      : "bg-error-50 text-error-700 dark:bg-error-500/10 dark:text-error-300",
  );
