/**
 * Couverture « opérations appelées par les écrans / déclarées dans OPERATIONS ».
 * Analyse statique : un service (`export const x: Service<…>` dans
 * src/lib/services) est « appelé par un écran » dès qu'un fichier hors
 * src/lib l'importe et l'utilise ; il est « déclaré » s'il est importé et
 * passé à op(…) dans src/lib/services/registry.ts.
 * Vérifié par npm run test:rules (aucun manque toléré) ; compte détaillé :
 * npm run ops:coverage.
 */
import * as fs from "fs";
import * as path from "path";

/** Services volontairement JAMAIS exposés à l'API (cf. registry.ts). */
export const NOT_IN_API: Record<string, string> = {
  // Console éditeur : absente de la version clinique (trackCampaign seul autorisé).
  "platformService.saveClinic": "console éditeur",
  "platformService.setClinicStatus": "console éditeur",
  "platformService.saveOffer": "console éditeur",
  "platformService.saveCampaign": "console éditeur",
  "platformService.deleteCampaign": "console éditeur",
  "platformService.recordPlatformPayment": "console éditeur",
  "platformService.createLicenceLink": "console éditeur",
  "platformService.cancelLicenceLink": "console éditeur",
  "platformService.simulateLinkPaid": "console éditeur",
  "platformService.remindDueClinics": "console éditeur",
  // Synchronisation simulée de la démo hors ligne.
  "syncService.synchronize": "synchronisation simulée",
  "syncService.simulateRemoteConflict": "synchronisation simulée",
  "syncService.resolveConflict": "synchronisation simulée",
  "syncService.clearSynced": "synchronisation simulée",
  // Outils de démonstration.
  "adminService.restoreBackup": "démo (restauration locale)",
  "appointmentsService.simulateReminder": "démo (rappel simulé, masqué en mode API)",
};

export interface Coverage {
  called: string[];
  declared: string[];
  missing: string[];
  excluded: string[];
}

const ROOT = process.cwd();
const SERVICES_DIR = path.join(ROOT, "src", "lib", "services");

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

/** Services exportés : « fichier.nom ». */
function allServices(): Set<string> {
  const set = new Set<string>();
  for (const f of fs.readdirSync(SERVICES_DIR)) {
    if (!f.endsWith(".ts")) continue;
    const src = fs.readFileSync(path.join(SERVICES_DIR, f), "utf8");
    for (const m of src.matchAll(/export const (\w+)\s*:\s*Service</g)) set.add(`${f.replace(/\.ts$/, "")}.${m[1]}`);
  }
  return set;
}

/** Imports nommés depuis un module de service : [clé « fichier.nom », nom local]. */
function serviceImports(src: string): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  for (const m of src.matchAll(/import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*["']([^"']+)["']/g)) {
    const mod = /(?:^|\/)services\/(\w+)$|^\.\/(\w+Service)$/.exec(m[2]);
    const file = mod?.[1] ?? mod?.[2];
    if (!file) continue;
    for (const raw of m[1].split(",")) {
      const part = raw.trim().replace(/^type\s+/, "");
      if (!part) continue;
      const [imported, local = imported] = part.split(/\s+as\s+/).map((s) => s.trim());
      out.push([`${file}.${imported}`, local]);
    }
  }
  return out;
}

/** Imports de namespace depuis un module de service : [fichier, alias] (import * as S). */
function serviceNamespaces(src: string): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  for (const m of src.matchAll(/import\s+\*\s+as\s+(\w+)\s+from\s+["']([^"']+)["']/g)) {
    const mod = /(?:^|\/)services\/(\w+)$|^\.\/(\w+Service)$/.exec(m[2]);
    const file = mod?.[1] ?? mod?.[2];
    if (file) out.push([file, m[1]]);
  }
  return out;
}

const countUses = (src: string, local: string) => (src.match(new RegExp(`\\b${local}\\b`, "g")) ?? []).length;

export function screenOpsCoverage(): Coverage {
  const services = allServices();
  const called = new Set<string>();
  const screenDirs = ["app", "components", "context", "hooks", "layout"].map((d) => path.join(ROOT, "src", d)).filter((d) => fs.existsSync(d));
  for (const file of screenDirs.flatMap((d) => walk(d))) {
    const src = fs.readFileSync(file, "utf8");
    for (const [key, local] of serviceImports(src)) if (services.has(key) && countUses(src, local) > 1) called.add(key);
    // Import de namespace : chaque S.fonction utilisée compte comme un appel.
    for (const [file2, alias] of serviceNamespaces(src)) {
      for (const u of src.matchAll(new RegExp(`\\b${alias}\\.(\\w+)`, "g"))) {
        const key = `${file2}.${u[1]}`;
        if (services.has(key)) called.add(key);
      }
    }
  }
  const reg = fs.readFileSync(path.join(SERVICES_DIR, "registry.ts"), "utf8");
  const declared = new Set<string>();
  for (const [key, local] of serviceImports(reg)) if (services.has(key) && new RegExp(`(?:op|opW|opT)\\(\\s*${local}\\s*[,)]`).test(reg)) declared.add(key);
  // Déclaration via namespace : op(alias.fonction, …).
  for (const [file, alias] of serviceNamespaces(reg)) {
    for (const m of reg.matchAll(new RegExp(`(?:op|opW|opT)\\(\\s*${alias}\\.(\\w+)\\s*[,)]`, "g"))) {
      const key = `${file}.${m[1]}`;
      if (services.has(key)) declared.add(key);
    }
  }
  const excluded = [...called].filter((k) => k in NOT_IN_API).sort();
  const missing = [...called].filter((k) => !declared.has(k) && !(k in NOT_IN_API)).sort();
  return { called: [...called].sort(), declared: [...declared].sort(), missing, excluded };
}

