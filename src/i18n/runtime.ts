/**
 * Traduction de l'interface FR → EN, à l'affichage.
 * Le code de Cliva est écrit en français ; en anglais, un dictionnaire remplace les textes
 * de l'interface au moment où ils apparaissent (menus, boutons, libellés, titres, documents imprimés).
 * Les saisies des utilisateurs (champs, notes) ne sont jamais modifiées.
 * Un texte sans traduction reste en français : rien n'est inventé.
 */

export type UiLang = "fr" | "en";
const KEY = "cliva.lang";

export function getUiLang(): UiLang {
  try {
    return localStorage.getItem(KEY) === "en" ? "en" : "fr";
  } catch {
    return "fr";
  }
}

export function setUiLang(l: UiLang) {
  try {
    localStorage.setItem(KEY, l);
  } catch {
    /* stockage indisponible : la langue reste celle par défaut */
  }
  location.reload();
}

type Dict = Record<string, string>;

const norm = (s: string) => s.replace(/ /g, " ").replace(/\s+/g, " ").trim();
const LETTER = /[A-Za-zÀ-ÿ]/;
/** Nombres, dates et heures remplacés par {n} pour retrouver une phrase type. */
const NUM = /\d{1,2}\/\d{1,2}\/\d{2,4}(?: \d{1,2}:\d{2})?|\d{1,2}:\d{2}|\d+(?:[\u00a0\u202f ]\d{3})*(?:[.,]\d+)?/g;

/** Débuts de phrase suivis d'un nom propre ou d'une donnée : seul le début est traduit. */
const PREFIXES: [string, string][] = [
  ["Rôle de ", "Role of "], ["Prime de ", "Bonus for "], ["Nom de la catégorie ", "Category name "], ["Unité ", "Unit "], ["Voie ", "Route "],
  ["Droits — ", "Rights — "], ["Lecture — ", "Read — "], ["Modification — ", "Edit — "], ["Suppression — ", "Delete — "], ["Export — ", "Export — "],
  ["Quantité ", "Quantity "], ["Trousse · ", "Kit · "], ["confiée à ", "entrusted to "], ["Revenir à : ", "Back to: "], ["Activer : ", "Enable: "],
  ["Consultation ", "Consultation "], ["Mission ", "Mission "], ["Urgence ", "Emergency "], ["Rappel vaccin ", "Vaccine reminder "], ["Dépense ", "Expense "],
  ["depuis ", "from "], ["· reçu par ", "· received by "], ["Donné — ", "Given — "], ["Demandé par ", "Requested by "], ["Accès d'essai de ", "Trial access for "],
];

/** Mots courts utilisés après un nombre : « 30 jours », « 12 animaux »… */
const UNITS: Dict = {
  jour: "day", jours: "days", j: "d", semaine: "week", semaines: "weeks", mois: "months", an: "year", ans: "years", heure: "hour", heures: "hours", h: "h", min: "min", minutes: "minutes",
  animal: "animal", animaux: "animals", sujet: "head", sujets: "head", client: "client", clients: "clients", patient: "patient", patients: "patients", action: "action", actions: "actions",
  article: "item", articles: "items", produit: "product", produits: "products", ligne: "line", lignes: "lines", tâche: "task", tâches: "tasks", "résultat(s)": "result(s)", résultats: "results", résultat: "result",
  "facture(s)": "invoice(s)", factures: "invoices", facture: "invoice", "document(s)": "document(s)", documents: "documents", document: "document", visite: "visit", visites: "visits", lot: "batch", lots: "batches",
  "élément(s)": "item(s)", éléments: "items", élément: "item", "alerte(s)": "alert(s)", alertes: "alerts", alerte: "alert", "nouveau(x)": "new", nouveaux: "new", nouveau: "new", utilisateur: "user", utilisateurs: "users",
  "jour(s)": "day(s)", "mois restants": "months left", "jours restants": "days left", "en retard": "overdue", "à faire": "to do", "sélectionné(s)": "selected", sélectionnés: "selected",
};

