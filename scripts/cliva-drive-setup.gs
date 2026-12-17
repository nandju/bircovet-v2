/**
 * Cliva · Création du Drive de la clinique BIRCOVET
 *
 * À coller dans https://script.google.com (Nouveau projet), connecté au compte Google de la clinique.
 * 1. Lancez « creerDrive » une fois : il crée toute l'arborescence et la feuille « Index des dossiers »
 *    (nom + lien de chaque dossier) dans 00_LISEZ-MOI.
 * 2. Chaque janvier, lancez « nouvelleAnnee ».
 * 3. Pour un nouvel élevage, modifiez puis lancez « ajouterExploitation » (code EXP- de Cliva + nom).
 *
 * Le script ne supprime rien et ne déplace rien : relancé, il réutilise les dossiers qui existent déjà.
 * Tous les dossiers restent privés (partage « Restreint ») : le partage avec l'équipe se fait ensuite, à la main.
 */

const RACINE = 'CLIVA_BIRCOVET';

// Dossiers rangés par année puis par mois.
const PAR_MOIS = {
  '10_CLINIQUE_COMPAGNIE': [
    '11_Consultations_scannees',
    '12_Examens_complementaires',
    '13_Photos_cliniques',
    '14_Consentements_signes',
    '15_Chirurgie_anesthesie',
    '16_Hospitalisation',
    '17_Autopsies',
    '18_Certificats',
    '19_Documents_apportes',
  ],
  '30_GESTION': [
    '31_Factures_fournisseurs',
    '32_Justificatifs_depenses',
    '33_Ventes_FNE',
    '34_Banque_mobile_money',
  ],
};

// Dossiers simples, sans année.
const SIMPLES = {
  '00_LISEZ-MOI': [],
  '01_A_CLASSER': [],
  '20_ELEVAGES': ['_MODELE_EXPLOITATION', '21_Campagnes'],
  '30_GESTION': ['35_Contrats_assurances', '36_Materiel_garanties', '37_Stock_inventaires', '38_Personnel'],
  '40_ADMINISTRATIF': ['41_Statuts_registre', '42_Agrements_Ordre', '43_Impots_declarations', '44_Courriers_officiels', '45_ADVCI'],
  '50_REPRISE_AVANT_CLIVA': ['51_Registres_par_annee', '52_Anciennes_fiches_clients', '53_Anciennes_factures'],
  '60_EQUIPE_SAVOIRS': ['61_Protocoles_internes', '62_Formations_comptes_rendus', '63_Modeles_documents'],
  '70_COMMUNICATION': [],
  '90_ARCHIVES': [],
};

// Contenu de chaque dossier d'exploitation (copié de _MODELE_EXPLOITATION).
const EXPLOITATION = [
  '01_Visites_rapports',
  '02_Photos',
  '03_Analyses_labo',
  '04_Autopsies',
  '05_Prophylaxie',
  '06_Reproduction',
  '07_Alimentation',
  '08_Devis_contrats',
];

const MOIS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];

/** Renvoie le sous-dossier « nom » de « parent », en le créant s'il n'existe pas. */
function dossier(parent, nom) {
  const it = parent.getFoldersByName(nom);
  return it.hasNext() ? it.next() : parent.createFolder(nom);
}

function racine() {
  const it = DriveApp.getRootFolder().getFoldersByName(RACINE);
  return it.hasNext() ? it.next() : DriveApp.getRootFolder().createFolder(RACINE);
}

/** Crée les dossiers année / mois sous chaque dossier rangé par mois. */
function creerAnnee(root, annee) {
  Object.keys(PAR_MOIS).forEach((groupe) => {
    const g = dossier(root, groupe);
    PAR_MOIS[groupe].forEach((nom) => {
      const a = dossier(dossier(g, nom), String(annee));
      MOIS.forEach((m) => dossier(a, `${annee}-${m}`));
    });
  });
}

