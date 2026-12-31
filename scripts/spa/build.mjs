// Construit Cliva en une seule page HTML autonome (pour l'artefact publié) à partir du code Next.js.
// Usage : node build.mjs <dossier du dépôt> <fichier de sortie>
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const REPO = path.resolve(process.argv[2] ?? "/home/claude/src/bircovet-v2-main");
const OUT = path.resolve(process.argv[3] ?? "/home/claude/publish/index.html");
const HERE = path.dirname(new URL(import.meta.url).pathname);
const GEN = path.join(HERE, "gen");
const SHIMS = path.join(HERE, "shims");
fs.rmSync(GEN, { recursive: true, force: true });
fs.mkdirSync(GEN, { recursive: true });
const req = createRequire(path.join(REPO, "package.json"));
const APP = path.join(REPO, "src/app/[locale]");

// ── 1. Routes : chaque page.tsx devient une entrée (chemin → élément JSX) ─────────────────
const pages = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name === "page.tsx") pages.push(p);
  }
};
walk(APP);
const imports = [];
const routes = [];
pages.forEach((file, n) => {
  const rel = path.relative(APP, path.dirname(file)).split(path.sep).filter((s) => !/^\(.*\)$/.test(s));
  const group = file.includes("(full-width-pages)") ? (file.includes("(auth)") ? "auth" : "full") : "admin";
  const params = [];
  const pattern = "^/" + rel.map((s) => (/^\[(\w+)\]$/.test(s) ? (params.push(s.slice(1, -1)), "([^/]+)") : s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).join("/") + "/?$";
  const code = fs.readFileSync(file, "utf8");
  const ret = /return\s+(<[\s\S]*?\/>)\s*;/.exec(code);
  if (!ret) throw new Error(`Page non reconnue : ${file}`);
  let jsx = ret[1];
  for (const m of code.matchAll(/^import\s+(?:type\s+)?(.+?)\s+from\s+"([^"]+)";/gm)) {
    const [, what, from] = m;
    if (/^type\s/.test(m[0].slice(7)) || ["@/i18n/page", "next", "next-intl/server", "react"].includes(from)) continue;
    const spec = from.startsWith(".") ? path.resolve(path.dirname(file), from) : from;
    const names = [];
    let clause = what.trim();
    const def = /^([A-Za-z_]\w*)\s*(,|$)/.exec(clause);
    if (def) {
      names.push(["default", def[1]]);
      clause = clause.slice(def[0].length).trim();
    }
    const named = /\{([^}]*)\}/.exec(clause);
    if (named) for (const part of named[1].split(",").map((x) => x.trim()).filter(Boolean)) {
      if (part.startsWith("type ")) continue;
      const [a, b] = part.split(/\s+as\s+/);
      names.push([a, b ?? a]);
    }
    const parts = [];
    for (const [orig, local] of names) {
      const alias = `${local}_${n}`;
      if (!new RegExp(`\\b${local}\\b`).test(jsx)) continue;
      jsx = jsx.replace(new RegExp(`(?<![\\w.])${local}(?![\\w])`, "g"), alias);
      parts.push(orig === "default" ? `default as ${alias}` : `${orig} as ${alias}`);
    }
    if (parts.length) imports.push(`import { ${parts.join(", ")} } from ${JSON.stringify(spec)};`);
  }
  const args = params.length ? `(m) => { const ${params.map((p, i) => `${p} = decodeURIComponent(m[${i + 1}])`).join(", ")}; return ${jsx}; }` : `() => ${jsx}`;
  routes.push({ order: params.length * 100 - rel.length, src: `{ re: /${pattern.replace(/\//g, "\\/")}/, group: "${group}", render: ${args} }` });
});
routes.sort((a, b) => a.order - b.order);

// ── 2. Mise en page « connexion » : version client de la mise en page serveur ───────────
let auth = fs.readFileSync(path.join(APP, "(full-width-pages)/(auth)/layout.tsx"), "utf8");
auth = auth
  .replace(/import \{ getTranslations, setRequestLocale \} from "next-intl\/server";/, 'import { useTranslations } from "next-intl";')
  .replace(/export default async function AuthLayout\([^\n]*\)\s*\{/, "export default function AuthLayout({ children }: { children: React.ReactNode }) {")
  .replace(/\s*const \{ locale \} = await params;\s*setRequestLocale\(locale\);/, "")
  .replace(/await getTranslations\(/, "useTranslations(");
fs.writeFileSync(path.join(GEN, "AuthLayout.tsx"), auth);

// ── 3. Images de /public utilisées par le code : intégrées dans la page ─────────────────
const assets = {};
const scan = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) scan(p);
    else if (/\.(tsx?|css)$/.test(e.name)) for (const m of fs.readFileSync(p, "utf8").matchAll(/["'(](\/images\/[^"')]+\.(svg|png|jpe?g|webp))["')]/g)) assets[m[1]] = 1;
  }
};
scan(path.join(REPO, "src"));
const mime = { svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };
const assetMap = Object.fromEntries(
  Object.keys(assets)
    .filter((a) => fs.existsSync(path.join(REPO, "public", a)))
    .map((a) => [a, `data:${mime[a.split(".").pop()]};base64,${fs.readFileSync(path.join(REPO, "public", a)).toString("base64")}`]),
);
fs.writeFileSync(path.join(SHIMS, "assets.ts"), `export const PUBLIC_ASSETS: Record<string, string> = ${JSON.stringify(assetMap)};\n`);

