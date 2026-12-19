import { greetName } from "./humanText";
import { careTarget } from "./care";
import { addDays, formatDate, formatXOF } from "./format";
import { PERIODIC_STAGE, signatureOf } from "./followup";
import { daysFromDuration } from "./treatments";
import type { DemoDB, FollowUpPlan, FollowUpSource, FollowUpTouch, ID } from "./types";

/**
 * Suivi relié à une action : ce qu'on a fait pour le client (consultation, hospitalisation, prise en charge
 * en élevage, visite, programme de prophylaxie, vente) et le message qui va avec, selon le moment du suivi.
 * Exemples : le jour de la consultation, un mot chaleureux de remerciement ; sous traitement, des nouvelles
 * de l'animal et du traitement ; après une visite d'élevage, le compte rendu et les recommandations.
 */

export type ActionKind = "consultation" | "vaccination" | "chirurgie" | "hospitalisation" | "elevage" | "prophylaxie" | "vente" | "prospect" | "autre";

export interface LinkedAction {
  kind: ActionKind;
  source: FollowUpSource;
  sourceId?: ID;
  /** « Consultation du 05/12 : otite (Rex) ». */
  title: string;
  date: string;
  /** Animal ou exploitation concerné. */
  subject: string;
  reason?: string;
  diagnosis?: string;
  /** Traitements en cours ou prescrits (avec fin prévue). */
  treatments: { label: string; end?: string; home: boolean }[];
  /** Documents à joindre ou à remettre (compte rendu, programme, fiche de conseils). */
  docs: { label: string; path: string }[];
}

export const ACTION_LABEL: Record<ActionKind, string> = {
  consultation: "Consultation",
  vaccination: "Vaccination",
  chirurgie: "Chirurgie",
  hospitalisation: "Hospitalisation",
  elevage: "Intervention en élevage",
  prophylaxie: "Programme de prophylaxie",
  vente: "Vente",
  prospect: "Prospection",
  autre: "Suivi",
};

const fr = (d?: string) => (d ? formatDate(d) : "");

