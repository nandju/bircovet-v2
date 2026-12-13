import { docTotal, invoiceBalance, isActiveInvoice, isLowStock, lotUsable, productStock } from "../calc";
import { receiptsOn } from "../daily";
import { dueFixedCharges } from "../fixedCharges";
import { addDays, ageFrom, formatDate, formatTime, formatXOF, normalize } from "../format";
import { can, type ModuleId, type PermAction } from "../permissions";
import { activeCourses, courseStats, daysWithoutNews } from "../treatments";
import type { DemoDB, Patient, Product, RoleId } from "../types";

/**
 * Outils de lecture de CLIVA AI : ils répondent aux questions sur l'activité (« RDV de demain ? »,
 * « stock d'ivermectine ? », « recettes de la semaine ? »…) à partir des données de la clinique.
 *
 * - Les outils tournent DANS Cliva (navigateur ou serveur de la clinique) : ils lisent la base déjà
 *   chargée avec les droits de l'utilisateur. Le modèle d'IA ne lit jamais la base.
 * - Chaque outil déclare le module et le droit requis (lecture, ou « chiffres » pour l'argent).
 * - Les résultats sont courts et ne contiennent jamais de téléphone, d'e-mail ni d'adresse.
 * - Une question reconnue est traitée localement, sans IA. Sinon, l'IA peut demander UN outil ;
 *   seul le résultat de cet outil lui est transmis, pour formuler la réponse.
 */

export type ToolKey =
  | "point_du_jour"
  | "rendez_vous"
  | "hospitalises"
  | "stock_alertes"
  | "stock_produit"
  | "recettes"
  | "impayes"
  | "rappels_vaccins"
  | "charges_fixes"
  | "mes_taches"
  | "traitements"
  | "fiche_animal";

export interface ToolArgs {
  /** Jour visé (AAAA-MM-JJ). */
  day?: string;
  /** Période des recettes. */
  period?: "jour" | "hier" | "semaine" | "mois";
  /** Nom d'un produit ou d'un animal cherché. */
  q?: string;
}

export interface ToolCtx {
  db: DemoDB;
  today: string;
  role: RoleId | undefined;
  userId?: string;
  establishmentId?: string;
}

export interface ToolResult {
  title: string;
  lines: string[];
  /** Phrase si rien n'est trouvé. */
  empty?: string;
  link?: { label: string; path: string };
}

export interface ToolDef {
  key: ToolKey;
  label: string;
  /** Description pour le modèle d'IA (ce que l'outil donne, ses arguments). */
  hint: string;
  module: ModuleId;
  action: PermAction;
  run: (ctx: ToolCtx, args: ToolArgs) => ToolResult;
}

const MAX_LINES = 15;
const cap = (lines: string[], more = "autres") => (lines.length > MAX_LINES ? [...lines.slice(0, MAX_LINES), `… et ${lines.length - MAX_LINES} ${more}`] : lines);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;
const qtyUnit = (n: number, unit: string) => (/^\d/.test(unit) ? `${n} × ${unit}` : `${n} ${unit}`);
const nameOf = <T extends { id: string; name: string }>(list: T[], id?: string) => list.find((x) => x.id === id)?.name ?? "—";

/** « aujourd'hui », « demain », « mardi 8 décembre »… */
function dayLabel(day: string, today: string) {
  if (day === today) return "aujourd'hui";
  if (day === addDays(today, 1)) return "demain";
  if (day === addDays(today, -1)) return "hier";
  return `le ${formatDate(day)}`;
}

const sameSite = (ctx: ToolCtx, est?: string) => !ctx.establishmentId || !est || est === ctx.establishmentId;

/* ------------------------------ Recherches ------------------------------ */

const STOP = new Set(["stock", "reste", "combien", "quantite", "produit", "produits", "fiche", "dossier", "comment", "historique", "animal", "patient", "chien", "chat", "avons", "avez", "nous", "encore", "pour", "dans", "avec", "quel", "quelle", "quels", "est", "elle", "il", "va", "on", "a", "de", "du", "des", "la", "le", "les", "l", "d", "en", "y", "t", "ce", "que", "qui", "info", "infos", "resume", "donne", "moi", "me", "montre", "dis", "sur"]);

