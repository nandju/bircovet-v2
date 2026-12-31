/** Tarifs des actes et forfaits : le DG fixe les prix et les limites de négociation. */
import { cleanSpecies } from "../speciesTag";
import { dependents } from "../stagedProtocol";
import { uid } from "../format";
import { addTariffExamples } from "../tariffExamples";
import type {
  ActTariff,
  CarePackage,
  CarePackageLine,
  TariffVariant,
} from "../types";
import {
  audit,
  fail,
  must,
  nextCode,
  produce,
  requireRole,
  type Service,
} from "./core";

const money = (n: number) => Number.isFinite(n) && n >= 0;

function checkPrices(label: string, price: number, floor: number) {
  if (!money(price) || price <= 0) fail(`${label} : prix invalide.`);
  if (!money(floor)) fail(`${label} : prix plancher invalide.`);
  if (floor > price)
    fail(
      `${label} : le prix plancher (${floor}) dépasse le prix affiché (${price}).`,
    );
}

export type TariffInput = Omit<ActTariff, "id" | "code" | "variants"> & {
  id?: string;
  variants: (Omit<TariffVariant, "id"> & { id?: string })[];
};

export const saveTariff: Service<TariffInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "tarifs des actes");
    const name = input.name.trim();
    if (!name) fail("Nom de l'acte requis.");
    if (!input.unit.trim())
      fail("Unité de facturation requise (acte, jour, examen…).");
    checkPrices(name, input.price, input.floorPrice);
    const variants: TariffVariant[] = input.variants.map((v) => {
      const label = v.label.trim();
      if (!label)
        fail(
          "Chaque variante doit avoir un nom (ex. « Chat », « Chien de 10 à 25 kg »).",
        );
      checkPrices(`${name} — ${label}`, v.price, v.floorPrice);
      if (v.maxKg !== undefined && !(v.maxKg > 0))
        fail(`${label} : poids maximal invalide.`);
      return {
        id: v.id || uid("tv"),
        label,
        species: v.species.map((s) => s.trim()).filter(Boolean),
        maxKg: v.maxKg,
        price: v.price,
        floorPrice: v.floorPrice,
      };
    });
    d.tariffs ??= [];
    const dup = d.tariffs.find(
      (t) =>
        t.id !== input.id && t.name.trim().toLowerCase() === name.toLowerCase(),
    );
    if (dup) fail(`Un acte « ${dup.name} » existe déjà (${dup.code}).`);
    const base = {
      name,
      category: input.category,
      unit: input.unit.trim(),
      price: input.price,
      floorPrice: input.floorPrice,
      variants,
      description: input.description?.trim() || undefined,
      status: input.status,
    };
    if (input.id) {
      const t = must(
        d.tariffs.find((x) => x.id === input.id),
        "Acte introuvable.",
      );
      const old = `${t.price} / plancher ${t.floorPrice}`;
      Object.assign(t, base);
      audit(d, ctx, {
        module: "Tarifs",
        action: "Modification d'un tarif",
        target: `${t.code} ${t.name}`,
        oldValue: old,
        newValue: `${t.price} / plancher ${t.floorPrice}`,
      });
      return { message: "Tarif enregistré.", data: t.id };
    }
    const id = uid("tar");
    d.tariffs.push({ id, code: nextCode(d, "tariff", "ACT", 3), ...base });
    audit(d, ctx, {
      module: "Tarifs",
      action: "Nouvel acte au tarif",
      target: name,
      newValue: `${input.price} / plancher ${input.floorPrice}`,
    });
    return { message: "Acte ajouté au tarif.", data: id };
  });

export type PackageInput = Omit<CarePackage, "id" | "code" | "lines"> & {
  id?: string;
  lines: (Omit<CarePackageLine, "id"> & { id?: string })[];
};