/** Action d'origine d'un suivi, lue dans les données de la clinique. */
export function linkedAction(db: DemoDB, plan: Pick<FollowUpPlan, "source" | "sourceId" | "patientId" | "farmId" | "label" | "motif" | "startDate" | "clientId">): LinkedAction | null {
  const base = { source: plan.source, sourceId: plan.sourceId, treatments: [] as LinkedAction["treatments"], docs: [] as LinkedAction["docs"] };
  const pet = plan.patientId ? db.patients.find((p) => p.id === plan.patientId) : undefined;
  const farm = plan.farmId ? db.farms.find((f) => f.id === plan.farmId) : undefined;
  if (plan.source === "consultation" && plan.sourceId) {
    const c = db.consultations.find((x) => x.id === plan.sourceId);
    if (!c) return null;
    const p = db.patients.find((x) => x.id === c.patientId);
    const text = `${c.reason} ${c.diagnosis} ${c.acts.map((a) => a.label).join(" ")}`;
    const kind: ActionKind = /vaccin/i.test(text) && !/traitement|infection|plaie/i.test(c.diagnosis ?? "") ? "vaccination" : /chirurg|st[ée]rilis|castration|ovario|suture|op[ée]ration/i.test(text) ? "chirurgie" : "consultation";
    const courses = (db.treatments ?? []).filter((t) => t.consultationId === c.id && t.status !== "arrete");
    const rx = db.prescriptions.filter((r) => r.consultationId === c.id);
    return {
      ...base,
      kind,
      title: `${ACTION_LABEL[kind]} du ${fr(c.date)} : ${c.diagnosis || c.reason} (${p?.name ?? "animal"})`,
      date: c.date.slice(0, 10),
      subject: p?.name ?? "votre animal",
      reason: c.reason,
      diagnosis: c.diagnosis,
      treatments: courses.length
        ? courses.map((t) => ({ label: t.label, end: addDays(t.startDate.slice(0, 10), Math.max(1, t.days) - 1), home: t.setting === "domicile" }))
        : rx.map((r) => {
            const prod = db.products.find((x) => x.id === r.productId);
            const days = daysFromDuration(r.duration);
            return { label: prod?.brandName ?? prod?.name ?? "traitement", end: days ? addDays(r.date.slice(0, 10), days - 1) : undefined, home: true };
          }),
      docs: [
        ...(rx.length ? [{ label: "Ordonnance", path: "/prescriptions" }] : []),
        ...((c.advice ?? []).length ? [{ label: "Fiche de conseils", path: `/consultations/${c.id}` }] : []),
        { label: "Compte rendu de consultation", path: `/consultations/${c.id}` },
      ],
    };
  }
  if (plan.source === "hospitalisation" && plan.sourceId) {
    const h = db.hospitalizations.find((x) => x.id === plan.sourceId);
    if (!h) return null;
    const p = db.patients.find((x) => x.id === h.patientId);
    const courses = (db.treatments ?? []).filter((t) => t.hospitalizationId === h.id && t.setting === "domicile" && t.status !== "arrete");
    return {
      ...base,
      kind: "hospitalisation",
      title: `Hospitalisation du ${fr(h.admittedAt)} : ${h.reason} (${p?.name ?? "animal"})`,
      date: (h.dischargedAt ?? h.admittedAt).slice(0, 10),
      subject: p?.name ?? "votre animal",
      reason: h.reason,
      treatments: courses.map((t) => ({ label: t.label, end: addDays(t.startDate.slice(0, 10), Math.max(1, t.days) - 1), home: true })),
      docs: [{ label: "Compte rendu de sortie", path: `/hospitalisation/${h.id}` }],
    };
  }
  if (plan.source === "prise_en_charge" && plan.sourceId) {
    const c = (db.careCases ?? []).find((x) => x.id === plan.sourceId);
    if (!c) return null;
    const f = db.farms.find((x) => x.id === c.farmId);
    return {
      ...base,
      kind: "elevage",
      title: `Prise en charge ${c.code} du ${fr(c.openedAt)} : ${c.diagnosis || c.complaint || "intervention"} (${f?.name ?? ""})`,
      date: c.openedAt.slice(0, 10),
      subject: `${careTarget(db, c)}${f ? ` à ${f.name}` : ""}`,
      reason: c.complaint,
      diagnosis: c.diagnosis,
      treatments: c.treatments.map((t) => {
        const days = daysFromDuration(t.duration);
        return { label: t.product, end: days ? addDays(c.openedAt.slice(0, 10), days - 1) : undefined, home: true };
      }),
      docs: [{ label: "Fiche de prise en charge (traitement, délais d'attente, recommandations)", path: `/exploitations/${c.farmId}` }],
    };
  }
  if (plan.source === "mission" && plan.sourceId) {
    const m = db.missions.find((x) => x.id === plan.sourceId);
    if (!m) return null;
    const f = farm ?? db.farms.find((x) => m.farmIds.includes(x.id));
    const reports = (db.writtenReports ?? []).filter((r) => r.missionId === m.id);
    return {
      ...base,
      kind: "elevage",
      title: `Visite ${m.code} du ${fr(m.date)} : ${m.objective}`,
      date: m.date.slice(0, 10),
      subject: f?.name ?? "votre exploitation",
      reason: m.objective,
      treatments: [],
      docs: [{ label: "Rapport de visite", path: `/missions/${m.id}` }, ...reports.map((r) => ({ label: `Compte rendu ${r.code}`, path: "/comptes-rendus" })), ...prophyDocs(db, f?.id)],
    };
  }
  if (plan.source === "prophylaxie" && plan.sourceId) {
    const pl = (db.prophylaxisPlans ?? []).find((x) => x.id === plan.sourceId);
    if (!pl) return null;
    const next = pl.steps.filter((s) => s.status === "a_faire").sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
    return {
      ...base,
      kind: "prophylaxie",
      title: `Programme ${pl.code} : ${pl.name}${next ? ` · prochaine étape ${next.label} le ${fr(next.dueDate)}` : ""}`,
      date: pl.startDate.slice(0, 10),
      subject: pet?.name ?? farm?.name ?? "vos animaux",
      treatments: [],
      docs: [{ label: `Programme de prophylaxie ${pl.code}`, path: "/prophylaxie" }],
    };
  }
  if (plan.source === "vente" && plan.sourceId) {
    const inv = db.invoices.find((x) => x.id === plan.sourceId);
    if (!inv) return null;
    return {
      ...base,
      kind: "vente",
      title: `Achat du ${fr(inv.date)} : ${inv.lines.slice(0, 3).map((l) => l.label).join(", ")}`,
      date: inv.date.slice(0, 10),
      subject: pet?.name ?? farm?.name ?? "vos animaux",
      treatments: inv.lines.filter((l) => l.kind === "produit").map((l) => ({ label: l.label, home: true })),
      docs: [],
    };
  }
  if (plan.source === "prospect") return { ...base, kind: "prospect", title: plan.label, date: plan.startDate, subject: "", treatments: [], docs: [] };
  return null;
}