const words = (s: string) =>
  normalize(s)
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((w) => w.length >= 3 && !STOP.has(w));

/** Produits dont le nom ou le principe actif contient un mot de la question (4 lettres au moins). */
export function findProducts(db: DemoDB, q: string): Product[] {
  const ws = words(q).filter((w) => w.length >= 4);
  if (!ws.length) return [];
  const scored = db.products
    .filter((p) => p.status === "actif")
    .map((p) => {
      const hay = normalize(`${p.name} ${p.activeIngredient ?? ""}`);
      return { p, score: ws.filter((w) => hay.includes(w)).reduce((s, w) => s + w.length, 0) };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.p.name.localeCompare(b.p.name));
  const best = scored[0]?.score ?? 0;
  return scored.filter((x) => x.score === best).map((x) => x.p);
}

/** Animaux dont le nom est un mot entier de la question. */
export function findPatients(db: DemoDB, q: string): Patient[] {
  const ws = new Set(normalize(q).replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w.length >= 2));
  return db.patients.filter((p) => !p.archived && ws.has(normalize(p.name).replace(/[^a-z0-9]+/g, " ").trim()));
}

/* -------------------------------- Outils -------------------------------- */

function rendezVous(ctx: ToolCtx, args: ToolArgs): ToolResult {
  const { db, today } = ctx;
  const day = args.day ?? today;
  const list = db.appointments
    .filter((a) => a.start.slice(0, 10) === day && a.status !== "annule" && sameSite(ctx, a.establishmentId))
    .sort((a, b) => a.start.localeCompare(b.start));
  const lines = list.map((a) => {
    const pat = db.patients.find((p) => p.id === a.patientId);
    const who = pat ? `${pat.name} (${pat.species.toLowerCase()})` : "animal non précisé";
    const status = a.status === "demande" ? " — demande à confirmer" : a.status === "honore" ? " — vu" : a.status === "absent" ? " — absent" : "";
    return `${formatTime(a.start)} · ${who} · ${a.clientId ? nameOf(db.clients, a.clientId) : `${a.visitor?.name ?? "?"} (sans fiche)`} · ${a.reason || "motif non précisé"} · ${nameOf(db.users, a.practitionerId)}${a.home ? " · à domicile" : ""}${status}`;
  });
  return {
    title: `Rendez-vous ${dayLabel(day, today)} : ${list.length}`,
    lines: cap(lines, "rendez-vous"),
    empty: `Aucun rendez-vous ${dayLabel(day, today)}.`,
    link: { label: "Ouvrir l'agenda", path: "/agenda" },
  };
}

function hospitalises(ctx: ToolCtx): ToolResult {
  const { db, today } = ctx;
  const list = db.hospitalizations.filter((h) => h.status === "en_cours" && sameSite(ctx, h.establishmentId));
  const lines = list.map((h) => {
    const pat = db.patients.find((p) => p.id === h.patientId);
    const days = Math.max(0, Math.round((new Date(`${today}T12:00:00`).getTime() - new Date(`${h.admittedAt.slice(0, 10)}T12:00:00`).getTime()) / 864e5));
    const todo = h.carePlan.filter((c) => !c.done).length;
    const lastObs = [...h.observations].sort((a, b) => b.date.localeCompare(a.date))[0];
    return `${pat?.name ?? "—"} (${pat?.species.toLowerCase() ?? "?"}) · ${h.reason} · jour ${days + 1}${h.cage ? ` · ${h.cage}` : ""}${todo ? ` · ${plural(todo, "soin")} à faire` : ""}${lastObs ? ` · dernière observation ${formatDate(lastObs.date)}` : " · aucune observation"}`;
  });
  return { title: `Animaux hospitalisés : ${list.length}`, lines: cap(lines), empty: "Aucun animal hospitalisé en ce moment.", link: { label: "Ouvrir l'hospitalisation", path: "/hospitalisation" } };
}

