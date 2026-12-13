// Construit Cliva Console en une seule page HTML : node console/build.mjs [sortie]
// Dépendances : celles du dépôt (react, react-dom, tailwindcss, @tailwindcss/postcss, postcss) + esbuild.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const HERE = path.dirname(new URL(import.meta.url).pathname);
const REPO = path.resolve(HERE, "..");
const OUT = path.resolve(process.argv[2] ?? path.join(HERE, "dist/index.html"));
const req = createRequire(path.join(REPO, "package.json"));
let esbuild;
try {
  esbuild = req("esbuild");
} catch {
  esbuild = createRequire(process.env.ESBUILD_FROM ?? path.join(REPO, "package.json"))("esbuild");
}
const api = process.env.CLIVA_CONSOLE_API ?? "";

const js = await esbuild.build({
  entryPoints: [path.join(HERE, "src/main.tsx")],
  bundle: true,
  write: false,
  format: "iife",
  minify: true,
  target: "es2020",
  jsx: "automatic",
  nodePaths: [path.join(REPO, "node_modules")],
  define: { "process.env.NODE_ENV": '"production"' },
  banner: { js: `var CLIVA_CONSOLE_API=${JSON.stringify(api)}||undefined;` },
  logLevel: "error",
  legalComments: "none",
});

const postcss = req("postcss");
const tw = req("@tailwindcss/postcss");
const cssFile = path.join(HERE, "src/console.css");
const css = await postcss([tw({ base: HERE })]).process(fs.readFileSync(cssFile, "utf8"), { from: cssFile });
const code = js.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const html = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cliva Console</title>
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%201080%201080%22%3E%3Crect%20width%3D%221080%22%20height%3D%221080%22%20rx%3D%22240%22%20fill%3D%22%23DEDF69%22/%3E%3Cpath%20fill%3D%22%230E1822%22%20d%3D%22M751.73%2C540.02l-13.82-23.92-87.19-151c-26.93-46.63-74.17-77.34-126.88-83.51-6.52-.8-13.15-1.18-19.8-1.18h-104.14c-60.51%2C0-116.46%2C32.3-146.71%2C84.69l-52.07%2C90.23c-30.26%2C52.39-30.26%2C116.97%2C0%2C169.36l52.07%2C90.23c30.17%2C52.27%2C85.88%2C84.5%2C146.19%2C84.69%2C11.4-5.96%2C23.78-10.42%2C36.1-13.93%2C35.71-10.17%2C72.94-14.2%2C108.62-24.45%2C35.68-10.28%2C71.08-28.01%2C92.11-58.6%2C3.85-5.6%2C7.12-11.55%2C9.74-17.71%2C7.06-16.41%2C9.93-34.46%2C9.05-52.49-1.33-26.39-10.73-52.73-26.95-73.65-31.44-40.62-84.35-61.41-135.7-60.56h-.53c-26.66.5-51.99%2C11.89-70.31%2C31.28-37.01%2C39.16-94.79%2C82.44-148.07%2C82.52-3.13%2C0-5.12-3.43-3.53-6.13l9.48-16.36-15.32%2C11.92c-3.29%2C2.55-8.12.72-8.89-3.37-1.2-6.45-2.47-15.03%2C1.51-26.76%2C26.07-76.97%2C85.2-102.14%2C113.35-109.95%2C4.51-1.25%2C9-2.73%2C13.38-4.38%2C27.43-10.38%2C56.24-17.07%2C85.33-19.17%2C55.23-3.96%2C112.36%2C9.51%2C157.37%2C41.79%2C49.36%2C35.39%2C79.63%2C94.42%2C81.19%2C152.83.15%2C5.37.03%2C10.73-.31%2C16.07l85.16%2C148.75h109.42l-149.85-257.22ZM526.92%2C755.52c-13.07%2C3.18-26.4%2C5.79-39.41%2C8.33-5.58%2C1.09-11.23%2C2.2-16.89%2C3.35l-1.12-63.5c8.87%2C4.15%2C18.75%2C6.48%2C29.17%2C6.48s20.31-2.33%2C29.18-6.48l-.92%2C51.82ZM498.66%2C581.99c32.67%2C0%2C59.16%2C26.48%2C59.16%2C59.16s-26.48%2C59.16-59.16%2C59.16-59.16-26.48-59.16-59.16%2C26.49-59.16%2C59.16-59.16Z%22/%3E%3Cpath%20fill%3D%22%230E1822%22%20d%3D%22M288.89%2C540.58c0%2C5.12%2C4.14%2C9.27%2C9.27%2C9.27s9.27-4.14%2C9.27-9.27-4.17-9.27-9.27-9.27-9.27%2C4.14-9.27%2C9.27Z%22/%3E%3C/svg%3E">
<meta name="theme-color" content="#0E1822">
<meta name="claude:search" content="Console de l'éditeur du logiciel vétérinaire Cliva : tableau de bord des abonnements, cliniques clientes, formules, paiements, clés de licence signées et statistiques d'usage. Menu latéral, tableaux et graphiques en barres verts sur fond clair. Back-office SaaS, gestion des licences.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&display=swap">
<style>${css.css}</style>
</head>
<body>
<div id="root"></div>
<script>${code}</script>
</body>
</html>`;
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, html);
console.log(`${path.relative(process.cwd(), OUT)} ${(html.length / 1024).toFixed(0)} Ko`);
