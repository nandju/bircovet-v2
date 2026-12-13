/**
 * Élimination des molécules et vigilance foie / reins, index thérapeutique.
 *
 * Données rédigées pour Cliva à partir des propriétés pharmacologiques usuelles des molécules vétérinaires :
 * À VALIDER par le vétérinaire responsable, et à vérifier dans le RCP (notice) du produit utilisé.
 * Elles servent à ALERTER, jamais à interdire : le prescripteur garde le dernier mot.
 */
import { normalize } from "../format";
import { systemExamSummary } from "../systemExam";
import type { DemoDB } from "../types";

export type Elimination = "renale" | "hepatique" | "mixte" | "biliaire" | "locale";
export type TherapeuticIndex = "etroit" | "moyen" | "large";

export interface OrganMeta {
  /** Mots qui reconnaissent la molécule (nom, DCI) sans accents. */
  words: string[];
  label: string;
  elimination: Elimination;
  nephrotoxic?: boolean;
  hepatotoxic?: boolean;
  ti?: TherapeuticIndex;
  /** Conduite à tenir chez un insuffisant rénal / hépatique. */
  renal?: string;
  hepatic?: string;
  /** Alternatives à envisager (même usage), selon l'organe atteint. */
  altRenal?: string;
  altHepatic?: string;
}

export const ELIM_LABEL: Record<Elimination, string> = { renale: "rénale (urines)", hepatique: "hépatique (métabolisme par le foie)", mixte: "mixte (foie et reins)", biliaire: "biliaire (selles)", locale: "locale, peu ou pas absorbée" };
export const TI_LABEL: Record<TherapeuticIndex, string> = { etroit: "étroit : peu d'écart entre dose utile et dose toxique, respecter strictement la dose", moyen: "moyen", large: "large" };

const AINS_ALT_R = "Antalgique opioïde (buprénorphine, méthadone, butorphanol) ; si un AINS est indispensable : animal bien hydraté, dose minimale, durée courte, contrôle de la créatinine.";

