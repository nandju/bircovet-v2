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
