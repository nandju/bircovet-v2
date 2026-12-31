import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { defineConfig, globalIgnores } from "eslint/config";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "_template-archive/**",
    "scripts/tmp/**",
    // Projets séparés avec leur propre outillage (API NestJS + code partagé,
    // serveur du client v29 conservé pour référence).
    "apps/**",
    "packages/**",
    "scripts/spa/**",
    "server/**",
    // Console éditeur du client : extraite du zip pour référence, jamais fusionnée.
    "console/**",
    // Dossier de travail (extraction des sources du Docteur, scripts jetables).
    ".tmp/**",
    // Tests navigateur Playwright (outillage séparé, exécutés en local).
    "e2e/**",
    "playwright.config.ts",
  ]),
  {
    rules: {
      // Les formulaires des modales de démonstration sont réinitialisés à l'ouverture
      // (pattern "reset on open"), y compris dans les composants du template d'origine.
      "react-hooks/set-state-in-effect": "off",
      // Le store de démonstration (localStorage) synchronise volontairement
      // un ref mutable pendant le rendu du Provider.
      "react-hooks/refs": "off",
    },
  },
]);

export default eslintConfig;