function prophyDocs(db: DemoDB, farmId?: ID) {
  if (!farmId) return [];
  return (db.prophylaxisPlans ?? []).filter((p) => p.farmId === farmId && p.status === "en_cours").map((p) => ({ label: `Programme de prophylaxie ${p.code}`, path: "/prophylaxie" }));
}

/** Actions récentes d'un client, pour relier un suivi démarré à la main. */
export function recentActions(db: DemoDB, clientId: ID, today: string, days = 120): { source: FollowUpSource; sourceId: ID; label: string; date: string; patientId?: ID; farmId?: ID }[] {
  const since = addDays(today, -days);
  const pets = new Set(db.patients.filter((p) => p.ownerId === clientId).map((p) => p.id));
  const farms = db.farms.filter((f) => f.clientId === clientId);
  const farmIds = new Set(farms.map((f) => f.id));
  const out: ReturnType<typeof recentActions> = [];
  for (const c of db.consultations) if (c.clientId === clientId && c.date.slice(0, 10) >= since) out.push({ source: "consultation", sourceId: c.id, label: `Consultation du ${fr(c.date)} · ${db.patients.find((p) => p.id === c.patientId)?.name ?? ""} · ${c.diagnosis || c.reason}`, date: c.date.slice(0, 10), patientId: c.patientId });
  for (const h of db.hospitalizations) if (pets.has(h.patientId) && h.admittedAt.slice(0, 10) >= since) out.push({ source: "hospitalisation", sourceId: h.id, label: `Hospitalisation du ${fr(h.admittedAt)} · ${db.patients.find((p) => p.id === h.patientId)?.name ?? ""} · ${h.reason}`, date: h.admittedAt.slice(0, 10), patientId: h.patientId });
  for (const c of db.careCases ?? []) if (farmIds.has(c.farmId) && c.openedAt.slice(0, 10) >= since) out.push({ source: "prise_en_charge", sourceId: c.id, label: `Prise en charge ${c.code} du ${fr(c.openedAt)} · ${farms.find((f) => f.id === c.farmId)?.name ?? ""} · ${c.diagnosis || c.complaint}`, date: c.openedAt.slice(0, 10), farmId: c.farmId });
  for (const m of db.missions) if (m.clientIds.includes(clientId) && m.date.slice(0, 10) >= since) out.push({ source: "mission", sourceId: m.id, label: `Visite ${m.code} du ${fr(m.date)} · ${m.objective}`, date: m.date.slice(0, 10), farmId: m.farmIds.find((f) => farmIds.has(f)) });
  for (const p of db.prophylaxisPlans ?? []) if (((p.patientId && pets.has(p.patientId)) || (p.farmId && farmIds.has(p.farmId))) && p.status === "en_cours") out.push({ source: "prophylaxie", sourceId: p.id, label: `Programme ${p.code} · ${p.name}`, date: p.startDate.slice(0, 10), patientId: p.patientId, farmId: p.farmId });
  for (const i of db.invoices) if (i.clientId === clientId && i.kind === "facture" && i.date.slice(0, 10) >= since && i.lines.some((l) => l.kind === "produit")) out.push({ source: "vente", sourceId: i.id, label: `Achat ${i.code} du ${fr(i.date)} · ${formatXOF(i.lines.reduce((s, l) => s + l.qty * l.unitPrice * (1 - (l.discountPct || 0) / 100), 0))}`, date: i.date.slice(0, 10) });
  return out.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30);
}