function stockAlertes(ctx: ToolCtx): ToolResult {
  const { db, today } = ctx;
  const low = db.products
    .filter((p) => p.status === "actif" && isLowStock(db, p.id, ctx.establishmentId, today))
    .map((p) => `${p.name} : ${qtyUnit(productStock(db, p.id, ctx.establishmentId, today), p.stockUnit)} (seuil ${p.alertThreshold})`);
  const limit = addDays(today, 60);
  const expiring = db.lots
    .filter((l) => l.qtyAvailable > 0 && lotUsable(l, today) && l.expiryDate <= limit && sameSite(ctx, l.establishmentId))
    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))
    .map((l) => `${nameOf(db.products, l.productId)} : lot ${l.ref}, ${l.qtyAvailable} restant(s), périme le ${formatDate(l.expiryDate)}`);
  const lines = [
    ...(low.length ? [`Stock bas (${low.length}) :`, ...cap(low, "produits")] : ["Aucun produit sous le seuil d'alerte."]),
    ...(expiring.length ? [`Péremption dans les 60 jours (${expiring.length}) :`, ...cap(expiring, "lots")] : ["Aucun lot ne périme dans les 60 jours."]),
  ];
  return { title: "Alertes de stock", lines, link: { label: "Alertes stock", path: "/stock/alertes" } };
}

function stockProduit(ctx: ToolCtx, args: ToolArgs): ToolResult {
  const { db, today } = ctx;
  const found = findProducts(db, args.q ?? "").slice(0, 6);
  if (!found.length) return { title: `Stock : « ${args.q ?? ""} »`, lines: [], empty: `Je ne trouve aucun produit actif qui corresponde à « ${args.q ?? ""} ». Vérifiez le nom dans le catalogue.`, link: { label: "Catalogue produits", path: "/stock/catalogue" } };
  const lines = found.map((p) => {
    const qty = productStock(db, p.id, ctx.establishmentId, today);
    const next = db.lots
      .filter((l) => l.productId === p.id && l.qtyAvailable > 0 && lotUsable(l, today) && sameSite(ctx, l.establishmentId))
      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))[0];
    return `${p.name} : ${qtyUnit(qty, p.stockUnit)}${qty <= p.alertThreshold ? " (sous le seuil d'alerte)" : ""}${next ? ` · prochain lot à sortir : périme le ${formatDate(next.expiryDate)}` : ""}`;
  });
  return { title: `Stock : « ${args.q ?? ""} »`, lines, link: { label: "Ouvrir le stock", path: "/stock" } };
}

function periodRange(period: ToolArgs["period"], today: string): { from: string; to: string; label: string } {
  if (period === "hier") return { from: addDays(today, -1), to: addDays(today, -1), label: "hier" };
  if (period === "semaine") {
    const dow = (new Date(`${today}T12:00:00`).getDay() + 6) % 7; // lundi = 0
    return { from: addDays(today, -dow), to: today, label: "cette semaine (depuis lundi)" };
  }
  if (period === "mois") return { from: `${today.slice(0, 7)}-01`, to: today, label: "ce mois-ci" };
  return { from: today, to: today, label: "aujourd'hui" };
}

