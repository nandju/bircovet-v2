/**
 * v137 : dose instantanée sous un produit choisi. Un poids suffit ; on reporte d'un toucher, sans ouvrir le calculateur.
 * Mêmes données et mêmes règles que le calculateur (compute) : notice d'abord, puis fiche du produit, puis formulaire.
 * Rien n'est inventé : sans source pour l'espèce ou sans concentration, on dit ce qui manque.
 */
import type { DemoDB, DosePurpose, Product } from "../types";
import { compute, type ConcUnit } from "./compute";
import { vialConc } from "./indexPosology";
import { labelDosesFor } from "./labelDose";
import { speciesFromPatient, type Molecule, type Posology, type SpeciesCode } from "./model";
import { dosePosology } from "./productPosology";
import { purposeOf } from "./purpose";
import { allMolecules, statusOf } from "./state";

export interface InstantDose {
  /** « 0,6 mL », « 1 ½ cp ». */
  text: string;
  /** Quantité par prise, dans `unit` (0 si inconnue). */
  qty: number;
  unit: string;
  route?: string;
  frequency?: string;
  duration?: string;
  purpose?: DosePurpose;
  /** D'où vient la dose, en une ligne. */
  detail: string;
  warnings: string[];
  /** Validée par la clinique ou écrite sur la notice. Sinon : à vérifier. */
  sure: boolean;
  /** v141 : dans l'eau de boisson. Quantité totale de produit, durée, conditionnements. */
  water?: { total: number; days: number; packs?: number };
}
export interface InstantDoses { list: InstantDose[]; blocked?: string; why?: string }

const fr = (x: number) => x.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
const mid = (p: Posology) => (p.bound === "plafond" ? p.max : p.bound === "minimum" ? p.min : (p.min + p.max) / 2);
const CP: Record<string, number> = { "¼": 0.25, "½": 0.5, "¾": 0.75 };
const toNum = (t: string) => t.split(" ").reduce((s, x) => s + (CP[x] ?? (Number(x.replace(/[\s\u202f\u00a0]/g, "").replace(",", ".")) || 0)), 0);

export function concOf(p: Product): { value: number; unit: ConcUnit } | undefined {
  if (p.vial) {
    const v = vialConc({ ...p.vial, volumeMl: p.vial.unit === "kg" ? p.vial.volumeMl * 1000 : p.vial.volumeMl }, "");
    if (Number.isFinite(v) && v > 0 && p.vial.components.length === 1) return { value: v, unit: (p.vial.unit ?? "mL") === "mL" ? "mg/mL" : "mg/g" };
  }
  return p.concentration ? { value: p.concentration.value, unit: p.concentration.unit as ConcUnit } : undefined;
}

