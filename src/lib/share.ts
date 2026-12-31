/**
 * Partage de fiches entre cabinets au format Cliva (fichier JSON lisible) :
 * - une fiche seule : { "format": "cliva-sheet", "version": 1, "kind": "protocol", "data": {…} }
 * - plusieurs fiches : { "format": "cliva-pack", "version": 1, "from": "Clinique X", "exportedAt": "…", "items": [{ "kind", "data" }] }
 * Le fichier ne contient que le contenu des fiches : jamais d'identifiant interne, de nom de membre de l'équipe,
 * de client ou d'animal. À l'import, chaque fiche est relue, nettoyée et créée en brouillon, modifiable.
 */
import { programSpecies } from "./speciesTag";
import { ADVICE_CATEGORIES } from "./advice";
import { LEXICON_CATS, type LexiconCat } from "./lexicon";
import type { AdviceCategory, ClinicDay, DemoDB, MessageTemplate, OrgPosition, ProcessSheet, ProphylaxisProgram, ProphyKind, ProphyQtyBasis, Protocol, ProtocolCategory } from "./types";
import { WORLD_DAY_CATS } from "./worldDays";

import {bdClean,type BandDose} from "./bandDose";
export type ShareKind = "protocol" | "process" | "orgchart" | "advice" | "prophylaxis" | "message" | "lexicon" | "clinicDay";
export const SHARE_KINDS: Record<ShareKind, string> = {
  protocol: "Protocole ou fiche",
  process: "Fiche de process",
  orgchart: "Organigramme et fiches de poste",
  advice: "Fiche de conseils",
  prophylaxis: "Programme de prophylaxie",
  message: "Modèle de message (relance)",
  lexicon: "Terme du lexique",
  clinicDay: "Journée du calendrier",
};

export interface ShareItem { kind: ShareKind; data: Record<string, unknown> }
export interface ParsedItem extends ShareItem { title: string }

/* ───── Export : contenu seulement ───── */

export function exportProtocol(p: Protocol) {
  return { title: p.title, category: p.category, subject: p.subject, species: p.species, summary: p.summary, steps: p.steps.map((s, i) => ({ id: `st-${i + 1}`, text: s.text, critical: !!s.critical })), materials: p.materials, warnings: p.warnings, links: p.links };
}
export function exportProcess(db: DemoDB, p: ProcessSheet) {
  const pos = (id?: string) => (id ? db.orgPositions?.find((x) => x.id === id)?.title : undefined);
  return { title: p.title, scope: p.scope, domain: p.domain, objective: p.objective, trigger: p.trigger, owner: pos(p.ownerPositionId), steps: p.steps.map((s) => ({ text: s.text, position: pos(s.positionId), delay: s.delay, tool: s.tool })), documents: p.documents, indicators: p.indicators, faq: p.faq, keywords: p.keywords };
}
export function exportOrgchart(db: DemoDB) {
  const list = [...(db.orgPositions ?? [])].sort((a, b) => a.order - b.order);
  const title = (id?: string) => (id ? list.find((x) => x.id === id)?.title : undefined);
  return { positions: list.map((p) => ({ title: p.title, department: p.department, parent: title(p.parentId), backup: title(p.backupId), mission: p.mission, tasks: p.tasks.map((t) => ({ text: t.text, frequency: t.frequency })), responsibilities: p.responsibilities, skills: p.skills, interactions: p.interactions.map((i) => ({ kind: i.kind, with: title(i.withPositionId), partner: i.partner, subject: i.subject, frequency: i.frequency })), leaveRule: p.leaveRule })) };
}

/** Programme de prophylaxie : actions, produits et quantités ; sans prix ni article du stock (propres à chaque cabinet). */
export function exportProphylaxis(p: ProphylaxisProgram) {
  return { name: p.name, species: p.species, speciesList: programSpecies(p), category: p.category, startLabel: p.startLabel, advice: p.advice, description: p.description, steps: p.steps.map((s) => ({ day: s.day, week: s.week, kind: s.kind, label: s.label, product: s.product, dose: s.dose, route: s.route, note: s.note, products: (s.products ?? []).map((x) => ({ name: x.name, measure:x.measure?{...x.measure,buy:undefined,shot:undefined}:undefined, role: x.role, basis: x.basis, qty: x.qty, per: x.per, unit: x.unit, note: x.note })) })) };
}
export function exportMessage(m: MessageTemplate) {
  return { name: m.name, channel: m.channel, body: m.body, stage: m.stage, context: m.context };
}

export function shareFile(items: ShareItem[], from: string): string {
  const at = new Date().toISOString();
  const body = items.length === 1 ? { format: "cliva-sheet", version: 1, kind: items[0]!.kind, from, exportedAt: at, data: items[0]!.data } : { format: "cliva-pack", version: 1, from, exportedAt: at, items };
  return JSON.stringify(body, null, 2);
}

/* ───── Import : lecture et nettoyage ───── */