/** À lancer une fois : toute l'arborescence, l'année en cours, puis l'index. */
function creerDrive() {
  const root = racine();
  Object.keys(SIMPLES).forEach((groupe) => {
    const g = dossier(root, groupe);
    SIMPLES[groupe].forEach((nom) => dossier(g, nom));
  });
  const modele = dossier(dossier(root, '20_ELEVAGES'), '_MODELE_EXPLOITATION');
  EXPLOITATION.forEach((nom) => dossier(modele, nom));
  creerAnnee(root, new Date().getFullYear());
  ecrireLisezMoi(root);
  ecrireIndex(root);
  Logger.log('Drive prêt : ' + root.getUrl());
}

/** À lancer chaque janvier (ou en décembre pour préparer l'année suivante). */
function nouvelleAnnee() {
  const root = racine();
  const maintenant = new Date();
  const annee = maintenant.getMonth() === 11 ? maintenant.getFullYear() + 1 : maintenant.getFullYear();
  creerAnnee(root, annee);
  ecrireIndex(root);
  Logger.log('Année ' + annee + ' créée.');
}

/** Nouvel élevage : remplacez le code et le nom par ceux de la fiche Cliva, puis lancez. */
function ajouterExploitation() {
  const code = 'EXP-0001'; // code de l'exploitation dans Cliva
  const nom = 'Nom-de-la-ferme'; // sans accent ni espace
  const root = racine();
  const e = dossier(dossier(root, '20_ELEVAGES'), `${code}_${nom}`);
  EXPLOITATION.forEach((n) => dossier(e, n));
  ecrireIndex(root);
  Logger.log('Exploitation prête : ' + e.getUrl());
}

/** Règles affichées dans 00_LISEZ-MOI. */
function ecrireLisezMoi(root) {
  const lm = dossier(root, '00_LISEZ-MOI');
  if (lm.getFilesByName('Règles du Drive').hasNext()) return;
  const doc = DocumentApp.create('Règles du Drive');
  const b = doc.getBody();
  b.appendParagraph('Règles du Drive de la clinique').setHeading(DocumentApp.ParagraphHeading.HEADING1);
  [
    'Tout fichier nouveau arrive dans 01_A_CLASSER ; ce dossier est vidé chaque soir.',
    'Nom de fichier : AAAA-MM-JJ_CODE_Nom_type (ex. 2026-12-17_PAT-0042_Rex_echo-abdominale.pdf).',
    'CODE = code Cliva : PAT- (animal), CLI- (client), EXP- (exploitation).',
    'Plusieurs pages = un seul PDF.',
    'Copier le lien du fichier (Partager › Copier le lien, accès Restreint) et le coller dans Cliva.',
    'Jamais « Tous les utilisateurs disposant du lien » sur un document médical ou financier.',
    'Au propriétaire, on envoie le PDF, jamais le lien du Drive.',
  ].forEach((t) => b.appendListItem(t));
  doc.saveAndClose();
  DriveApp.getFileById(doc.getId()).moveTo(lm);
}

/** Feuille « Index des dossiers » : chemin et lien de chaque dossier, pour retrouver ou coller un lien vite. */
function ecrireIndex(root) {
  const lm = dossier(root, '00_LISEZ-MOI');
  const it = lm.getFilesByName('Index des dossiers');
  let ss;
  if (it.hasNext()) {
    ss = SpreadsheetApp.open(it.next());
  } else {
    ss = SpreadsheetApp.create('Index des dossiers');
    DriveApp.getFileById(ss.getId()).moveTo(lm);
  }
  const rows = [['Dossier', 'Lien']];
  const parcourir = (f, chemin, prof) => {
    rows.push([chemin, f.getUrl()]);
    if (prof >= 3) return; // pas les dossiers de mois
    const enfants = [];
    const sub = f.getFolders();
    while (sub.hasNext()) enfants.push(sub.next());
    enfants.sort((a, b) => a.getName().localeCompare(b.getName()));
    enfants.forEach((c) => parcourir(c, chemin + ' / ' + c.getName(), prof + 1));
  };
  parcourir(root, RACINE, 0);
  const sh = ss.getSheets()[0];
  sh.clear();
  sh.getRange(1, 1, rows.length, 2).setValues(rows);
  sh.getRange(1, 1, 1, 2).setFontWeight('bold');
  sh.setFrozenRows(1);
  sh.autoResizeColumn(1);
}
