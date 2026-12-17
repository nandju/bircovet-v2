/**
 * Dossiers du Google Drive de la clinique (v101). Cliva sert d'index, le Drive d'armoire : chaque type de document
 * a son dossier, dont le DG colle le lien dans Paramètres. Les noms suivent le script cliva-drive-setup.gs.
 */
export interface DriveFolderDef {
  key: string;
  label: string;
  /** Chemin dans le Drive, tel que le script le crée. */
  path: string;
  /** Rangé par année puis par mois. */
  monthly?: boolean;
}

export const DRIVE_FOLDERS: DriveFolderDef[] = [
  { key: "entree", label: "À classer (dépôt des scans)", path: "01_A_CLASSER" },
  { key: "consultations", label: "Consultations scannées", path: "10_CLINIQUE_COMPAGNIE / 11_Consultations_scannees", monthly: true },
  { key: "examens", label: "Examens complémentaires", path: "10_CLINIQUE_COMPAGNIE / 12_Examens_complementaires", monthly: true },
  { key: "photos", label: "Photos cliniques", path: "10_CLINIQUE_COMPAGNIE / 13_Photos_cliniques", monthly: true },
  { key: "consentements", label: "Consentements signés", path: "10_CLINIQUE_COMPAGNIE / 14_Consentements_signes", monthly: true },
  { key: "chirurgie", label: "Chirurgie et anesthésie", path: "10_CLINIQUE_COMPAGNIE / 15_Chirurgie_anesthesie", monthly: true },
  { key: "hospitalisation", label: "Hospitalisation", path: "10_CLINIQUE_COMPAGNIE / 16_Hospitalisation", monthly: true },
  { key: "autopsies", label: "Autopsies", path: "10_CLINIQUE_COMPAGNIE / 17_Autopsies", monthly: true },
  { key: "certificats", label: "Certificats", path: "10_CLINIQUE_COMPAGNIE / 18_Certificats", monthly: true },
  { key: "documents", label: "Documents apportés par les clients", path: "10_CLINIQUE_COMPAGNIE / 19_Documents_apportes", monthly: true },
  { key: "elevages", label: "Élevages", path: "20_ELEVAGES" },
  { key: "factures", label: "Factures fournisseurs", path: "30_GESTION / 31_Factures_fournisseurs", monthly: true },
  { key: "justificatifs", label: "Justificatifs de dépenses", path: "30_GESTION / 32_Justificatifs_depenses", monthly: true },
  { key: "materiel", label: "Matériel et garanties", path: "30_GESTION / 36_Materiel_garanties" },
  { key: "administratif", label: "Administratif", path: "40_ADMINISTRATIF" },
  { key: "reprise", label: "Reprise avant Cliva", path: "50_REPRISE_AVANT_CLIVA" },
  { key: "equipe", label: "Équipe et savoirs", path: "60_EQUIPE_SAVOIRS" },
];

export type DriveFolderKey = (typeof DRIVE_FOLDERS)[number]["key"];

export const driveFolder = (key: string) => DRIVE_FOLDERS.find((f) => f.key === key);

/** Lien Google Drive ou Docs acceptable (https uniquement). */
export const isDriveUrl = (u?: string) => !!u && /^https:\/\/(drive|docs)\.google\.com\/\S+$/i.test(u.trim());

/** Partie de nom de fichier sans accent ni espace : « Rex le chat » → « Rex-le-chat ». */
export function fileSlug(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

/** Nom conseillé d'un fichier : AAAA-MM-JJ_CODE_Nom_type (règle du Drive de la clinique). */
export function driveFileName(p: { date: string; code?: string; name?: string; type: string }) {
  return [p.date.slice(0, 10), p.code, p.name && fileSlug(p.name), fileSlug(p.type)].filter(Boolean).join("_");
}
