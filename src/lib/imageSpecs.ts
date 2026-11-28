/** Formats d'image conseillés dans Cliva : affichage net, fichiers légers. Les images sont recadrées automatiquement. */
export interface ImageSpec {
  key: string;
  where: string;
  size: string;
  ratio: string;
  format: string;
  weight: string;
  note?: string;
  w?: number;
  h?: number;
}

export const IMAGE_SPECS: ImageSpec[] = [
  { key: "pub", where: "Annonces et publicités (tableau de bord, pharmacie, page de connexion)", size: "1200 × 675 px", ratio: "16:9 (paysage)", format: "JPG ou WebP ; GIF animé accepté", weight: "≈ 150–250 Ko après réduction ; GIF ≤ 1,5 Mo", note: "Texte important au centre : les bords peuvent être rognés sur petit écran.", w: 1200, h: 675 },
  { key: "promo", where: "Bandeau d'annonce de la clinique (tableau de bord)", size: "560 × 400 px", ratio: "7:5", format: "JPG, PNG ou WebP", weight: "≤ 60 Ko après réduction", note: "Affiché en petit : un visuel simple, sans texte fin.", w: 560, h: 400 },
  { key: "logo", where: "Logo de la clinique (en-têtes, documents imprimés)", size: "512 × 512 px (carré) ou 1000 × 300 px (horizontal)", ratio: "1:1 ou 10:3", format: "PNG à fond transparent ou SVG", weight: "≤ 400 Ko" },
  { key: "produit", where: "Photo d'un produit (catalogue, vente, stock)", size: "400 × 400 px", ratio: "1:1 (carré)", format: "Photo du téléphone", weight: "≈ 20–40 Ko après réduction", note: "Produit centré, sur fond clair." },
  { key: "animal", where: "Photo de profil d'un animal (patients, consultations)", size: "400 × 400 px", ratio: "1:1 (carré)", format: "Photo du téléphone", weight: "≈ 20–40 Ko après réduction", note: "Tête de l'animal au centre." },
  { key: "dossier", where: "Photos du dossier patient, reçus, bordereaux, rapports", size: "1280 à 1400 px (grand côté)", ratio: "Libre", format: "Photo du téléphone", weight: "≈ 150–300 Ko après réduction" },
];

export const specOf = (key: string) => IMAGE_SPECS.find((s) => s.key === key)!;