/** Corps (parenthèses équilibrées) de chaque appel `fn(` trouvé dans src. */
function callBodies(src: string, fn: RegExp): string[] {
  const out: string[] = [];
  for (const m of src.matchAll(fn)) {
    let depth = 0;
    const start = (m.index ?? 0) + m[0].length - 1;
    for (let i = start; i < src.length; i++) {
      if (src[i] === "(") depth++;
      else if (src[i] === ")" && --depth === 0) {
        out.push(src.slice(start, i + 1));
        break;
      }
    }
  }
  return out;
}

/**
 * Anti-boucle : appels run(…) déclenchés sans action de l'utilisateur
 * (dans un useEffect ou un setInterval — un setTimeout imbriqué y est inclus ;
 * un setTimeout lancé par un clic reste une action de l'utilisateur). Chacun
 * doit être marqué { auto: true } (garde-fou anti-rafale) — renvoie ceux qui ne le sont pas.
 */
export interface AutoRun {
  file: string;
  /** Nom de l'opération du registre (undefined : service non déclaré). */
  op?: string;
  flagged: boolean;
  snippet: string;
}

/** Clé « fichier.nom » du service → nom de l'opération dans registry.ts. */
function registryOpNames(): Map<string, string> {
  const reg = fs.readFileSync(path.join(SERVICES_DIR, "registry.ts"), "utf8");
  const byLocal = new Map(serviceImports(reg).map(([key, local]) => [local, key]));
  const out = new Map<string, string>();
  for (const m of reg.matchAll(/"([\w.]+)":\s*(?:op|opW|opT)\(\s*(\w+)\s*[,)]/g)) {
    const key = byLocal.get(m[2]);
    if (key) out.set(key, m[1]);
  }
  // Même résolution pour les déclarations via namespace : "op": op(alias.fn, …).
  for (const [file, alias] of serviceNamespaces(reg)) {
    for (const m of reg.matchAll(new RegExp(`"([\\w.]+)":\\s*(?:op|opW|opT)\\(\\s*${alias}\\.(\\w+)\\s*[,)]`, "g"))) {
      out.set(`${file}.${m[2]}`, m[1]);
    }
  }
  return out;
}

export function automaticRuns(): AutoRun[] {
  const out: AutoRun[] = [];
  const names = registryOpNames();
  const dirs = ["app", "components", "context", "hooks", "layout"].map((d) => path.join(ROOT, "src", d)).filter((d) => fs.existsSync(d));
  for (const file of dirs.flatMap((d) => walk(d))) {
    const src = fs.readFileSync(file, "utf8");
    const imports = new Map(serviceImports(src).map(([key, local]) => [local, key]));
    const namespaces = new Map(serviceNamespaces(src).map(([file2, alias]) => [alias, file2]));
    for (const body of callBodies(src, /\b(?:useEffect|useLayoutEffect|setInterval)\(/g)) {
      for (const call of callBodies(body, /\b(?:run|runRef\.current)\(/g)) {
        const arg = /^\(\s*(?:(\w+)\.)?(\w+)/.exec(call);
        // run(fn) ou run(alias.fn) : nom local direct ou membre d'un namespace de service.
        const key = arg ? (arg[1] && namespaces.has(arg[1]) ? `${namespaces.get(arg[1])}.${arg[2]}` : imports.get(arg[2])) : undefined;
        out.push({ file: path.relative(ROOT, file), op: key ? names.get(key) : undefined, flagged: /auto:\s*true/.test(call), snippet: call.slice(0, 80) });
      }
    }
  }
  return out;
}

if (require.main === module) {
  const c = screenOpsCoverage();
  const covered = c.called.filter((k) => c.declared.includes(k)).length;
  console.log(`Opérations appelées par les écrans : ${c.called.length} (dont ${c.excluded.length} exclues : démo / synchro simulée / console éditeur)`);
  console.log(`Déclarées dans OPERATIONS : ${c.declared.length} — écrans couverts : ${covered}/${c.called.length - c.excluded.length}`);
  console.log(`Manquantes : ${c.missing.length}`);
  for (const k of c.missing) console.log(`  - ${k}`);
  const auto = automaticRuns();
  console.log(`Appels run() automatiques (useEffect / setInterval) : ${auto.length}`);
  for (const a of auto) console.log(`  - ${a.file} : ${a.op ?? "?"}${a.flagged ? " (auto)" : " (SANS auto: true)"}`);
}
