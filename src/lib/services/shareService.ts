/**
 * Import de fiches reçues d'un autre cabinet (format Cliva) : chaque fiche devient une fiche de la clinique,
 * en brouillon, modifiable. L'organigramme reçu ajoute les postes qui manquent (DG seulement).
 */
import { uid } from "../format";
import type { ParsedItem } from "../share";
import type { AdviceCategory, ClinicDay, MessageTemplate, OrgPosition, ProcessSheet, ProphylaxisProgram, ProphyStepTemplate, Protocol, TaskFrequency } from "../types";
import { audit, fail, nextCode, produce, requireRole, type Service } from "./core";

const isDG = (r: string) => r === "dg";

export const importSharedItems: Service<{ items: ParsedItem[]; from?: string }, number> = (db, ctx, { items, from }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "assistant", "gerant", "associe", "accueil"], "import de fiches");
    if (!items.length) fail("Rien à importer.");
    const tag = from ? `Importé de ${from}` : "Importé";
    let n = 0;
    const findPos = (t?: string) => (t ? d.orgPositions?.find((p) => p.title.toLowerCase() === t.toLowerCase())?.id : undefined);
    for (const it of items) {
      const x = it.data as Record<string, never>;
      if (it.kind === "protocol") {
        const p = x as unknown as Omit<Protocol, "id" | "code" | "status" | "version" | "authorId" | "updatedAt">;
        (d.protocols = d.protocols ?? []).unshift({ ...p, steps: p.steps.map((s) => ({ ...s, id: uid("st") })), summary: [p.summary, `(${tag})`].filter(Boolean).join(" "), id: uid("pro"), code: nextCode(d, "pro", "PRO"), status: "brouillon", version: 1, authorId: ctx.user.id, updatedAt: ctx.now });
        n++;
      } else if (it.kind === "process") {
        if (ctx.user.roleId === "confrere") continue;
        const p = x as unknown as { title: string; scope: ProcessSheet["scope"]; domain: string; objective: string; trigger: string; owner?: string; steps: { text: string; position?: string; delay?: string; tool?: string }[]; documents: string[]; indicators: string[]; faq: { q: string; a: string }[]; keywords: string[] };
        (d.processes = d.processes ?? []).unshift({ id: uid("prc"), code: nextCode(d, "prc", "PRC", 3), title: p.title, scope: p.scope, domain: p.domain, objective: [p.objective, `(${tag})`].filter(Boolean).join(" "), trigger: p.trigger, ownerPositionId: findPos(p.owner), steps: p.steps.map((s) => ({ id: uid("pst"), text: [s.text, s.position && !findPos(s.position) ? `(poste : ${s.position})` : ""].filter(Boolean).join(" "), positionId: findPos(s.position), delay: s.delay, tool: s.tool })), documents: p.documents, indicators: p.indicators, faq: p.faq, keywords: p.keywords, status: "brouillon", version: 1, authorId: ctx.user.id, updatedAt: ctx.now });
        n++;
      } else if (it.kind === "orgchart") {
        if (!isDG(ctx.user.roleId)) fail("Seul le DG importe un organigramme.");
        type P = { title: string; department: string; parent?: string; backup?: string; mission: string; tasks: { text: string; frequency: string }[]; responsibilities: string[]; skills: string[]; interactions: { kind: "interne" | "externe"; with?: string; partner?: string; subject: string; frequency?: string }[]; leaveRule?: string };
        const list = (x as unknown as { positions: P[] }).positions;
        d.orgPositions = d.orgPositions ?? [];
        const added: { p: P; id: string }[] = [];
        let order = Math.max(0, ...d.orgPositions.map((p) => p.order));
        for (const p of list) {
          if (findPos(p.title)) continue;
          const pos: OrgPosition = { id: uid("pos"), title: p.title, department: p.department, holderIds: [], mission: p.mission, tasks: p.tasks.map((t) => ({ id: uid("tsk"), text: t.text, frequency: t.frequency as TaskFrequency })), responsibilities: p.responsibilities, skills: p.skills, interactions: [], leaveRule: p.leaveRule, order: ++order, updatedAt: ctx.now };
          d.orgPositions.push(pos);
          added.push({ p, id: pos.id });
        }
        // Rattachements, remplaçants et échanges internes, une fois tous les postes créés (par intitulé).
        for (const { p, id } of added) {
          const pos = d.orgPositions.find((y) => y.id === id)!;
          pos.parentId = findPos(p.parent) !== id ? findPos(p.parent) : undefined;
          pos.backupId = findPos(p.backup) !== id ? findPos(p.backup) : undefined;
          pos.interactions = p.interactions.map((i) => ({ id: uid("itr"), kind: i.kind, withPositionId: i.kind === "interne" ? findPos(i.with) : undefined, partner: i.kind === "externe" ? i.partner : undefined, subject: i.subject, frequency: i.frequency })).filter((i) => (i.kind === "interne" ? !!i.withPositionId && i.withPositionId !== id : !!i.partner));
        }
        n += added.length;
      } else if (it.kind === "advice") {
        const a = x as unknown as { title: string; category: AdviceCategory; species: string[]; keywords: string[]; body: string };
        const lib = (d.adviceTemplates = d.adviceTemplates ?? []);
        const title = lib.some((t) => t.title.toLowerCase() === a.title.toLowerCase()) ? `${a.title} (${tag.toLowerCase()})` : a.title;
        lib.push({ id: uid("adv"), title, category: a.category, species: a.species.length ? a.species : undefined, keywords: a.keywords, body: a.body, active: true, authorId: ctx.user.id, updatedAt: ctx.now });
        n++;
      } else if (it.kind === "prophylaxis") {
        if (["accueil", "confrere"].includes(ctx.user.roleId)) continue;
        const p = x as unknown as Omit<ProphylaxisProgram, "id" | "code" | "active" | "createdAt">;
        const lib = (d.prophylaxisPrograms = d.prophylaxisPrograms ?? []);
        // Les produits sont rattachés aux articles du stock qui portent le même nom ; sinon ils restent hors catalogue, sans prix.
        const byName = (n?: string) => (n ? d.products.find((y) => y.name.toLowerCase() === n.toLowerCase())?.id : undefined);
        const steps: ProphyStepTemplate[] = p.steps.map((s) => ({ ...s, id: uid("pst"), productId: byName(s.product), products: s.products?.length ? s.products.map((y) => ({ ...y, id: uid("ppr"), productId: byName(y.name) })) : undefined }));
        const name = lib.some((y) => y.name.toLowerCase() === p.name.toLowerCase()) ? `${p.name} (${tag.toLowerCase()})` : p.name;
        lib.push({ ...p, name, steps, description: [p.description, `(${tag} : relisez les produits, doses et quantités avant de l'appliquer.)`].filter(Boolean).join(" "), id: uid("pgm"), code: nextCode(d, "prophyProgram", "PRO"), active: true, createdAt: ctx.now.slice(0, 10) });
        n++;
      } else if (it.kind === "message") {
        const m = x as unknown as Omit<MessageTemplate, "id">;
        if (d.templates.some((y) => y.name.toLowerCase() === m.name.toLowerCase())) continue;
        d.templates.push({ ...m, id: uid("tpl") });
        n++;
      } else if (it.kind === "lexicon") {
        const t = x as unknown as { term: string; cat: never; def: string; syn?: string };
        const list = (d.lexiconTerms = d.lexiconTerms ?? []);
        if (list.some((y) => y.term.toLowerCase() === t.term.toLowerCase())) continue;
        list.push({ id: uid("lex"), term: t.term, cat: t.cat, def: t.def, syn: t.syn, authorId: ctx.user.id, updatedAt: ctx.now });
        n++;
      } else if (it.kind === "clinicDay") {
        const c = x as unknown as Omit<ClinicDay, "id" | "createdById" | "createdAt">;
        const list = (d.clinicDays = d.clinicDays ?? []);
        if (list.some((y) => y.title.toLowerCase() === c.title.toLowerCase())) continue;
        if ((c.recurrence === "annuelle" && !c.md) || (c.recurrence === "unique" && !c.date) || (c.recurrence === "regle" && !(c.nth && c.weekday != null && c.month))) continue;
        list.push({ ...c, id: uid("jour"), createdById: ctx.user.id, createdAt: ctx.now });
        n++;
      }
    }
    if (!n) fail("Rien de nouveau à importer : ces éléments existent déjà.");
    audit(d, ctx, { module: "Organisation", action: "Fiches importées", target: tag, newValue: String(n) });
    return { message: `${n} élément(s) importé(s)${from ? ` de ${from}` : ""}. Les fiches sont en brouillon : relisez-les avant de les valider.`, data: n };
  });