const MONTHS: Dict = { janvier: "January", février: "February", mars: "March", avril: "April", mai: "May", juin: "June", juillet: "July", août: "August", septembre: "September", octobre: "October", novembre: "November", décembre: "December", "janv.": "Jan", "févr.": "Feb", "avr.": "Apr", "juil.": "Jul", "sept.": "Sep", "oct.": "Oct", "nov.": "Nov", "déc.": "Dec" };
const DAYS: Dict = { lundi: "Monday", mardi: "Tuesday", mercredi: "Wednesday", jeudi: "Thursday", vendredi: "Friday", samedi: "Saturday", dimanche: "Sunday", "lun.": "Mon", "mar.": "Tue", "mer.": "Wed", "jeu.": "Thu", "ven.": "Fri", "sam.": "Sat", "dim.": "Sun" };
const DATE_RE = new RegExp(`^((?:${Object.keys(DAYS).join("|").replace(/\./g, "\\.")})\\s)?(\\d{1,2}(?:er)?)\\s(${Object.keys(MONTHS).join("|").replace(/\./g, "\\.")})(\\s\\d{4})?(\\s(?:à\\s)?\\d{1,2}[h:]\\d{2})?$`, "i");

/** « lundi 15 décembre 2026 à 14:30 » → « Monday 15 December 2026 14:30 » */
function trDate(k: string): string | null {
  const m = k.match(DATE_RE);
  if (!m) return null;
  const day = m[1] ? `${DAYS[m[1].trim().toLowerCase()]} ` : "";
  return `${day}${m[2].replace("er", "")} ${MONTHS[m[3].toLowerCase()]}${m[4] ?? ""}${m[5] ? " " + m[5].replace(/à\s/, "").trim() : ""}`;
}

/** En mode diagnostic (localStorage « cliva.i18n.debug »), les textes sans traduction sont relevés. */
const missing = new Map<string, number>();
let debug = false;
let saveTimer: ReturnType<typeof setTimeout> | undefined;
function saveMissing() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      const prev = JSON.parse(localStorage.getItem("cliva.i18n.missing") ?? "{}") as Record<string, number>;
      for (const [k, n] of missing) prev[k] = Math.max(prev[k] ?? 0, n);
      localStorage.setItem("cliva.i18n.missing", JSON.stringify(prev));
    } catch {
      /* diagnostic seulement */
    }
  }, 300);
}
export function missingTexts() {
  return [...missing.entries()].sort((a, b) => b[1] - a[1]);
}

export function makeTranslator(dict: Dict) {
  const cache = new Map<string, string | null>();
  const tr = (raw: string, depth = 0): string | null => {
    const k = norm(raw);
    if (!k || !LETTER.test(k)) return null;
    if (dict[k] !== undefined) return dict[k];
    if (depth > 3) return null;
    if (cache.has(k)) return cache.get(k)!;
    let out: string | null = null;
    let m: RegExpMatchArray | null;
    const nums: string[] = [];
    const tpl = k.replace(NUM, (x) => (nums.push(x), "{n}"));
    if (nums.length && dict[tpl] !== undefined) {
      let i = 0;
      out = /\{\d\}/.test(dict[tpl]) ? dict[tpl].replace(/\{(\d)\}/g, (_, d) => nums[Number(d) - 1] ?? "") : dict[tpl].replace(/\{n\}/g, () => nums[i++] ?? "");
    } else if ((m = k.match(/^(.*?)\s*:$/))) {
      const b = tr(m[1], depth + 1);
      out = b ? `${b}:` : null;
    } else if ((m = k.match(/^(.*?)(…|\.{3}|\.|!|\?| \?| !| \*|\*)$/)) && m[1]) {
      const b = tr(m[1], depth + 1);
      out = b ? b + m[2].trim().replace(/^\s/, "") : null;
    } else if ((m = k.match(/^([+\-–—•·→←↗✓✔×]|\d+\.)\s*(.+)$/))) {
      const b = tr(m[2], depth + 1);
      out = b ? `${m[1]} ${b}` : null;
    } else if ((m = k.match(/^(.+?) \((facultatif|optionnel)\)$/i))) {
      const b = tr(m[1], depth + 1);
      out = b ? `${b} (optional)` : null;
    } else if ((m = k.match(/^([\d\s.,]+|un|une)\s+(.+)$/i))) {
      const n = /^(un|une)$/i.test(m[1]) ? "1" : m[1].trim();
      const u = UNITS[m[2].toLowerCase()] ?? tr(m[2], depth + 1);
      out = u ? `${n} ${u}` : null;
    } else if ((m = k.match(/^([^:]{2,60}?) : (.+)$/))) {
      const a = tr(m[1], depth + 1), b = tr(m[2], depth + 1);
      out = a || b ? `${a ?? m[1]}: ${b ?? m[2]}` : null;
    } else if (k.includes(" · ")) {
      const parts = k.split(" · ");
      const t = parts.map((p) => tr(p, depth + 1));
      out = t.some(Boolean) ? parts.map((p, i) => t[i] ?? p).join(" · ") : null;
    } else if (/ — | – /.test(k)) {
      const sep = k.includes(" — ") ? " — " : " – ";
      const parts = k.split(sep);
      const t = parts.map((p) => tr(p, depth + 1));
      out = t.some(Boolean) ? parts.map((p, i) => t[i] ?? p).join(sep) : null;
    } else if ((m = k.match(/^(.+?) \/ (.+)$/))) {
      const a = tr(m[1], depth + 1), b = tr(m[2], depth + 1);
      out = a || b ? `${a ?? m[1]} / ${b ?? m[2]}` : null;
    } else if ((m = k.match(/^(.+?) \((.+)\)$/))) {
      const a = tr(m[1], depth + 1);
      out = a ? `${a} (${tr(m[2], depth + 1) ?? m[2]})` : null;
    }
    out ??= trDate(k);
    if (!out) {
      const p = PREFIXES.find(([fr]) => k.startsWith(fr) && k.length > fr.length);
      if (p) {
        const rest = k.slice(p[0].length);
        out = p[1] + (tr(rest, depth + 1) ?? rest);
      }
    }
    if (!out && depth === 0 && debug && /[a-zà-ÿ]{3}/i.test(k)) {
      missing.set(k, (missing.get(k) ?? 0) + 1);
      saveMissing();
    }
    cache.set(k, out);
    return out;
  };
  return tr;
}