export const savePackage: Service<PackageInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "forfaits");
    const name = input.name.trim();
    if (!name) fail("Nom du forfait requis.");
    const steps = input.steps?.length
      ? input.steps.map((s) => {
          if (!s.title.trim()) fail("Chaque étape doit dire quoi faire.");
          if (!Number.isInteger(s.n) || s.n < 0 || s.n > 3650) fail(`Délai invalide : ${s.title}.`);
          if (s.price !== undefined && !(s.price >= 0)) fail(`Montant invalide : ${s.title}.`);
          return { id: s.id || uid("stp"), n: s.n, unit: s.unit, after: s.after || undefined, title: s.title.trim(), why: s.why?.trim() || undefined, kind: s.kind, price: s.price || undefined };
        })
      : undefined;
    for (const s of steps ?? []) {
      if (s.after && !steps!.some((x) => x.id === s.after)) fail(`« ${s.title} » est comptée depuis une étape qui n'existe plus.`);
      if (dependents(steps!, s.id).has(s.id)) fail(`« ${s.title} » : les délais tournent en rond. Comptez au moins une étape depuis le jour 0.`);
    }
    if (steps && input.lines.some((l) => !steps.some((s) => s.id === l.stepId))) fail("Un acte n'est rattaché à aucune étape.");
    if (!steps && !input.lines.length)
      fail("Ajoutez au moins un acte ou un produit au forfait.");
    const lines: CarePackageLine[] = input.lines.map((l) => {
      if (!(l.qty > 0)) fail("Quantité invalide dans le forfait.");
      if (l.kind === "acte")
        must(
          (d.tariffs ?? []).find((t) => t.id === l.refId),
          "Acte du forfait introuvable dans le tarif.",
        );
      else
        must(
          d.products.find((p) => p.id === l.refId),
          "Produit du forfait introuvable.",
        );
      return {
        id: l.id || uid("pl"),
        kind: l.kind,
        refId: l.refId,
        qty: l.qty,
        phase: l.phase,
        optional: l.optional || undefined,
        note: l.note?.trim() || undefined,
        stepId: steps ? l.stepId : undefined,
      };
    });
    if (!steps && !lines.some((l) => !l.optional))
      fail("Le forfait doit contenir au moins une ligne obligatoire.");
    d.carePackages ??= [];
    const base = {
      name,
      category: input.category,
      species: input.species && cleanSpecies(input.species),
      description: input.description?.trim() || undefined,
      steps,
      lines,
      clientNote: input.clientNote?.trim() || undefined,
      validDays: Math.max(1, Math.round(input.validDays || 30)),
      status: input.status,
    };
    if (input.id) {
      const p = must(
        d.carePackages.find((x) => x.id === input.id),
        "Forfait introuvable.",
      );
      Object.assign(p, base);
      audit(d, ctx, {
        module: "Tarifs",
        action: "Modification d'un forfait",
        target: `${p.code} ${p.name}`,
      });
      return { message: steps ? "Protocole enregistré." : "Forfait enregistré.", data: p.id };
    }
    const id = uid("pkg");
    d.carePackages.push({
      id,
      code: nextCode(d, "carePackage", "FOR", 3),
      ...base,
    });
    audit(d, ctx, {
      module: "Tarifs",
      action: "Nouveau forfait",
      target: name,
    });
    return { message: steps ? "Protocole créé." : "Forfait créé.", data: id };
  });

/** Charge les exemples (actes courants et quatre forfaits chirurgicaux), à ajuster ensuite. */
export const loadTariffExamples: Service<Record<string, never>> = (db, ctx) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "tarifs des actes");
    const r = addTariffExamples(d);
    if (!r.acts && !r.packages) fail("Les exemples sont déjà présents.");
    audit(d, ctx, {
      module: "Tarifs",
      action: "Chargement des exemples de tarifs",
      target: "Tarifs",
      newValue: `${r.acts} actes, ${r.packages} forfaits`,
    });
    return {
      message: `${r.acts} actes et ${r.packages} forfaits d'exemple ajoutés : remplacez les prix par les vôtres.`,
    };
  });