// ── 4. Point d'entrée ────────────────────────────────────────────────────────────────
fs.writeFileSync(
  path.join(GEN, "entry.tsx"),
  `import * as React from "react";
import * as JSX from "react/jsx-runtime";
import { createRoot } from "react-dom/client";
import { NextIntlClientProvider } from "next-intl";
import BrandingApplier from "@/components/common/BrandingApplier";
import LanguageRuntime from "@/components/common/LanguageRuntime";
import DemoAccessGate from "@/components/auth/DemoAccessGate";
import { DemoStoreProvider } from "@/context/DemoStoreContext";
import { SidebarProvider } from "@/context/SidebarContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { ToastProvider } from "@/context/ToastContext";
import AdminLayout from ${JSON.stringify(path.join(APP, "(admin)/layout.tsx"))};
import FullLayout from ${JSON.stringify(path.join(APP, "(full-width-pages)/layout.tsx"))};
import NotFound from ${JSON.stringify(path.join(APP, "not-found.tsx"))};
import AuthLayout from "./AuthLayout";
import { pathOnly, useSpaPath } from "${path.join(SHIMS, "router")}";
${imports.join("\n")}

type Route = { re: RegExp; group: "admin" | "auth" | "full"; render: (m: RegExpExecArray) => React.ReactNode };
const ROUTES: Route[] = [
  ${routes.map((r) => r.src).join(",\n  ")}
];

(window as unknown as Record<string, unknown>).__clivaReact = { ...React, ...JSX };
function Page() {
  const path = pathOnly(useSpaPath());
  for (const r of ROUTES) {
    const m = r.re.exec(path);
    if (!m) continue;
    const el = r.render(m);
    if (r.group === "admin") return <AdminLayout key="admin">{el}</AdminLayout>;
    if (r.group === "auth") return <FullLayout><AuthLayout>{el}</AuthLayout></FullLayout>;
    return <FullLayout>{el}</FullLayout>;
  }
  return <NotFound />;
}

createRoot(document.getElementById("root")!).render(
  <NextIntlClientProvider>
    <ThemeProvider>
      <ToastProvider>
        <DemoStoreProvider>
          <BrandingApplier />
          <LanguageRuntime />
          <SidebarProvider>
            <DemoAccessGate><Page /></DemoAccessGate>
          </SidebarProvider>
        </DemoStoreProvider>
      </ToastProvider>
    </ThemeProvider>
  </NextIntlClientProvider>,
);
`,
);

