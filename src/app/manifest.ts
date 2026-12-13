import type { MetadataRoute } from "next";

/** Manifeste de l'application installable (servi en /manifest.webmanifest). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Cliva",
    short_name: "Cliva",
    description: "Cliva — gestion de clinique vétérinaire.",
    lang: "fr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#F0EAE5",
    theme_color: "#0E1822",
    categories: ["business", "medical", "productivity"],
    icons: [
      { src: "/images/logo/cliva-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/images/logo/cliva-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/images/logo/cliva-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/images/logo/cliva-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