export function instantDoses(db: DemoDB, p: Product | undefined, species: string | undefined, kg: number | undefined): InstantDoses {
  if (!p) return { list: [] };
  const code: SpeciesCode | undefined = speciesFromPatient(species) ?? (species?.trim() ? `x:${species.trim()}` : undefined);
  const mols = (p.composition ?? []).map((c) => allMolecules(db).find((m) => m.id === c.moleculeId)).filter((m): m is Molecule => !!m);
  // Molécule interdite pour l'espèce : on l'affiche avant tout, même sans poids.
  if (code) for (const m of mols.length ? mols : [{ id: "", name: p.activeIngredient || p.name, synonyms: [], family: "autre", species: [], posologies: [], added: true, amm: false, anecdotal: false, fiches: [] } as Molecule]) {
    const fake = { id: "", species: code, scheme: "", min: 1, max: 1, unit: "mg/kg", bound: "fourchette", route: "", frequency: "", perDay: null } as unknown as Posology;
    const bad = compute({ molecule: m, posology: fake, species: code, kg: 1, dose: 1 })?.alerts.find((a) => a.block);
    if (bad) return { list: [], blocked: bad.text };
  }
  if (!(kg && kg > 0)) return { list: [], why: "Écrivez le poids pour obtenir la dose." };
  const label = labelDosesFor(p, kg, species).filter((x) => x.value > 0);
  if (label.length) return { list: label.map((x) => ({ text: x.text, qty: x.value, unit: x.dose.unit, frequency: x.dose.frequency, duration: x.dose.duration, purpose: x.dose.purpose, sure: true, warnings: x.warning ? [x.warning] : [], detail: `Notice : ${fr(x.dose.qty)} ${x.dose.unit} pour ${fr(x.dose.perKg)} kg` })) };
  if (!code) return { list: [], why: "Choisissez l'espèce pour obtenir la dose." };

  const own = (p.speciesDoses ?? []).map((d, i) => ({ d, po: dosePosology(p, d, i) })).filter((x) => x.po.species === code);
  const single = mols.length === 1 ? mols[0]! : undefined;
  const pool = own.length
    ? own.map(({ d, po }) => ({ po, purpose: d.purpose, route: d.route, frequency: d.frequency, duration: d.duration, sure: true, src: "Fiche du produit", m: { id: "", name: p.name, synonyms: [p.activeIngredient ?? ""], family: single?.family ?? "autre", species: [code], posologies: [], added: true, amm: false, anecdotal: false, fiches: [] } as Molecule }))
    : (single?.posologies ?? []).filter((x) => x.species === code).map((po) => { const u = purposeOf(db, po), ok = statusOf(db, single!.id) === "valide"; return { po, purpose: u.purpose, route: po.route, frequency: po.frequency, duration: undefined, sure: ok, src: ok ? "Formulaire validé" : "Formulaire, à vérifier", m: single! }; });
  if (!pool.length) return { list: [], why: mols.length > 1 ? "Association de plusieurs molécules : notez la dose de la notice sur la fiche du produit." : p.composition?.length ? `Pas de dose connue pour ${species?.toLowerCase()}. Écrivez la posologie vous-même.` : "Aucune dose sur la fiche de ce produit. Écrivez la posologie, ou complétez la fiche une fois pour toutes." };
  const conc = concOf(p);
  const list = pool.flatMap((x): InstantDose[] => {
    const dose = mid(x.po), r = compute({ molecule: x.m, posology: x.po, species: code, kg, dose, conc: conc?.value, concUnit: conc?.unit, humanProduct: p.humanUse });
    if (!r || r.blocked || /\/L$/.test(x.po.unit)) return [];
    const qty = toNum(r.main);
    if (!(qty > 0)) return [];
    const real = !["mg", "µg", "g", "UI"].includes(r.mainUnit) || (r.mainUnit === "g" && !!conc);
    return [{
      text: `${r.main} ${r.mainUnit}`, qty: real ? qty : 0, unit: r.mainUnit, route: x.route, frequency: x.frequency, duration: x.duration, purpose: x.purpose, sure: x.sure,
      detail: `${x.src} : ${fr(dose)} ${x.po.unit}${x.po.min !== x.po.max ? ` (${fr(x.po.min)} à ${fr(x.po.max)})` : ""}${conc ? ` · ${fr(conc.value)} ${conc.unit}` : ""}`,
      warnings: [...(real ? [] : ["Concentration absente de la fiche du produit : volume non calculé."]), ...r.alerts.filter((a) => a.level !== "info").map((a) => {
        // Dose unique sur la fiche (pas de fourchette) : on dit la dose réelle après arrondi, et l'écart.
        const real1 = x.po.min === x.po.max ? /dose réelle \(([^ )]+)/.exec(a.text)?.[1] : undefined;
        if (!real1) return a.text;
        const got = Number(real1.replace(",", ".")), gap = Math.round((got / x.po.min - 1) * 100);
        return `Arrondi au quart de comprimé : ${fr(got)} ${x.po.unit}, soit ${gap > 0 ? "+" : "−"}${Math.abs(gap)} %.`;
      })],
    }];
  });
  return list.length ? { list } : { list: [], why: "Dose impossible à calculer : vérifiez la concentration sur la fiche du produit." };
}

/** Phrase de posologie prête à imprimer. */
export const doseSentence = (d: InstantDose) => [d.text, /litres? d'eau/.test(d.text) ? "" : d.route, d.frequency, d.duration && `pendant ${d.duration.replace(/^pendant /i, "")}`].filter(Boolean).join(", ");