function recettes(ctx: ToolCtx, args: ToolArgs): ToolResult {
  const { db, today } = ctx;
  const r = periodRange(args.period, today);
  let total = 0;
  let count = 0;
  const buckets: Record<string, number> = {};
  for (let d = r.from; d <= r.to; d = addDays(d, 1)) {
    const x = receiptsOn(db, d, ctx.establishmentId);
    total += x.total;
    count += x.count;
    for (const [k, v] of Object.entries(x.buckets)) buckets[k] = (buckets[k] ?? 0) + v;
  }
  const LABEL: Record<string, string> = { pharmacie: "Pharmacie", consultation: "Consultations", hospitalisation: "Hospitalisation", terrain: "Terrain et visites", autre: "Acomptes et anciennes créances" };
  const lines = Object.entries(buckets)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${LABEL[k] ?? k} : ${formatXOF(v)}`);
  const invoiced = db.invoices
    .filter((i) => i.kind === "facture" && isActiveInvoice(i) && i.date.slice(0, 10) >= r.from && i.date.slice(0, 10) <= r.to && sameSite(ctx, i.establishmentId))
    .reduce((s, i) => s + docTotal(i.lines), 0);
  return {
    title: `Recettes ${r.label} : ${formatXOF(total)} (${plural(count, "encaissement")})`,
    lines: [...lines, `Facturé sur la même période : ${formatXOF(invoiced)}`],
    link: { label: "Encaissements", path: "/finances/encaissements" },
  };
}

function impayes(ctx: ToolCtx): ToolResult {
  const { db, today } = ctx;
  const open = db.invoices
    .filter((i) => i.kind === "facture" && isActiveInvoice(i) && sameSite(ctx, i.establishmentId))
    .map((i) => ({ i, due: invoiceBalance(db, i) }))
    .filter((x) => x.due > 0.5);
  const total = open.reduce((s, x) => s + x.due, 0);
  const late = open.filter((x) => x.i.dueDate.slice(0, 10) < today);
  const byClient = new Map<string, number>();
  for (const x of open) byClient.set(x.i.clientId, (byClient.get(x.i.clientId) ?? 0) + x.due);
  const lines = [...byClient.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([c, v]) => `${nameOf(db.clients, c)} : ${formatXOF(v)}`);
  return {
    title: `Impayés : ${formatXOF(total)} sur ${plural(open.length, "facture")}${late.length ? `, dont ${late.length} en retard` : ""}`,
    lines: cap(lines, "clients"),
    empty: "Aucune facture impayée.",
    link: { label: "Factures", path: "/facturation" },
  };
}

function rappelsVaccins(ctx: ToolCtx): ToolResult {
  const { db, today } = ctx;
  const until = addDays(today, 14);
  const since = addDays(today, -30);
  const rows: { at: string; text: string }[] = [];
  for (const p of db.patients) {
    if (p.archived || p.vitalStatus !== "vivant") continue;
    // Dernier vaccin de chaque nom : son rappel seulement.
    const last = new Map<string, (typeof p.vaccinations)[number]>();
    for (const v of p.vaccinations) if (!last.has(v.name) || last.get(v.name)!.date < v.date) last.set(v.name, v);
    for (const v of last.values()) {
      if (!v.nextDue) continue;
      const d = v.nextDue.slice(0, 10);
      if (d < since || d > until) continue;
      rows.push({ at: d, text: `${formatDate(d)}${d < today ? " (en retard)" : ""} · ${p.name} (${p.species.toLowerCase()}) · ${v.name} · ${nameOf(db.clients, p.ownerId)}` });
    }
  }
  rows.sort((a, b) => a.at.localeCompare(b.at));
  const late = rows.filter((r) => r.at < today).length;
  return {
    title: `Rappels de vaccins (30 derniers jours et 14 prochains) : ${rows.length}${late ? `, dont ${late} en retard` : ""}`,
    lines: cap(rows.map((r) => r.text), "rappels"),
    empty: "Aucun rappel de vaccin en retard ni prévu dans les 14 jours.",
    link: { label: "Rappels et messages", path: "/relation-client/rappels" },
  };
}

function chargesFixes(ctx: ToolCtx): ToolResult {
  const { db, today } = ctx;
  const due = dueFixedCharges(db, today);
  const lines = due.map((d) => `${d.charge.label} : ${formatXOF(d.charge.amount)} · ${d.state === "en_retard" ? `en retard depuis le ${formatDate(d.dueDate)}` : d.inDays === 0 ? "à payer aujourd'hui" : `échéance le ${formatDate(d.dueDate)} (dans ${plural(d.inDays, "jour")})`}`);
  return {
    title: `Charges fixes à payer : ${due.length}${due.length ? ` (${formatXOF(due.reduce((s, d) => s + d.charge.amount, 0))})` : ""}`,
    lines: cap(lines, "échéances"),
    empty: "Aucune charge fixe en retard ni à payer prochainement.",
    link: { label: "Charges fixes", path: "/finances/charges-fixes" },
  };
}

function mesTaches(ctx: ToolCtx): ToolResult {
  const { db, today } = ctx;
  const until = addDays(today, 3);
  const list = db.tasks
    .filter((t) => t.assigneeId === ctx.userId && t.status !== "termine" && t.dueDate.slice(0, 10) <= until)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const lines = list.map((t) => `${t.dueDate.slice(0, 10) < today ? "En retard" : formatDate(t.dueDate)} · ${t.title}${t.priority === "urgente" || t.priority === "haute" ? ` (priorité ${t.priority})` : ""}`);
  return { title: `Vos tâches en retard ou des 3 prochains jours : ${list.length}`, lines: cap(lines, "tâches"), empty: "Aucune tâche en retard ni prévue dans les 3 jours.", link: { label: "Tâches de l'équipe", path: "/equipe/taches" } };
}

function traitements(ctx: ToolCtx): ToolResult {
  const { db, today } = ctx;
  const now = `${today}T23:59`;
  const list = activeCourses(db, today);
  const lines: string[] = [];
  for (const c of list) {
    const s = courseStats(c, now);
    const pat = nameOf(db.patients, c.patientId);
    if (c.setting === "domicile") {
      const silent = daysWithoutNews(c, today);
      if (silent >= 2) lines.push(`${pat} · ${c.label} (à domicile) · sans nouvelles depuis ${plural(silent, "jour")}`);
    } else if (s.overdue > 0 || s.missed > 0) {
      lines.push(`${pat} · ${c.label} (clinique) · ${s.overdue ? `${plural(s.overdue, "prise")} non notée(s)` : ""}${s.overdue && s.missed ? ", " : ""}${s.missed ? `${plural(s.missed, "prise")} manquée(s)` : ""}`);
    }
  }
  const planned = (db.treatments ?? []).filter((c) => c.status === "prevu").length;
  return {
    title: `Traitements en cours : ${list.length} · à surveiller : ${lines.length}`,
    lines: [...cap(lines, "traitements"), ...(planned ? [`${plural(planned, "traitement")} prescrit(s) à mettre en place (propriétaire pas encore équipé).`] : [])],
    empty: "Tous les traitements en cours sont à jour.",
    link: { label: "Suivi des traitements", path: "/traitements" },
  };
}

function ficheAnimal(ctx: ToolCtx, args: ToolArgs): ToolResult {
  const { db, today } = ctx;
  const found = findPatients(db, args.q ?? "");
  if (!found.length) return { title: `Fiche : « ${args.q ?? ""} »`, lines: [], empty: `Je ne trouve aucun animal nommé « ${args.q ?? ""} ».`, link: { label: "Liste des patients", path: "/patients" } };
  if (found.length > 1) {
    return {
      title: `${found.length} animaux s'appellent « ${found[0]!.name} »`,
      lines: found.slice(0, 8).map((p) => `${p.name} (${p.species.toLowerCase()}, ${p.breed || "race non précisée"}) · ${nameOf(db.clients, p.ownerId)} · dossier ${p.code}`),
      link: { label: "Liste des patients", path: "/patients" },
    };
  }
  const p = found[0]!;
  const weight = [...p.vitals].sort((a, b) => b.date.localeCompare(a.date))[0];
  const lines = [
    `${p.species}${p.breed ? `, ${p.breed}` : ""} · ${ageFrom(p.birthDate, today)}${weight ? ` · ${weight.weightKg.toLocaleString("fr-FR")} kg le ${formatDate(weight.date)}` : ""} · propriétaire : ${nameOf(db.clients, p.ownerId)}`,
  ];
  if (p.vitalStatus === "decede") lines.push(`Décédé${p.deathDate ? ` le ${formatDate(p.deathDate)}` : ""}.`);
  if (p.allergies.length) lines.push(`Allergies : ${p.allergies.join(", ")}`);
  if (p.alerts.length) lines.push(`Alertes : ${p.alerts.join(", ")}`);
  if (can(ctx.role, "consultations", "read")) {
    const cons = db.consultations.filter((c) => c.patientId === p.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
    for (const c of cons) lines.push(`Consultation du ${formatDate(c.date)} : ${c.reason || "motif non précisé"}${c.diagnosis ? ` → ${c.diagnosis}` : ""}`);
    if (!cons.length) lines.push("Aucune consultation enregistrée.");
  }
  const vacc = new Map<string, (typeof p.vaccinations)[number]>();
  for (const v of p.vaccinations) if (!vacc.has(v.name) || vacc.get(v.name)!.date < v.date) vacc.set(v.name, v);
  for (const v of vacc.values()) lines.push(`Vaccin ${v.name} : fait le ${formatDate(v.date)}${v.nextDue ? `, rappel ${v.nextDue.slice(0, 10) < today ? "en retard depuis" : "prévu"} le ${formatDate(v.nextDue)}` : ""}`);
  const courses = (db.treatments ?? []).filter((c) => c.patientId === p.id && (c.status === "actif" || c.status === "prevu"));
  for (const c of courses) lines.push(`Traitement ${c.status === "prevu" ? "à mettre en place" : "en cours"} : ${c.label}${c.dose ? `, ${c.dose}` : ""}`);
  const hosp = db.hospitalizations.find((h) => h.patientId === p.id && h.status === "en_cours");
  if (hosp) lines.push(`Hospitalisé depuis le ${formatDate(hosp.admittedAt)} : ${hosp.reason}`);
  return { title: `Fiche de ${p.name} (dossier ${p.code})`, lines, link: { label: `Ouvrir la fiche de ${p.name}`, path: `/patients/${p.id}` } };
}