export const ORGAN_META: OrganMeta[] = [
  // Antibiotiques
  { words: ["gentamicine", "amikacine", "neomycine", "streptomycine", "tobramycine", "kanamycine", "apramycine"], label: "Aminosides", elimination: "renale", nephrotoxic: true, ti: "etroit", renal: "Néphrotoxiques et éliminés par le rein : à éviter ; sinon une injection par jour, durée courte, hydratation et suivi de la créatinine.", altRenal: "Bêta-lactamine (amoxicilline, céfalexine) ou fluoroquinolone à dose adaptée, selon l'antibiogramme." },
  { words: ["amoxicilline", "ampicilline", "penicilline", "cloxacilline", "cefalexine", "cefazoline", "cefadroxil", "cefpodoxime", "cefovecine", "ceftiofur", "cefquinome", "ceftazidime"], label: "Bêta-lactamines", elimination: "renale", ti: "large", renal: "Bien tolérées ; en insuffisance rénale sévère, espacer les prises ou réduire la dose." },
  { words: ["ceftriaxone"], label: "Ceftriaxone", elimination: "mixte", ti: "large", renal: "Élimination aussi biliaire : peu d'adaptation en insuffisance rénale seule." },
  { words: ["enrofloxacine", "ciprofloxacine", "marbofloxacine", "orbifloxacine", "pradofloxacine", "danofloxacine", "difloxacine"], label: "Fluoroquinolones", elimination: "mixte", ti: "moyen", renal: "Réduire la dose ou espacer en insuffisance rénale (risque neurologique ; rétine chez le chat avec l'enrofloxacine).", hepatic: "Métabolisme hépatique partiel (enrofloxacine) : prudence en insuffisance hépatique sévère." },
  { words: ["doxycycline"], label: "Doxycycline", elimination: "biliaire", ti: "large", renal: "Éliminée surtout par les selles : la tétracycline de choix en insuffisance rénale.", hepatic: "Prudence en insuffisance hépatique." },
  { words: ["oxytetracycline", "tetracycline", "chlortetracycline"], label: "Tétracyclines (hors doxycycline)", elimination: "renale", nephrotoxic: true, ti: "moyen", renal: "Éliminées par le rein et toxiques pour lui à forte dose : préférer la doxycycline.", altRenal: "Doxycycline." },
  { words: ["sulfamide", "sulfadiazine", "sulfamethoxazole", "sulfadimidine", "trimethoprime"], label: "Triméthoprime-sulfamides", elimination: "renale", nephrotoxic: true, hepatotoxic: true, ti: "moyen", renal: "Risque de cristaux urinaires : à éviter en insuffisance rénale ou chez l'animal déshydraté.", hepatic: "Hépatites idiosyncrasiques décrites chez le chien : à éviter en cas d'atteinte du foie.", altRenal: "Bêta-lactamine ou doxycycline selon l'infection.", altHepatic: "Bêta-lactamine." },
  { words: ["metronidazole", "ornidazole"], label: "Métronidazole", elimination: "hepatique", ti: "moyen", hepatic: "Accumulation en insuffisance hépatique (troubles neurologiques) : réduire la dose de moitié environ ou choisir une autre molécule.", altHepatic: "Amoxicilline-acide clavulanique selon l'indication." },
  { words: ["clindamycine", "lincomycine"], label: "Lincosamides", elimination: "hepatique", ti: "moyen", hepatic: "Métabolisme hépatique : réduire la dose en insuffisance hépatique sévère." },
  { words: ["chloramphenicol"], label: "Chloramphénicol", elimination: "hepatique", hepatotoxic: true, ti: "etroit", hepatic: "À éviter en insuffisance hépatique." },
  { words: ["florfenicol"], label: "Florfénicol", elimination: "renale", ti: "moyen" },
  { words: ["tylosine", "erythromycine", "azithromycine", "tulathromycine", "tilmicosine", "spiramycine"], label: "Macrolides", elimination: "biliaire", ti: "moyen", hepatic: "Élimination biliaire : prudence en insuffisance hépatique. Tilmicosine : toxique pour le cœur, ne jamais injecter chez le cheval, la chèvre ou le porc." },
  // Anti-inflammatoires et antalgiques
  { words: ["meloxicam", "carprofene", "robenacoxib", "ketoprofene", "flunixine", "firocoxib", "cimicoxib", "mavacoxib", "celecoxib", "nimesulide", "tolfenamique", "acide acetylsalicylique", "aspirine"], label: "AINS", elimination: "hepatique", nephrotoxic: true, ti: "moyen", renal: "Réduisent le débit sanguin du rein : à éviter en insuffisance rénale, déshydratation ou hypotension.", hepatic: "Métabolisme hépatique ; carprofène : hépatites idiosyncrasiques chez le chien. À éviter en insuffisance hépatique.", altRenal: AINS_ALT_R, altHepatic: "Antalgique opioïde (buprénorphine, méthadone) à dose réduite ; gabapentine." },
  { words: ["phenylbutazone"], label: "Phénylbutazone", elimination: "hepatique", nephrotoxic: true, hepatotoxic: true, ti: "etroit", renal: "Très néphrotoxique à forte dose : à éviter.", hepatic: "À éviter.", altRenal: AINS_ALT_R },
  { words: ["metamizole", "dipyrone"], label: "Métamizole", elimination: "mixte", ti: "moyen", renal: "Métabolites éliminés par le rein : réduire la dose." },
  { words: ["paracetamol", "acetaminophene"], label: "Paracétamol", elimination: "hepatique", hepatotoxic: true, ti: "etroit", hepatic: "Hépatotoxique : à éviter en insuffisance hépatique. Mortel chez le chat.", altHepatic: "Opioïde (buprénorphine) à dose réduite." },
  { words: ["gabapentine"], label: "Gabapentine", elimination: "renale", ti: "large", renal: "Éliminée en grande partie par le rein : espacer les prises ou réduire la dose (sédation prolongée)." },
  { words: ["tramadol"], label: "Tramadol", elimination: "mixte", ti: "moyen", renal: "Métabolites éliminés par le rein : espacer les prises.", hepatic: "Métabolisé par le foie : réduire la dose." },
  { words: ["morphine", "methadone", "buprenorphine", "butorphanol", "fentanyl"], label: "Opioïdes", elimination: "hepatique", ti: "moyen", hepatic: "Métabolisme hépatique : réduire la dose et augmenter l'intervalle en insuffisance hépatique ; surveiller la sédation." },
  { words: ["prednisolone", "prednisone", "dexamethasone", "methylprednisolone", "hydrocortisone", "triamcinolone", "betamethasone"], label: "Corticoïdes", elimination: "hepatique", hepatotoxic: true, ti: "large", hepatic: "Chez le chien, les corticoïdes provoquent une hépatopathie (hausse des PAL) : interpréter le bilan en conséquence ; prednisone à éviter en insuffisance hépatique (préférer la prednisolone).", renal: "Augmentent la perte de protéines et l'urée : prudence en maladie rénale protéinurique." },
  // Anesthésie, sédation
  { words: ["ketamine"], label: "Kétamine", elimination: "mixte", ti: "moyen", renal: "Chez le chat, éliminée inchangée par le rein : sédation prolongée en insuffisance rénale.", hepatic: "Métabolisée par le foie chez le chien : réduire la dose." },
  { words: ["propofol"], label: "Propofol", elimination: "hepatique", ti: "moyen", hepatic: "Métabolisme aussi hors du foie : utilisable avec prudence, dose titrée." },
  { words: ["alfaxalone"], label: "Alfaxalone", elimination: "hepatique", ti: "moyen", hepatic: "Réveil plus long en insuffisance hépatique." },
  { words: ["diazepam", "midazolam"], label: "Benzodiazépines", elimination: "hepatique", ti: "large", hepatic: "Accumulation en insuffisance hépatique (risque d'encéphalose) : réduire la dose. Diazépam oral : hépatite aiguë décrite chez le chat." },
  { words: ["acepromazine"], label: "Acépromazine", elimination: "hepatique", ti: "moyen", hepatic: "Effet prolongé en insuffisance hépatique : réduire la dose ou éviter.", renal: "Hypotension : prudence chez l'animal déshydraté ou insuffisant rénal." },
  { words: ["xylazine", "medetomidine", "dexmedetomidine", "romifidine", "detomidine"], label: "Alpha-2 agonistes", elimination: "hepatique", ti: "moyen", hepatic: "Métabolisme hépatique : réduire la dose ; antagoniste prêt (atipamézole)." },
  { words: ["lidocaine"], label: "Lidocaïne", elimination: "hepatique", ti: "etroit", hepatic: "Accumulation en insuffisance hépatique (convulsions) : réduire le débit. Chat très sensible." },
  { words: ["thiopental"], label: "Thiopental", elimination: "hepatique", ti: "etroit", hepatic: "À éviter en insuffisance hépatique." },
  // Neurologie
  { words: ["phenobarbital"], label: "Phénobarbital", elimination: "hepatique", hepatotoxic: true, ti: "etroit", hepatic: "Hépatotoxique en traitement long : à éviter en insuffisance hépatique ; doser le phénobarbital et suivre le bilan hépatique.", altHepatic: "Lévétiracétam (élimination rénale)." },
  { words: ["levetiracetam"], label: "Lévétiracétam", elimination: "renale", ti: "large", renal: "Éliminé par le rein : réduire la dose en insuffisance rénale." },
  { words: ["bromure de potassium"], label: "Bromure de potassium", elimination: "renale", ti: "etroit", renal: "Accumulation en insuffisance rénale : réduire la dose et doser le bromure." },
  // Cardio, rein
  { words: ["furosemide", "torasemide"], label: "Diurétiques de l'anse", elimination: "renale", ti: "moyen", renal: "Agit sur le rein : déshydratation et baisse du potassium ; surveiller créatinine et kaliémie. Inefficace si le rein ne filtre plus." },
  { words: ["spironolactone"], label: "Spironolactone", elimination: "hepatique", ti: "large", renal: "Risque d'excès de potassium en insuffisance rénale." },
  { words: ["benazepril"], label: "Bénazépril", elimination: "mixte", ti: "large", renal: "Élimination biliaire et rénale : l'IECA le plus adapté à l'insuffisance rénale ; contrôler la créatinine après la mise en route." },
  { words: ["enalapril", "ramipril", "imidapril"], label: "IECA à élimination rénale", elimination: "renale", ti: "large", renal: "Réduire la dose en insuffisance rénale ; contrôler la créatinine.", altRenal: "Bénazépril (élimination mixte)." },
  { words: ["digoxine"], label: "Digoxine", elimination: "renale", ti: "etroit", renal: "Index étroit et élimination rénale : réduire nettement la dose, doser la digoxinémie." },
  { words: ["pimobendane"], label: "Pimobendane", elimination: "hepatique", ti: "large", hepatic: "Métabolisme hépatique : prudence en insuffisance hépatique sévère." },
  { words: ["amlodipine"], label: "Amlodipine", elimination: "hepatique", ti: "large", hepatic: "Réduire la dose en insuffisance hépatique." },
  { words: ["theophylline"], label: "Théophylline", elimination: "hepatique", ti: "etroit", hepatic: "Accumulation en insuffisance hépatique : réduire la dose." },
  { words: ["mannitol"], label: "Mannitol", elimination: "renale", ti: "moyen", renal: "Contre-indiqué si l'animal n'urine plus (anurie) ; surveiller la diurèse." },
  // Antiparasitaires
  { words: ["ivermectine", "doramectine", "moxidectine", "milbemycine", "selamectine", "eprinomectine", "abamectine"], label: "Lactones macrocycliques", elimination: "biliaire", ti: "large", hepatic: "Élimination biliaire : prudence en insuffisance hépatique. Index ÉTROIT chez les races sensibles (Colley, Berger australien… gène MDR1)." },
  { words: ["albendazole"], label: "Albendazole", elimination: "hepatique", hepatotoxic: true, ti: "moyen", hepatic: "À éviter en insuffisance hépatique (toxicité médullaire décrite chez le chien et le chat).", altHepatic: "Fenbendazole ou pyrantel selon le parasite." },
  { words: ["fenbendazole", "febantel", "oxfendazole", "mebendazole"], label: "Benzimidazolés", elimination: "hepatique", ti: "large" },
  { words: ["praziquantel"], label: "Praziquantel", elimination: "hepatique", ti: "large" },
  { words: ["pyrantel"], label: "Pyrantel", elimination: "locale", ti: "large" },
  { words: ["levamisole"], label: "Lévamisole", elimination: "hepatique", ti: "etroit", hepatic: "Prudence en insuffisance hépatique ; index étroit." },
  { words: ["closantel"], label: "Closantel", elimination: "biliaire", ti: "etroit", hepatic: "Index étroit (cécité au surdosage) : peser l'animal." },
  { words: ["imidocarbe"], label: "Imidocarbe", elimination: "mixte", nephrotoxic: true, hepatotoxic: true, ti: "etroit", renal: "Toxique pour le rein et le foie à dose élevée : à éviter si atteinte, sinon dose stricte.", hepatic: "Voir rein." },
  { words: ["diminazene"], label: "Diminazène", elimination: "mixte", ti: "etroit", hepatic: "Index étroit (troubles nerveux chez le chien) : ne pas répéter trop tôt." },
  { words: ["isometamidium"], label: "Isométamidium", elimination: "hepatique", ti: "etroit" },
  { words: ["amitraz"], label: "Amitraze", elimination: "hepatique", ti: "moyen", hepatic: "Sédation prolongée : antagoniste (atipamézole) disponible." },
  { words: ["fipronil"], label: "Fipronil", elimination: "locale", ti: "large" },
  { words: ["permethrine", "deltamethrine", "cypermethrine", "flumethrine"], label: "Pyréthrinoïdes", elimination: "locale", ti: "moyen", hepatic: "Mortels pour le chat (perméthrine)." },
  { words: ["fluralaner", "afoxolaner", "sarolaner", "lotilaner"], label: "Isoxazolines", elimination: "biliaire", ti: "large" },
  // Antifongiques
  { words: ["ketoconazole", "itraconazole"], label: "Azolés", elimination: "hepatique", hepatotoxic: true, ti: "moyen", hepatic: "Hépatotoxiques : à éviter en insuffisance hépatique ; bilan hépatique sur traitement long.", altHepatic: "Traitement local (miconazole, chlorhexidine) quand c'est possible ; terbinafine avec prudence." },
  { words: ["fluconazole"], label: "Fluconazole", elimination: "renale", ti: "large", renal: "Éliminé par le rein : réduire la dose en insuffisance rénale." },
  { words: ["terbinafine"], label: "Terbinafine", elimination: "hepatique", ti: "large", hepatic: "Réduire la dose en insuffisance hépatique." },
  { words: ["griseofulvine"], label: "Griséofulvine", elimination: "hepatique", hepatotoxic: true, ti: "moyen", hepatic: "À éviter en insuffisance hépatique ; tératogène (pas chez la femelle gestante)." },
  // Digestif
  { words: ["omeprazole", "pantoprazole", "esomeprazole"], label: "IPP", elimination: "hepatique", ti: "large", hepatic: "Réduire la dose en insuffisance hépatique sévère." },
  { words: ["famotidine", "ranitidine"], label: "Anti-H2", elimination: "renale", ti: "large", renal: "Réduire la dose de moitié en insuffisance rénale." },
  { words: ["metoclopramide"], label: "Métoclopramide", elimination: "renale", ti: "moyen", renal: "Réduire la dose de moitié en insuffisance rénale (effets nerveux)." },
  { words: ["maropitant"], label: "Maropitant", elimination: "hepatique", ti: "large", hepatic: "Métabolisme hépatique : prudence en insuffisance hépatique." },
  { words: ["ondansetron"], label: "Ondansétron", elimination: "hepatique", ti: "large", hepatic: "Réduire la dose en insuffisance hépatique." },
  { words: ["sucralfate"], label: "Sucralfate", elimination: "locale", ti: "large", renal: "Peu absorbé, mais apporte de l'aluminium : prudence en insuffisance rénale chronique." },
  { words: ["lactulose", "paraffine", "diosmectite", "smectite", "kaolin", "charbon"], label: "Agents digestifs locaux", elimination: "locale", ti: "large" },
  { words: ["loperamide"], label: "Lopéramide", elimination: "hepatique", ti: "moyen", hepatic: "Contre-indiqué chez les races MDR1 ; prudence en insuffisance hépatique." },
  // Autres
  { words: ["ciclosporine"], label: "Ciclosporine", elimination: "hepatique", nephrotoxic: true, ti: "moyen", hepatic: "Métabolisme hépatique : réduire la dose.", renal: "Néphrotoxicité décrite : contrôler la créatinine." },
  { words: ["methimazole", "thiamazole"], label: "Méthimazole", elimination: "hepatique", hepatotoxic: true, ti: "moyen", hepatic: "Hépatotoxicité possible : bilan hépatique de contrôle.", renal: "Le traitement de l'hyperthyroïdie peut révéler une insuffisance rénale : créatinine à surveiller." },
  { words: ["allopurinol"], label: "Allopurinol", elimination: "renale", ti: "moyen", renal: "Réduire la dose en insuffisance rénale." },
  { words: ["gluconate de calcium", "borogluconate"], label: "Calcium injectable", elimination: "renale", ti: "etroit", renal: "Injection IV lente sous contrôle du cœur (bradycardie, arythmie)." },
];