const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} et ${xs[xs.length - 1]}`);

/**
 * Message de la relance, cohérent avec l'action et le moment du suivi.
 * docs : documents que l'on joint (ils sont cités dans le message).
 */
export function actionMessage(db: DemoDB, plan: FollowUpPlan, touch: Pick<FollowUpTouch, "stage" | "day" | "dueDate">, a: LinkedAction, vetName: string | undefined, today: string, docs: string[] = []): string {
  const client = db.clients.find((c) => c.id === plan.clientId);
  const first = greetName(client);
  const sign = signatureOf(db, vetName);
  const clinic = db.settings.clinicName || "notre cabinet";
  const s = a.subject || "votre animal";
  const day0 = touch.day === 0 && touch.stage !== PERIODIC_STAGE;
  const active = a.treatments.filter((t) => !t.end || t.end >= touch.dueDate.slice(0, 10));
  const finished = a.treatments.length > 0 && !active.length;
  const docLine = docs.length ? `\n\nJe vous joins ${docs.length > 1 ? "les documents" : "le document"} : ${list(docs.map((d) => d.toLowerCase()))}.` : "";
  const treatLine = active.length ? ` Le traitement (${list(active.map((t) => t.label))})${active[0]?.end ? ` se poursuit jusqu'au ${fr(active[0].end)}` : " est en cours"} : suivez bien les consignes.` : "";

  if (a.kind === "elevage") {
    if (day0) return `Bonjour ${first}, merci pour votre accueil et votre confiance ${a.date === today ? "aujourd'hui" : `le ${fr(a.date)}`} (${s}).${treatLine}${docLine}\n\nAppliquez les recommandations et respectez les délais d'attente indiqués sur la fiche. Au moindre signe, appelez-nous, de jour comme de nuit.\n${sign}`;
    if (active.length) return `Bonjour ${first}, comment évoluent les animaux (${s}) depuis notre intervention ? Le traitement (${list(active.map((t) => t.label))}) se passe bien ? Dites-moi s'il y a encore des malades ou des morts, même en deux mots.${docLine}\n${sign}`;
    return `Bonjour ${first}, quelles nouvelles de ${s} ? ${finished ? "Le traitement est terminé : les animaux ont-ils bien récupéré ? " : ""}Envoyez-moi vos chiffres (mortalité, consommation, ponte ou croissance) quand vous pouvez, on regarde ensemble.${docLine}\n${sign}`;
  }
  if (a.kind === "prophylaxie") {
    return `Bonjour ${first}, je fais le point sur le programme de prophylaxie de ${s}. ${a.title.includes("prochaine étape") ? `${a.title.split("· ")[1]}. ` : ""}Tout se passe bien ? Prévenez-moi pour organiser la prochaine étape.${docLine}\n${sign}`;
  }
  if (a.kind === "vente") {
    return `Bonjour ${first}, merci pour votre achat${a.treatments.length ? ` (${list(a.treatments.slice(0, 3).map((t) => t.label))})` : ""}. Tout se passe bien avec ${s} ? Si vous avez une question sur l'utilisation, écrivez-moi.${docLine}\n${sign}`;
  }
  if (a.kind === "prospect") return `Bonjour ${first}, je reviens vers vous comme convenu.${docLine}\n${sign}`;

  // Animaux de compagnie : consultation, vaccination, chirurgie, hospitalisation.
  if (day0) {
    const motif = (a.reason ?? "").trim().replace(/[.\s]+$/, "").toLowerCase();
    const why = a.kind === "vaccination" ? " pour sa vaccination" : a.kind === "chirurgie" ? " pour son intervention" : a.kind === "hospitalisation" ? " pendant son hospitalisation" : motif ? ` (${motif})` : "";
    const hope = a.kind === "vaccination" ? `${s} est maintenant protégé(e) ; nous vous préviendrons pour le prochain rappel.` : `Nous espérons que ${s} se portera très vite mieux.`;
    const when = a.date === today ? "aujourd'hui" : `le ${fr(a.date)}`;
    return `Bonjour ${first} 😊 Merci de nous avoir confié ${s} ${when}${why}. ${hope}${treatLine}${docLine}\n\nAu moindre doute, écrivez-nous ou appelez ${clinic} : une question de trop vaut mieux qu'un souci qui traîne.\n${sign}`;
  }
  if (active.length) {
    return `Bonjour ${first}, comment va ${s} depuis ${a.kind === "chirurgie" ? "son intervention" : a.kind === "hospitalisation" ? "sa sortie" : "la consultation"} ? Il mange bien, il prend son traitement (${list(active.map((t) => t.label))}) sans difficulté ?${active[0]?.end ? ` Il reste jusqu'au ${fr(active[0].end)}.` : ""} Donnez-nous des nouvelles, même en deux mots.${docLine}\n${sign}`;
  }
  if (finished) return `Bonjour ${first}, le traitement de ${s} est terminé. Comment va-t-il ? Si quelque chose vous inquiète encore, nous pouvons le revoir pour un contrôle.${docLine}\n${sign}`;
  if (a.kind === "vaccination") return `Bonjour ${first}, tout va bien pour ${s} depuis sa vaccination ? Pas de fatigue ni de gonflement au point d'injection ?${docLine}\n${sign}`;
  return `Bonjour ${first}, nous prenons des nouvelles de ${s} après ${a.kind === "chirurgie" ? "son intervention" : a.kind === "hospitalisation" ? "son hospitalisation" : "sa consultation"} du ${fr(a.date)}. Tout va bien à la maison ?${docLine}\n${sign}`;
}