/** Point du jour : l'essentiel, selon les droits de la personne. */
function pointDuJour(ctx: ToolCtx): ToolResult {
  const lines: string[] = [];
  const add = (key: ToolKey, f: (r: ToolResult) => string | null) => {
    const def = TOOLS.find((t) => t.key === key)!;
    if (!can(ctx.role, def.module, def.action)) return;
    const s = f(def.run(ctx, {}));
    if (s) lines.push(s);
  };
  add("rendez_vous", (r) => r.title);
  add("hospitalises", (r) => r.title);
  add("traitements", (r) => r.title);
  add("stock_alertes", (r) => r.lines.filter((l) => /\(\d+\) :$/.test(l)).map((l) => l.replace(/ :$/, "")).join(" · ") || "Stock : rien à signaler");
  add("rappels_vaccins", (r) => r.title);
  add("mes_taches", (r) => r.title);
  add("recettes", (r) => r.title);
  add("impayes", (r) => r.title);
  add("charges_fixes", (r) => r.title);
  return { title: `Point du jour, ${formatDate(ctx.today)}`, lines, link: { label: "Tableau de bord", path: "/" } };
}

export const TOOLS: ToolDef[] = [
  { key: "point_du_jour", label: "Point du jour", hint: "résumé de la journée : RDV, hospitalisés, stock, rappels, tâches, et chiffres si autorisé. Sans argument.", module: "dashboard", action: "read", run: pointDuJour },
  { key: "rendez_vous", label: "Rendez-vous d'un jour", hint: "rendez-vous d'un jour. Argument day (AAAA-MM-JJ), aujourd'hui par défaut.", module: "agenda", action: "read", run: rendezVous },
  { key: "hospitalises", label: "Animaux hospitalisés", hint: "animaux hospitalisés en ce moment, motif, jour d'hospitalisation, soins à faire. Sans argument.", module: "hospitalisation", action: "read", run: hospitalises },
  { key: "stock_alertes", label: "Alertes de stock", hint: "produits sous le seuil d'alerte et lots qui périment dans les 60 jours. Sans argument.", module: "stock", action: "read", run: stockAlertes },
  { key: "stock_produit", label: "Stock d'un produit", hint: "quantité en stock d'un produit et sa prochaine péremption. Argument q : nom du produit ou principe actif.", module: "stock", action: "read", run: stockProduit },
  { key: "recettes", label: "Recettes", hint: "encaissements d'une période, répartis par activité, et montant facturé. Argument period : jour, hier, semaine ou mois.", module: "finances", action: "figures", run: recettes },
  { key: "impayes", label: "Impayés", hint: "factures non réglées, total et montant dû par client. Sans argument.", module: "facturation", action: "figures", run: impayes },
  { key: "rappels_vaccins", label: "Rappels de vaccins", hint: "rappels de vaccins en retard (30 jours) ou prévus dans les 14 jours. Sans argument.", module: "patients", action: "read", run: rappelsVaccins },
  { key: "charges_fixes", label: "Charges fixes à payer", hint: "loyer, abonnements et autres charges fixes en retard ou bientôt dues. Sans argument.", module: "finances", action: "figures", run: chargesFixes },
  { key: "mes_taches", label: "Mes tâches", hint: "tâches de la personne connectée, en retard ou des 3 prochains jours. Sans argument.", module: "dashboard", action: "read", run: mesTaches },
  { key: "traitements", label: "Suivi des traitements", hint: "traitements en cours : prises non notées en clinique, traitements à domicile sans nouvelles. Sans argument.", module: "hospitalisation", action: "read", run: traitements },
  { key: "fiche_animal", label: "Fiche d'un animal", hint: "résumé du dossier d'un animal : espèce, âge, poids, propriétaire, dernières consultations, vaccins, traitements. Argument q : nom de l'animal.", module: "patients", action: "read", run: ficheAnimal },
];