// ── 5. Assemblage JavaScript ─────────────────────────────────────────────────────────
const { transform } = await import(req.resolve("@svgr/core"));
const jsxPlugin = req("@svgr/plugin-jsx");
const shim = (n) => path.join(SHIMS, n);
const spaPlugin = {
  name: "cliva-spa",
  setup(b) {
    const map = { "@/i18n/navigation": shim("navigation.tsx"), "next/navigation": shim("navigation.tsx"), "next/link": shim("navigation.tsx"), "next/image": shim("next-image.tsx"), "next/dynamic": shim("next-dynamic.tsx"), "next-intl": shim("next-intl.tsx") };
    b.onResolve({ filter: /^(@\/i18n\/navigation|next\/navigation|next\/link|next\/image|next\/dynamic|next-intl)$/ }, (a) => ({ path: map[a.path] }));
    b.onResolve({ filter: /^@\/i18n\/en\/dict$/ }, () => ({ path: "en", namespace: "cliva-json" }));
    b.onResolve({ filter: /ciqual\.json$/ }, () => ({ path: "ciqual", namespace: "cliva-json" }));
    b.onResolve({ filter: /^react-apexcharts$/ }, () => ({ path: "charts", namespace: "cliva-charts" }));
    // Données lourdes hors du script principal : lues seulement quand on s'en sert.
    b.onLoad({ filter: /.*/, namespace: "cliva-json" }, (a) => ({ loader: "js", contents: `const read = async () => { for (;;) { const el = document.getElementById("cliva-${a.path}"); if (el && (el.nextSibling || document.readyState !== "loading")) return JSON.parse(el.textContent || "{}"); await new Promise((r) => setTimeout(r, 60)); } }; const p = read(); ${a.path === "en" ? "export const EN = p;" : "export default p;"}` }));
    b.onLoad({ filter: /.*/, namespace: "cliva-charts" }, () => ({ loader: "js", contents: `export default new Promise((r) => { const t = () => { const c = window.__clivaCharts; c ? r(c) : setTimeout(t, 60); }; t(); });` }));
    b.onResolve({ filter: /^@\// }, (a) => {
      const base = path.join(REPO, "src", a.path.slice(2));
      for (const ext of ["", ".tsx", ".ts", "/index.tsx", "/index.ts", ".json"]) if (fs.existsSync(base + ext) && fs.statSync(base + ext).isFile()) return { path: base + ext };
      return { path: base };
    });
    b.onResolve({ filter: /\.css$/ }, (a) => ({ path: a.path, namespace: "css-ignore" }));
    b.onLoad({ filter: /.*/, namespace: "css-ignore" }, () => ({ contents: "", loader: "js" }));
    b.onLoad({ filter: /\.svg$/ }, async (a) => {
      const svg = await fs.promises.readFile(a.path, "utf8");
      const code = await transform(svg, { plugins: [jsxPlugin], exportType: "default", jsxRuntime: "automatic" }, { componentName: "Svg" });
      return { contents: code, loader: "jsx" };
    });
  },
};
const js = await build({
  entryPoints: [path.join(GEN, "entry.tsx")],
  bundle: true,
  write: false,
  format: "iife",
  minify: true,
  target: "es2020",
  jsx: "automatic",
  loader: { ".json": "json" },
  nodePaths: [path.join(REPO, "node_modules")],
  define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_CLIVA_API": '""', "process.env.NEXT_PUBLIC_DEMO_GATE": JSON.stringify(process.env.DEMO_GATE ?? ""), global: "globalThis" },
  banner: { js: "var process={env:{}};" },
  plugins: [spaPlugin],
  logLevel: "error",
  legalComments: "none",
});

const charts = await build({
  stdin: { contents: 'import Chart from "react-apexcharts"; window.__clivaCharts = Chart.default ?? Chart;', resolveDir: REPO, loader: "js" },
  bundle: true, write: false, format: "iife", minify: true, target: "es2020", define: { "process.env.NODE_ENV": '"production"' }, logLevel: "error", legalComments: "none",
  plugins: [{ name: "react", setup(b) { b.onResolve({ filter: /^react(\/jsx-runtime)?$/ }, (a) => ({ path: a.path, namespace: "r" })); b.onLoad({ filter: /.*/, namespace: "r" }, () => ({ contents: "module.exports = window.__clivaReact", loader: "js" })); } }],
});

// ── 6. Styles : Tailwind (comme Next) + feuilles des bibliothèques ─────────────────────
const postcss = req("postcss");
const tw = req("@tailwindcss/postcss");
process.chdir(REPO);
const gcss = path.join(REPO, "src/app/globals.css");
const tcss = await postcss([tw({ base: REPO })]).process(fs.readFileSync(gcss, "utf8"), { from: gcss });
const lib = ["simplebar-react/dist/simplebar.min.css", "flatpickr/dist/flatpickr.css", "swiper/swiper-bundle.css"]
  .map((p) => {
    try {
      return fs.readFileSync(req.resolve(p), "utf8");
    } catch {
      return "";
    }
  })
  .join("\n");

// ── 7. Page finale ───────────────────────────────────────────────────────────────────
const safe = (x) => x.replace(/<\/script/gi, "<\\/script");
const json = (id, file) => `<script type="application/json" id="cliva-${id}">${JSON.stringify(JSON.parse(fs.readFileSync(path.join(REPO, file), "utf8"))).replace(/</g, "\\u003c")}</script>`;
const html = `${fs.readFileSync(path.join(HERE, "head.html"), "utf8")}<style>${lib}\n${tcss.css}</style>
</head>
${fs.readFileSync(path.join(HERE, "body.html"), "utf8")}<script>${safe(js.outputFiles[0].text)}</script>
${json("en", "src/i18n/en/en.json")}
${json("ciqual", "src/lib/ciqual/ciqual.json")}
<script>${safe(charts.outputFiles[0].text)}</script>
</body>
</html>
`;
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, html);
console.log(`${path.basename(OUT)} ${(html.length / 1048576).toFixed(2)} MB · ${routes.length} routes`);