const SKIP = new Set(["SCRIPT", "STYLE", "TEXTAREA", "CODE", "PRE", "NOSCRIPT"]);
const ATTRS = ["placeholder", "title", "aria-label", "alt"] as const;

function skipped(el: Element | null): boolean {
  for (let e = el; e; e = e.parentElement) {
    if (SKIP.has(e.tagName) || e.getAttribute("translate") === "no" || e.hasAttribute("data-no-translate") || (e as HTMLElement).isContentEditable) return true;
  }
  return false;
}

/** Lance la traduction de la page et la garde à jour tant que l'application tourne. */
export function startRuntimeTranslation(dict: Dict) {
  try {
    debug = !!localStorage.getItem("cliva.i18n.debug");
  } catch {
    debug = false;
  }
  if (debug) (window as unknown as { __clivaMissing: typeof missingTexts }).__clivaMissing = missingTexts;
  const tr = makeTranslator(dict);
  const mine = new WeakMap<Node, string>();
  const doText = (n: Text) => {
    const v = n.nodeValue ?? "";
    if (mine.get(n) === v || skipped(n.parentElement)) return;
    const t = tr(v);
    if (t && t !== norm(v)) {
      const lead = v.match(/^\s*/)![0], trail = v.match(/\s*$/)![0];
      const nv = lead + t + trail;
      mine.set(n, nv);
      n.nodeValue = nv;
    }
  };
  const doEl = (el: Element) => {
    if (skipped(el)) return;
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (!v) continue;
      const t = tr(v);
      if (t && t !== v) el.setAttribute(a, t);
    }
    if (el instanceof HTMLInputElement && (el.type === "button" || el.type === "submit") && el.value) {
      const t = tr(el.value);
      if (t) el.value = t;
    }
  };
  const walk = (root: Node) => {
    if (root.nodeType === Node.TEXT_NODE) return doText(root as Text);
    if (root.nodeType !== Node.ELEMENT_NODE) return;
    doEl(root as Element);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (n.nodeType === Node.TEXT_NODE) doText(n as Text);
      else doEl(n as Element);
    }
  };
  const pending = new Set<Node>();
  let scheduled = false;
  const flush = () => {
    scheduled = false;
    obs.disconnect();
    for (const n of pending) if (n.isConnected) walk(n);
    pending.clear();
    observe();
  };
  const obs = new MutationObserver((list) => {
    for (const r of list) {
      if (r.type === "characterData") pending.add(r.target);
      else if (r.type === "attributes") pending.add(r.target);
      else r.addedNodes.forEach((n) => pending.add(n));
    }
    if (!scheduled) {
      scheduled = true;
      queueMicrotask(flush);
    }
  });
  const observe = () => obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
  walk(document.body);
  document.title = tr(document.title) ?? document.title;
  observe();
  return () => obs.disconnect();
}