const str = (x: unknown, n = 300) => (typeof x === "string" ? x.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, n) : "");
const strs = (x: unknown, max = 50, n = 300) => (Array.isArray(x) ? x.map((v) => str(v, n)).filter(Boolean).slice(0, max) : []);
const obj = (x: unknown) => (x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
const arr = (x: unknown, max = 100) => (Array.isArray(x) ? x.slice(0, max).map(obj) : []);
const https = (u: string) => /^https:\/\//i.test(u);
const PROPHY_KINDS: ProphyKind[] = ["vaccination", "deparasitage", "vitamines", "complement_alimentaire", "anticoccidien", "antibiotique", "desinfection", "pesee", "autre"];
const BASES: ProphyQtyBasis[] = ["par_sujet", "pour_n", "forfait"];
const pnum = (x: unknown, hi: number) => (typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= hi ? x : undefined);

const PROTOCOL_CATS: ProtocolCategory[] = ["prise_en_charge", "parcours_client", "accueil", "avant_visite", "avant_chirurgie", "soins", "hygiene", "autre"];

function clean(kind: ShareKind, d0: unknown): { data: Record<string, unknown>; title: string } | string {
  const d = obj(d0);
  switch (kind) {
    case "protocol": {
      const steps = arr(d.steps, 80).map((s) => ({ text: str(s.text, 500), critical: s.critical === true })).filter((s) => s.text);
      const title = str(d.title, 150);
      if (!title || !steps.length) return "Protocole sans titre ou sans étape.";
      const cat = PROTOCOL_CATS.includes(d.category as ProtocolCategory) ? (d.category as ProtocolCategory) : "autre";
      return { title, data: { title, category: cat, subject: str(d.subject, 200), species: strs(d.species, 15, 40), summary: str(d.summary, 1000), steps, materials: strs(d.materials, 60, 200), warnings: str(d.warnings, 1000), links: arr(d.links, 20).map((l) => ({ label: str(l.label, 120), url: str(l.url, 400) })).filter((l) => l.label && https(l.url)) } };
    }
    case "process": {
      const steps = arr(d.steps, 80).map((s) => ({ text: str(s.text, 500), position: str(s.position, 120) || undefined, delay: str(s.delay, 80) || undefined, tool: str(s.tool, 120) || undefined })).filter((s) => s.text);
      const title = str(d.title, 150);
      if (!title || !steps.length) return "Fiche de process sans titre ou sans étape.";
      return { title, data: { title, scope: d.scope === "externe" ? "externe" : "interne", domain: str(d.domain, 80), objective: str(d.objective, 1000), trigger: str(d.trigger, 500), owner: str(d.owner, 120) || undefined, steps, documents: strs(d.documents, 40, 200), indicators: strs(d.indicators, 30, 200), faq: arr(d.faq, 40).map((f) => ({ q: str(f.q, 300), a: str(f.a, 1000) })).filter((f) => f.q && f.a), keywords: strs(d.keywords, 40, 60) } };
    }
    case "orgchart": {
      const positions = arr(d.positions, 80).map((p) => ({ title: str(p.title, 120), department: str(p.department, 80), parent: str(p.parent, 120) || undefined, backup: str(p.backup, 120) || undefined, mission: str(p.mission, 1000), tasks: arr(p.tasks, 60).map((t) => ({ text: str(t.text, 300), frequency: ["quotidien", "hebdomadaire", "mensuel", "ponctuel"].includes(str(t.frequency, 20)) ? str(t.frequency, 20) : "ponctuel" })).filter((t) => t.text), responsibilities: strs(p.responsibilities, 40), skills: strs(p.skills, 40), interactions: arr(p.interactions, 40).map((i) => ({ kind: i.kind === "externe" ? "externe" : "interne", with: str(i.with, 120) || undefined, partner: str(i.partner, 120) || undefined, subject: str(i.subject, 300), frequency: str(i.frequency, 60) || undefined })).filter((i) => i.subject), leaveRule: str(p.leaveRule, 300) || undefined })).filter((p) => p.title);
      if (!positions.length) return "Organigramme vide.";
      return { title: `Organigramme (${positions.length} postes)`, data: { positions } };
    }
    case "advice": {
      const title = str(d.title, 150);
      const body = str(d.body, 4000);
      if (!title || !body) return "Conseil sans titre ou sans texte.";
      const cat = (Object.keys(ADVICE_CATEGORIES) as AdviceCategory[]).includes(d.category as AdviceCategory) ? (d.category as AdviceCategory) : "autre";
      return { title, data: { title, category: cat, species: strs(d.species, 15, 40), keywords: strs(d.keywords, 30, 60), body } };
    }
    case "prophylaxis": {
      const name = str(d.name, 150);
      const species = str(d.species, 40);
      const steps = arr(d.steps, 120).map((s) => ({
        day: Math.round(pnum(s.day, 3650) ?? -1), week: pnum(s.week, 520), kind: PROPHY_KINDS.includes(s.kind as ProphyKind) ? (s.kind as ProphyKind) : "autre", label: str(s.label, 200),
        product: str(s.product, 150) || undefined, dose: str(s.dose, 120) || undefined, route: str(s.route, 80) || undefined, note: str(s.note, 500) || undefined,
        products: arr(s.products, 12).map((x) => ({ name: str(x.name, 150), measure:x.measure?bdClean(x.measure as BandDose,true):undefined, role: x.role === "equivalent" ? "equivalent" : "principal", basis: BASES.includes(x.basis as ProphyQtyBasis) ? x.basis : "par_sujet", qty: pnum(x.qty, 1e6) ?? 0, per: pnum(x.per, 1e6), unit: str(x.unit, 30) || undefined, note: str(x.note, 300) || undefined })).filter((x) => x.name && x.qty > 0),
      })).filter((s) => s.label && s.day >= 0);
      if (!name || !species || !steps.length) return "Programme sans nom, sans espèce ou sans action.";
      return { title: `${name} (${species})`, data: { name, species, speciesList: Array.isArray(d.speciesList) ? strs(d.speciesList, 20, 40) : undefined, category: str(d.category, 80) || undefined, startLabel: str(d.startLabel, 120) || "Début du programme (J0)", advice: str(d.advice, 3000) || undefined, description: str(d.description, 1500) || undefined, steps } };
    }
    case "message": {
      const name = str(d.name, 120);
      const body = str(d.body, 2000);
      if (!name || !body) return "Modèle de message sans nom ou sans texte.";
      return { title: name, data: { name, body, channel: ["sms", "whatsapp", "email"].includes(d.channel as string) ? d.channel : "whatsapp", stage: str(d.stage, 40) || undefined, context: ["compagnie", "rente", "prospect", "general"].includes(d.context as string) ? d.context : undefined } };
    }
    case "lexicon": {
      const term = str(d.term, 80);
      const def = str(d.def, 600);
      if (!term || !def) return "Terme sans définition.";
      return { title: term, data: { term, def, syn: str(d.syn, 120) || undefined, cat: (Object.keys(LEXICON_CATS) as LexiconCat[]).includes(d.cat as LexiconCat) ? d.cat : "general" } };
    }
    case "clinicDay": {
      const title = str(d.title, 120);
      const rec = d.recurrence === "regle" || d.recurrence === "unique" ? d.recurrence : "annuelle";
      if (!title) return "Journée sans nom.";
      const num = (x: unknown, lo: number, hi: number) => (typeof x === "number" && x >= lo && x <= hi ? Math.round(x) : undefined);
      return {
        title,
        data: {
          title, kind: ["mondiale", "nationale", "campagne", "evenement"].includes(d.kind as string) ? d.kind : "evenement", cat: Object.keys(WORLD_DAY_CATS).includes(d.cat as string) ? d.cat : "sante", recurrence: rec,
          md: /^\d{2}-\d{2}$/.test(str(d.md, 5)) ? str(d.md, 5) : undefined, date: /^\d{4}-\d{2}-\d{2}$/.test(str(d.date, 10)) ? str(d.date, 10) : undefined,
          nth: num(d.nth, -1, 5), weekday: num(d.weekday, 0, 6), month: num(d.month, 1, 12), days: num(d.days, 1, 31), remindDays: num(d.remindDays, 0, 120), idea: str(d.idea, 600) || undefined,
        } as Partial<ClinicDay>,
      };
    }
  }
}

/** Lit un fichier Cliva (fiche seule ou paquet) ; renvoie les fiches valides et les erreurs. */
export function parseShareFile(text: string): { from?: string; items: ParsedItem[]; errors: string[] } {
  let raw: Record<string, unknown>;
  try {
    raw = obj(JSON.parse(text));
  } catch {
    return { items: [], errors: ["Fichier illisible : ce n'est pas un fichier Cliva (JSON)."] };
  }
  const list: { kind: unknown; data: unknown }[] = raw.format === "cliva-sheet" ? [{ kind: raw.kind, data: raw.data }] : raw.format === "cliva-pack" && Array.isArray(raw.items) ? (raw.items as { kind: unknown; data: unknown }[]).slice(0, 200) : [];
  if (!list.length) return { items: [], errors: ["Ce fichier n'est pas une fiche Cliva (format « cliva-sheet » ou « cliva-pack » attendu)."] };
  if (typeof raw.version === "number" && raw.version > 1) return { items: [], errors: ["Fichier fait avec une version plus récente de Cliva : mettez Cliva à jour."] };
  const items: ParsedItem[] = [];
  const errors: string[] = [];
  list.forEach((it, i) => {
    const kind = it?.kind as ShareKind;
    if (!SHARE_KINDS[kind]) return void errors.push(`Élément ${i + 1} : type « ${String(it?.kind)} » inconnu.`);
    let r;
    try{r=clean(kind,it.data)}catch{errors.push("Élément "+(i+1)+" · données ou paramètres de dosage invalides.");return}
    if (typeof r === "string") errors.push(`Élément ${i + 1} : ${r}`);
    else items.push({ kind, data: r.data, title: r.title });
  });
  return { from: str(raw.from, 120) || undefined, items, errors };
}

export type { OrgPosition };