/* ---------------- Prise de nouvelles groupée et conseils de produits ---------------- */

export interface ProductPush {
  productId: ID;
  /** Animaux ou exploitations concernés (vide : tous ceux du message). */
  targets: string[];
  /** Pourquoi ce produit est utile (modifiable). */
  why: string;
}

/** Une seule prise de nouvelles pour tous les animaux et exploitations choisis, avec, si l'on veut, des produits conseillés. */
export function newsMessage(db: DemoDB, clientId: ID, names: string[], pushes: ProductPush[], vetName?: string, showPrices = true): string {
  const client = db.clients.find((c) => c.id === clientId);
  const first = greetName(client);
  const who = names.length ? list(names) : "vos animaux";
  const lines=productPitch(db,clientId,names,pushes,showPrices);
  const intro="Bonjour "+first+", toute l’équipe prend des nouvelles de "+who+".";
  const end=lines.length?"Répondez VISITE pour convenir d’un rendez-vous ou CONSEIL pour vérifier ensemble si cette option convient avant toute utilisation.":"Comment ça va à la maison ? Un petit mot nous fera plaisir. Nous pouvons aussi revoir ensemble les prochains contrôles et rappels.";
  return [intro,...lines,end,signatureOf(db,vetName)].join("\n\n");
}

export function productPitch(db:DemoDB,clientId:ID,names:string[],pushes:ProductPush[],showPrices:boolean){
  const who=names.length?list(names):"vos animaux";
  return pushes.map(item=>{
    const product=db.products.find(p=>p.id===item.productId&&p.status==="actif");
    const selected=item.targets.length?item.targets.filter(name=>names.includes(name)):names;
    if(!product||(!selected.length&&item.targets.length))return "";
    const namesText=selected.length?list(selected):who;
    const context=selected.map(name=>{
      const matches=db.patients.filter(p=>p.ownerId===clientId&&p.name===name&&!p.archived&&p.vitalStatus==="vivant");
      if(matches.length!==1||db.farms.some(f=>f.clientId===clientId&&f.name===name))return "";
      const last=db.consultations.filter(c=>c.clientId===clientId&&c.patientId===matches[0].id&&c.status==="valide").sort((a,b)=>b.date.localeCompare(a.date))[0];
      if(!last)return "";
      const topic=last.diagnosis+" "+last.reason;
      const focus=/peau|dermat|prurit|gratt/i.test(topic)?"l’état de sa peau":/digest|vomiss|diarrh/i.test(topic)?"son confort digestif":/dent|bouche|gingiv/i.test(topic)?"son confort buccal":/poids|ration|aliment/i.test(topic)?"son alimentation":/vaccin|rappel/i.test(topic)?"son calendrier de vaccination":"son état général";
      return "Depuis la visite du "+last.date.slice(0,10).split("-").reverse().join("/")+" de "+name+", comment évolue "+focus+" ?";
    }).filter(Boolean);
    const price=showPrices&&product.salePrice?" ("+formatXOF(product.salePrice)+" / "+product.saleUnit.toLowerCase()+")":"";
    return [...context,"Pour "+namesText+", parlons de "+(product.brandName||product.name)+price+". "+(item.why.trim()||defaultWhy(db,product.id)).replace(/\.$/,"")+"."].join(" ");
  }).filter(Boolean);
}

export function defaultWhy(db:DemoDB,productId:ID):string{
 const p=db.products.find(x=>x.id===productId);
 if(!p)return "";
 const n=[p.category,p.name,p.indications].join(" ");
 if(/vaccin/i.test(n))return "Vérifions le carnet ensemble pour savoir quelles protections restent à prévoir et fixer le bon moment pour le prochain rappel";
 if(/vermifug|antiparasit|tiques|puces/i.test(n))return "Selon les sorties et les contacts avec d’autres animaux, faisons le point sur les parasites à prévenir et les dates déjà couvertes";
 if(/aliment|ration|croquette/i.test(n))return "Comparer sa ration actuelle à son âge, son activité et son poids nous aidera à choisir une alimentation adaptée";
 if(/dent|bucc/i.test(n))return "Un contrôle de la bouche nous permettra de choisir des soins d’entretien adaptés à sa mastication";
 return p.indications?.trim()?"Usage indiqué sur la fiche du produit : "+p.indications.trim()+". Vérifions avec le vétérinaire si ce besoin est toujours présent":"Un bref échange sur les symptômes et les soins en cours permettra de vérifier son intérêt et d’éviter un achat inutile";
}