/** Méta-données d'un produit ou d'une molécule d'après son nom et son principe actif. */
export function organMetaFor(text: string): OrganMeta[] {
  const t = ` ${normalize(text)} `;
  return ORGAN_META.filter((m) => m.words.some((w) => t.includes(w)));
}

/* ───── État du patient ───── */

const RENAL = ["insuffisance renale", "maladie renale", "nephropath", "azotemi", "uremi", "creatinine elev", "creatinine augment", "uree elev", "uree augment", "proteinurie", "glomerulo", "pyelonephrit", "anurie", "oligurie", "irc ", "ira ", "polyuro-polydipsie"];
const HEPATIC = ["insuffisance hepatique", "hepatopath", "hepatite", "cirrhose", "ictere", "icteri", "shunt porto", "cholangi", "cholestase", "alat elev", "pal elev", "lipidose hepatique", "encephalose", "encephalopathie hepatique", "hepatomegalie"];

export interface OrganStatus {
  renal: string[];
  hepatic: string[];
}

/** Atteinte du rein ou du foie relevée dans le dossier (alertes, consultations des 6 derniers mois). */
export function patientOrganStatus(db: DemoDB, patientId: string | undefined, today: string, extraText?: string): OrganStatus {
  const out: OrganStatus = { renal: [], hepatic: [] };
  if (extraText) {
    const t = ` ${normalize(extraText)} `;
    if (RENAL.some((w) => t.includes(w))) out.renal.push("consultation en cours");
    if (HEPATIC.some((w) => t.includes(w))) out.hepatic.push("consultation en cours");
  }
  if (!patientId) return out;
  const p = db.patients.find((x) => x.id === patientId);
  if (!p) return out;
  const since = new Date(Date.parse(`${today.slice(0, 10)}T00:00:00Z`) - 180 * 86_400_000).toISOString().slice(0, 10);
  const sources: { text: string; where: string }[] = [
    ...p.alerts.map((a) => ({ text: a, where: "alerte du dossier" })),
    ...db.consultations
      .filter((c) => c.patientId === patientId && c.date.slice(0, 10) >= since)
      .map((c) => ({ text: [c.diagnosis, c.hypotheses, c.exam, c.observations, systemExamSummary(c.systemExam, p.species), ...(c.examRequests ?? []).map((r) => r.result ?? "")].join(" "), where: `consultation du ${c.date.slice(0, 10).split("-").reverse().join("/")}` })),
  ];
  for (const s of sources) {
    const t = ` ${normalize(s.text)} `;
    const r = RENAL.find((w) => t.includes(w));
    const h = HEPATIC.find((w) => t.includes(w));
    if (r && !out.renal.includes(s.where)) out.renal.push(s.where);
    if (h && !out.hepatic.includes(s.where)) out.hepatic.push(s.where);
  }
  return out;
}
