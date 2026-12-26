import type { MetadataRoute } from "next";

/** Permet d'ajouter Cliva à l'écran d'accueil (sur iPhone, c'est obligatoire pour recevoir les alertes de l'appareil). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Cliva",
    short_name: "Cliva",
    description: "Gestion de cliniques et cabinets vétérinaires",
    start_url: "/",
    display: "standalone",
    background_color: "#FBFCF3",
    theme_color: "#0E1822",
    icons: [
      { src: "/icons/cliva-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/cliva-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
