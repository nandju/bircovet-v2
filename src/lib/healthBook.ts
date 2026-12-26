/**
 * Carnet de santé d'un animal : tout son suivi au même endroit, rassemblé à partir des dossiers existants
 * (rien n'est saisi deux fois) — vaccins, déparasitages, médicaments donnés à la maison ou en clinique,
 * pathologies diagnostiquées ou suspectées.
 */
import type { DemoDB, Product } from "./types";

export type Where = "clinique" | "maison" | "pharmacie" | "ailleurs";

export interface BookEntry {
  id: string;
  date: string;
  label: string;
  detail?: string;
  where: Where;
  /** Origine : fiche, ordonnance, hospitalisation, programme. */
  source?: { code: string; href?: string };
  nextDue?: string;
  lotRef?: string;
  status?: string;
}

export interface Condition {
  key: string;
  label: string;
  status: "diagnostiquee" | "a_confirmer" | "suspectee";
  first: string;
  last: string;
  sources: { code: string; href: string; date: string }[];
}

export interface HealthBook {
  vaccines: BookEntry[];
  antiparasitic: BookEntry[];
  treatments: BookEntry[];
  conditions: Condition[];
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const PARASITE = /vermifug|deparasit|antiparasit|praziquantel|pyrantel|fenbendazole|febantel|albendazole|mebendazole|oxfendazole|levamisole|niclosamide|emodepside|milbemycine|selamectine|ivermectine|moxidectine|doramectine|eprinomectine|fipronil|permethrine|deltamethrine|cypermethrine|flumethrine|amitraz|fluralaner|afoxolaner|sarolaner|lotilaner|imidaclopride|pipette/;

export const isAntiparasitic = (text: string, p?: Pick<Product, "category">) => p?.category === "antiparasitaire" || PARASITE.test(norm(text));

const RX_STATUS: Record<string, string> = { brouillon: "ordonnance non validée", a_valider: "à valider", validee: "prescrit", partiellement_delivree: "délivré en partie", delivree: "délivré" };

/** Pathologies : on découpe le diagnostic (« ; » ou retour à la ligne) et les hypothèses (aussi « , »). */
function splitConditions(text: string, commas: boolean): string[] {
  return text
    .split(commas ? /[;\n,]+/ : /[;\n]+/)
    .map((x) => x.replace(/^[\s\-–•*]+|[\s.]+$/g, "").replace(/\s+/g, " "))
    .filter((x) => x.length >= 3 && !/^(aucun|rien|ras|r\.a\.s|neant|néant|animal apte)/i.test(x));
}

export function healthBook(db: DemoDB, patientId: string): HealthBook {
  const pt = db.patients.find((p) => p.id === patientId);
  const prod = (id?: string) => (id ? db.products.find((p) => p.id === id) : undefined);
  const pname = (p?: Product) => p?.brandName ?? p?.name ?? "Produit";
  const consult = (id?: string) => (id ? db.consultations.find((c) => c.id === id) : undefined);
  const vaccines: BookEntry[] = [];
  const antiparasitic: BookEntry[] = [];
  const treatments: BookEntry[] = [];
  if (!pt) return { vaccines, antiparasitic, treatments, conditions: [] };

  // Carnet : vaccins (et déparasitages notés au carnet, par les campagnes par exemple).
  for (const v of pt.vaccinations) {
    // Le soin est déjà repris de la consultation : la ligne du carnet ne porte que son rappel.
    if (v.careId && consult(v.consultationId)?.administered?.some((a) => a.id === v.careId)) continue;
    const c = consult(v.consultationId);
    const e: BookEntry = { id: v.id, date: v.date, label: v.name, where: c ? "clinique" : "ailleurs", nextDue: v.nextDue, lotRef: v.lotRef, source: c ? { code: c.code, href: `/consultations/${c.id}` } : undefined };
    (isAntiparasitic(v.name, prod(v.productId)) ? antiparasitic : vaccines).push(e);
  }
  // Programmes de prophylaxie : déparasitages et autres actions faites (les vaccins y sont déjà au carnet).
  for (const pl of db.prophylaxisPlans ?? []) {
    if (pl.patientId !== pt.id) continue;
    for (const s of pl.steps) {
      if (s.status !== "fait" || s.kind === "vaccination" || s.kind === "pesee") continue;
      const label = `${s.label}${s.product ? ` (${s.product})` : ""}`;
      const e: BookEntry = { id: `${pl.id}-${s.id}`, date: s.doneDate ?? s.dueDate, label, detail: [s.dose, s.route, s.doneNote].filter(Boolean).join(" · ") || undefined, where: "clinique", lotRef: s.lotRef, source: { code: pl.code } };
      (s.kind === "deparasitage" || isAntiparasitic(label) ? antiparasitic : treatments).push(e);
    }
  }
  // Ordonnances : médicaments donnés pour la maison, faits en clinique, ou à acheter en pharmacie.
  for (const r of db.prescriptions) {
    if (r.patientId !== pt.id || r.status === "annulee") continue;
    const p = prod(r.productId);
    const label = r.external ? (r.molecule || pname(p)) : pname(p);
    const where: Where = r.external ? "pharmacie" : r.care === "clinique" ? "clinique" : "maison";
    const e: BookEntry = { id: r.id, date: r.date.slice(0, 10), label, detail: [r.dose, r.frequency, r.duration].filter(Boolean).join(" · ") || undefined, where, status: RX_STATUS[r.status], source: { code: r.orderCode ?? r.code, href: r.consultationId ? `/consultations/${r.consultationId}` : r.hospitalizationId ? `/hospitalisation/${r.hospitalizationId}` : undefined } };
    (isAntiparasitic(`${label} ${p?.activeIngredient ?? ""}`, p) ? antiparasitic : treatments).push(e);
  }
  // Consultations : soins faits sur place (injections…).
  for (const c of db.consultations) {
    if (c.patientId !== pt.id) continue;
    for (const a of c.administered ?? []) {
      const p = prod(a.productId);
      const e: BookEntry = { id: a.id, date: c.date.slice(0, 10), label: pname(p), detail: `${a.qty.toLocaleString("fr-FR")} ${p?.clinicUse?.unit ?? ""} ${a.route}`.replace(/\s+/g, " ").trim(), nextDue: pt.vaccinations.find((v) => v.careId === a.id)?.nextDue, where: "clinique", lotRef: a.draws?.map((x) => x.lotRef).join(", ") || undefined, source: { code: c.code, href: `/consultations/${c.id}` } };
      (isAntiparasitic(`${pname(p)} ${p?.activeIngredient ?? ""}`, p) ? antiparasitic : treatments).push(e);
    }
  }
  // Hospitalisations : produits utilisés pendant le séjour.
  for (const h of db.hospitalizations ?? []) {
    if (h.patientId !== pt.id) continue;
    for (const a of h.careActs) {
      if (!a.productId) continue;
      const p = prod(a.productId);
      treatments.push({ id: a.id, date: a.date.slice(0, 10), label: pname(p), detail: [a.label, a.qty ? `× ${a.qty}` : ""].filter(Boolean).join(" "), where: "clinique", source: { code: h.code, href: `/hospitalisation/${h.id}` } });
    }
  }

  // Pathologies.
  const map = new Map<string, Condition>();
  const rank = { diagnostiquee: 3, a_confirmer: 2, suspectee: 1 } as const;
  const add = (label: string, status: Condition["status"], date: string, src: { code: string; href: string; date: string }) => {
    const key = norm(label);
    const cur = map.get(key);
    if (!cur) {
      map.set(key, { key, label: label.charAt(0).toUpperCase() + label.slice(1), status, first: date, last: date, sources: [src] });
      return;
    }
    if (rank[status] > rank[cur.status]) cur.status = status;
    if (date < cur.first) cur.first = date;
    if (date > cur.last) cur.last = date;
    if (!cur.sources.some((s) => s.code === src.code)) cur.sources.push(src);
  };
  for (const c of db.consultations) {
    if (c.patientId !== pt.id) continue;
    const day = c.date.slice(0, 10);
    const src = { code: c.code, href: `/consultations/${c.id}`, date: day };
    const confirmed = c.status === "valide" || !!c.legacy;
    for (const d of splitConditions(c.diagnosis ?? "", false)) add(d, confirmed ? "diagnostiquee" : "a_confirmer", day, src);
    for (const d of splitConditions(c.hypotheses ?? "", true)) add(d, "suspectee", day, src);
  }
  const byDate = (a: BookEntry, b: BookEntry) => b.date.localeCompare(a.date);
  return {
    vaccines: vaccines.sort(byDate),
    antiparasitic: antiparasitic.sort(byDate),
    treatments: treatments.sort(byDate),
    conditions: [...map.values()].map((c) => ({ ...c, sources: c.sources.sort((a, b) => b.date.localeCompare(a.date)) })).sort((a, b) => rank[b.status] - rank[a.status] || b.last.localeCompare(a.last)),
  };
}

export const WHERE_LABEL: Record<Where, string> = { clinique: "En clinique", maison: "À la maison", pharmacie: "Acheté en pharmacie", ailleurs: "Noté au carnet" };
export const CONDITION_LABEL: Record<Condition["status"], string> = { diagnostiquee: "Diagnostiquée", a_confirmer: "Diagnostic à confirmer", suspectee: "Suspectée" };
