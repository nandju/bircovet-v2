import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  /* config options here */
  // Même adresse pour le front et l'API (indispensable au cookie de
  // connexion same-origin) : /api/* est proxyfié vers l'API NestJS.
  // Les rewrites s'appliquent APRÈS les routes fichiers : les routes Next
  // existantes sous src/app/api (assistant) ne sont pas interceptées.
  async rewrites() {
    const origin = process.env.API_ORIGIN?.replace(/\/$/, "");
    if (!origin) return []; // mode démonstration : aucune API configurée
    return [{ source: "/api/:path*", destination: `${origin}/api/:path*` }];
  },
  // Anciennes adresses (favoris, liens déjà partagés) : Préférences, et le
  // pro forma qui est le même document que le devis (menu Facturation → Devis).
  async redirects() {
    return [
      { source: "/administration/demo", destination: "/administration/preferences", permanent: true },
      { source: "/facturation/proforma", destination: "/facturation/devis", permanent: true },
    ];
  },
  // Service worker : toujours revalidé (une nouvelle version est prise dès
  // la visite suivante) et limité à cette origine.
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
  webpack(config) {
    config.module.rules.push({
      test: /\.svg$/,
      use: ["@svgr/webpack"],
    });
    return config;
  },
  images: {
    localPatterns: [
      {
        pathname: "/**",
      },
    ],
  },
  turbopack: {
    root: __dirname,
    rules: {
      "*.svg": {
        loaders: ["@svgr/webpack"],
        as: "*.js",
      },
    },
  },
};

export default withNextIntl(nextConfig);