export const isToolKey = (k: unknown): k is ToolKey => typeof k === "string" && TOOLS.some((t) => t.key === k);
export const toolDef = (k: ToolKey) => TOOLS.find((t) => t.key === k)!;
export const toolAllowed = (role: RoleId | undefined, k: ToolKey) => {
  const t = toolDef(k);
  return can(role, t.module, t.action);
};

/** Outils proposés au modèle pour ce rôle. */
export const toolsForRole = (role: RoleId | undefined) => TOOLS.filter((t) => can(role, t.module, t.action));

/** Nettoie les arguments renvoyés par le modèle (jamais de texte libre long). */
export function cleanArgs(raw: unknown): ToolArgs {
  const a = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: ToolArgs = {};
  if (typeof a.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(a.day)) out.day = a.day;
  if (a.period === "jour" || a.period === "hier" || a.period === "semaine" || a.period === "mois") out.period = a.period;
  if (typeof a.q === "string" && a.q.trim()) out.q = a.q.trim().slice(0, 60);
  return out;
}

/** Exécute un outil si le rôle y a droit. */
export function runTool(ctx: ToolCtx, key: ToolKey, args: ToolArgs): { ok: true; result: ToolResult } | { ok: false; reason: string } {
  const t = toolDef(key);
  if (!can(ctx.role, t.module, t.action)) {
    return { ok: false, reason: t.action === "figures" ? `Votre profil n'a pas accès aux chiffres demandés (${t.label.toLowerCase()}).` : `Votre profil n'a pas accès à cette information (${t.label.toLowerCase()}).` };
  }
  return { ok: true, result: t.run(ctx, args) };
}

/** Texte d'un résultat (affiché tel quel, ou transmis à l'IA). */
export function resultText(r: ToolResult): string {
  const body = r.lines.length ? r.lines.map((l) => (/ :$/.test(l) ? l : `• ${l}`)).join("\n") : r.empty ?? "";
  return `${r.title}\n${body}`.trim().slice(0, 3_500);
}

/* ------------------------- Reconnaissance locale ------------------------- */

const WEEKDAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];

/** Jour cité dans la question : aujourd'hui, demain, hier, après-demain, un jour de la semaine ou JJ/MM. */
export function dayFrom(q: string, today: string): string | undefined {
  const n = normalize(q);
  if (/apres[- ]demain/.test(n)) return addDays(today, 2);
  if (/\bdemain\b/.test(n)) return addDays(today, 1);
  if (/\bhier\b/.test(n)) return addDays(today, -1);
  if (/aujourd|ce jour|\bce matin\b|\bcet apres-midi\b/.test(n)) return today;
  const dm = n.match(/\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?\b/);
  if (dm) {
    const y = dm[3] ? (dm[3].length === 2 ? `20${dm[3]}` : dm[3]) : today.slice(0, 4);
    const d = `${y}-${dm[2]!.padStart(2, "0")}-${dm[1]!.padStart(2, "0")}`;
    if (!Number.isNaN(new Date(`${d}T12:00:00`).getTime())) return d;
  }
  const wd = WEEKDAYS.findIndex((w) => new RegExp(`\\b${w}\\b`).test(n));
  if (wd >= 0) {
    const cur = new Date(`${today}T12:00:00`).getDay();
    return addDays(today, (wd - cur + 7) % 7 || 7);
  }
  return undefined;
}

export interface Routed {
  key: ToolKey;
  args: ToolArgs;
}

/**
 * Question reconnue localement → outil et arguments. Rien d'envoyé à l'IA dans ce cas.
 * Renvoie null quand la question n'est pas une demande de données (rédaction, navigation…).
 */
export function routeQuestion(query: string, db: DemoDB, today: string): Routed | null {
  const n = normalize(query);
  // Rédaction ou correction : ce n'est pas une question de données.
  if (/^(reformule|corrige|resume ce|redige|ecris|traduis)/.test(n) || n.length > 300) return null;
  const has = (re: RegExp) => re.test(n);

  if (has(/point du jour|resume (de )?la journee|bilan du jour|briefing|quoi de neuf|programme du jour|ma journee/)) return { key: "point_du_jour", args: {} };
  if (has(/\btaches?\b|\bto ?do\b|ce que (je dois|j'ai a) faire/)) return { key: "mes_taches", args: {} };
  if (has(/hospitalis|en cage|\bhospit\b/)) return { key: "hospitalises", args: {} };
  if (has(/charges? fixes?|\bloyer\b|echeance|abonnement/)) return { key: "charges_fixes", args: {} };
  if (has(/impaye|non paye|pas paye|creance|qui (nous )?doit|doivent|dette client|retard de paiement/)) return { key: "impayes", args: {} };
  if (has(/recette|chiffre d.?affaire|\bca\b|encaisse|combien (on a|avons|j'ai) (fait|gagne|encaisse)|ventes? (du|de la|d')/)) {
    const period = has(/\bmois\b/) ? "mois" : has(/semaine/) ? "semaine" : has(/\bhier\b/) ? "hier" : "jour";
    return { key: "recettes", args: { period } };
  }
  if (has(/rappels?.*vaccin|vaccins? (a faire|en retard|a rappeler|prevus?)|rappels? (a faire|en retard|du jour|de la semaine)/)) return { key: "rappels_vaccins", args: {} };
  if (has(/traitements?|sans nouvelles|observance|prises? (oubliee|manquee|non notee)/) && !has(/stock/)) return { key: "traitements", args: {} };
  if (has(/\brdv\b|rendez|\bagenda\b|qui (vient|passe)|planning/)) return { key: "rendez_vous", args: { day: dayFrom(query, today) ?? today } };

  const stockWord = has(/\bstock\b|il (nous )?reste|reste[- ]t[- ]il|combien (de|d')|en reste|quantite|disponible/);
  const alertWord = has(/stock bas|rupture|manque|a commander|perim|peremption|stock faible|alertes? (de )?stock|sous le seuil/);
  if (alertWord) return { key: "stock_alertes", args: {} };
  if (stockWord) {
    const prods = findProducts(db, query);
    if (prods.length) return { key: "stock_produit", args: { q: words(query).filter((w) => w.length >= 4).join(" ") } };
    if (has(/\bstock\b/)) return { key: "stock_alertes", args: {} };
  }

  const pats = findPatients(db, query);
  if (pats.length && has(/fiche|dossier|historique|comment va|resume|infos?|nouvelles de|qui est|vaccin|poids|age|^[a-z]+ ?\??$/)) {
    return { key: "fiche_animal", args: { q: pats[0]!.name } };
  }
  return null;
}

/** Description des outils pour le message système du modèle. */
export function toolCatalogForModel(role: RoleId | undefined): string {
  return toolsForRole(role)
    .map((t) => `- ${t.key} : ${t.hint}`)
    .join("\n");
}
