/**
 * Grilles d'autopsie par famille d'espèce, organe par organe : « Normal » ou lésions cochées.
 * Rédigées pour Cliva à partir des rubriques classiques de l'examen nécropsique : À VALIDER par le vétérinaire responsable.
 */
import { speciesFamily, withoutCrop, type ExamSystem, type SpeciesFamily } from "./systemExam";
import type { SystemExamEntry } from "./types";

const L = ["Congestion", "Pétéchies", "Ecchymoses", "Nécrose", "Œdème", "Abcès", "Fibrine", "Hypertrophie", "Atrophie", "Décoloration", "Masse ou tumeur", "Parasites"];
const o = (key: string, label: string, extra: string[] = [], look?: string): ExamSystem => ({ key, label, look, chips: [...extra, ...L] });

const EXTERNAL = o("externe", "Examen externe", ["Cachexie", "Déshydratation", "Ictère", "Muqueuses pâles", "Écoulements des orifices", "Plaies ou traumatismes", "Ectoparasites", "Ballonnement post-mortem"], "État corporel, muqueuses, orifices, peau, rigidité");
const SUBCUT = o("souscutane", "Tissu sous-cutané et muscles", ["Hémorragies sous-cutanées", "Œdème gélatineux", "Muscles pâles", "Crépitation gazeuse"]);
const THORAX = o("thorax", "Cavité thoracique", ["Épanchement clair", "Épanchement sanguin", "Épanchement purulent", "Adhérences"]);
const LUNGS = o("poumons", "Poumons", ["Pneumonie (zones consolidées)", "Emphysème", "Mousse dans les bronches", "Corps étranger"]);
const TRACHEA = o("trachee", "Trachée et larynx", ["Mousse", "Mucus", "Sang", "Corps étranger"]);
const HEART = o("coeur", "Cœur et péricarde", ["Péricardite", "Épanchement péricardique", "Dilatation", "Valves épaissies", "Caillots"]);
const ABDO = o("abdomen", "Cavité abdominale", ["Épanchement", "Péritonite", "Adhérences", "Torsion", "Hernie"]);
const LIVER = o("foie", "Foie et vésicule biliaire", ["Hépatomégalie", "Foie friable", "Foie jaune (stéatose)", "Foyers blancs", "Douves", "Vésicule distendue"]);
const SPLEEN = o("rate", "Rate", ["Splénomégalie", "Infarctus"]);
const KIDNEYS = o("reins", "Reins", ["Reins pâles", "Kystes", "Calculs", "Pétéchies corticales"]);
const BLADDER = o("vessie", "Vessie et voies urinaires", ["Calculs", "Cystite", "Rupture", "Urine sanglante"]);
const GENITAL = o("genital", "Appareil génital", ["Métrite", "Pyomètre", "Fœtus", "Rétention placentaire", "Orchite"]);
const NODES = o("ganglions", "Nœuds lymphatiques", ["Hypertrophiés", "Hémorragiques", "Caséeux"]);
const BRAIN = o("encephale", "Encéphale et méninges", ["Congestion des méninges", "Hémorragie", "Pus"], "Si signes nerveux");
const JOINTS = o("articulations", "Os et articulations", ["Arthrite", "Fracture", "Pus articulaire"]);

const MAMMAL_GUT = [
  o("estomac", "Estomac", ["Ulcères", "Corps étranger", "Contenu anormal", "Dilatation-torsion", "Vide"]),
  o("intestins", "Intestins", ["Entérite", "Contenu hémorragique", "Invagination", "Obstruction", "Vers"]),
];

const GRIDS: Record<SpeciesFamily, ExamSystem[]> = {
  carnivore: [EXTERNAL, SUBCUT, THORAX, TRACHEA, LUNGS, HEART, ABDO, ...MAMMAL_GUT, LIVER, SPLEEN, o("pancreas", "Pancréas", ["Pancréatite"]), KIDNEYS, BLADDER, GENITAL, NODES, BRAIN, JOINTS],
  nac: [EXTERNAL, o("dents", "Dents", ["Malocclusion", "Abcès dentaire"]), THORAX, LUNGS, HEART, ABDO, o("estomac", "Estomac", ["Trichobézoard", "Contenu sec", "Dilatation"]), o("caecum", "Cæcum et intestins", ["Entérite", "Météorisme", "Contenu sec"]), LIVER, KIDNEYS, BLADDER, GENITAL],
  equide: [EXTERNAL, SUBCUT, THORAX, TRACHEA, LUNGS, HEART, ABDO, o("estomac", "Estomac", ["Ulcères", "Rupture", "Gastérophiles (larves)"]), o("intestingrele", "Intestin grêle", ["Volvulus", "Incarcération", "Entérite"]), o("caecum", "Cæcum et gros côlon", ["Déplacement ou torsion", "Impaction", "Sable", "Strongles", "Rupture"]), LIVER, SPLEEN, KIDNEYS, BLADDER, GENITAL, NODES, BRAIN, o("pieds", "Pieds", ["Rotation de la phalange (fourbure)", "Abcès"]), JOINTS],
  ruminant: [EXTERNAL, SUBCUT, THORAX, TRACHEA, LUNGS, HEART, ABDO,
    o("rumen", "Rumen et réseau", ["Météorisation", "Contenu acide ou pâteux", "Corps étranger (réseau)", "Réticulo-péritonite", "Muqueuse qui se détache"]),
    o("feuillet", "Feuillet", ["Contenu sec", "Impaction"]),
    o("caillette", "Caillette", ["Ulcères", "Déplacement", "Hémonchus (vers rouges)"]),
    o("intestins", "Intestins", ["Entérite", "Contenu hémorragique", "Vers", "Coccidiose (points blancs)"]),
    LIVER, SPLEEN, KIDNEYS, BLADDER, GENITAL, o("mamelle", "Mamelle", ["Mammite", "Abcès"]), NODES, BRAIN, JOINTS],
  porcin: [EXTERNAL, SUBCUT, THORAX, TRACHEA, LUNGS, HEART, ABDO, ...MAMMAL_GUT, LIVER, SPLEEN, KIDNEYS, BLADDER, GENITAL, NODES, BRAIN, JOINTS],
  oiseau: [
    o("externe", "Examen externe", ["Maigre (bréchet saillant)", "Plumes souillées", "Cloaque souillé", "Lésions de la crête", "Croûtes (variole)", "Pattes : pododermatite", "Ectoparasites"], "Plumage, cloaque, pattes, tête"),
    o("tete", "Tête, sinus, cavité buccale", ["Sinusite", "Plaques diphtériques", "Mucus"]),
    o("trachee", "Trachée et larynx", ["Mucus", "Bouchons caséeux", "Hémorragies trachéales"]),
    o("sacs", "Sacs aériens", ["Sacs opaques", "Fibrine", "Mycose (plaques)"]),
    o("poumons", "Poumons", ["Pneumonie", "Nodules (aspergillose)"]),
    o("coeur", "Cœur et péricarde", ["Péricardite fibrineuse", "Hydropéricarde", "Pétéchies sur la graisse"]),
    o("jabot", "Jabot (absent chez les ratites)", ["Contenu aigre", "Muguet (plaques blanches)", "Impaction"]),
    o("proventricule", "Proventricule (ventricule succenturié)", ["Hémorragies des papilles", "Dilatation"]),
    o("gesier", "Gésier", ["Érosion de la cuticule", "Corps étrangers", "Impaction (ratites)"]),
    o("intestins", "Intestins", ["Entérite", "Contenu hémorragique", "Ballonnement", "Vers"]),
    o("caeca", "Cæcums", ["Contenu sanglant (coccidiose)", "Noyaux caséeux"]),
    o("foie", "Foie", ["Foyers blancs", "Hépatomégalie", "Foie friable", "Hémorragies"]),
    o("rate", "Rate", ["Splénomégalie", "Marbrures"]),
    o("bourse", "Bourse de Fabricius (jeunes)", ["Hypertrophiée", "Hémorragique", "Atrophiée", "Contenu caséeux"]),
    o("reins", "Reins et uretères", ["Dépôts d'urates", "Reins hypertrophiés"]),
    o("ovaire", "Ovaire et oviducte", ["Péritonite de ponte", "Ovules déformés", "Salpingite"]),
    o("nerfs", "Nerfs et encéphale", ["Nerfs sciatiques épaissis", "Hémorragies cérébrales"]),
    o("articulations", "Articulations et os", ["Arthrite", "Os mous", "Déformations"]),
  ],
};

export function necropsyOrgans(species?: string): ExamSystem[] {
  return withoutCrop(GRIDS[speciesFamily(species)], species);
}

export function necropsySummary(findings: SystemExamEntry[], species?: string): string {
  const org = necropsyOrgans(species);
  const label = (k: string) => org.find((s) => s.key === k)?.label ?? k;
  const ab = findings.filter((e) => !e.normal && (e.chips.length || e.note?.trim())).map((e) => `${label(e.key)} : ${[...e.chips, e.note?.trim()].filter(Boolean).join(", ")}`);
  const ok = findings.filter((e) => e.normal).map((e) => label(e.key));
  return [...ab, ok.length ? `Sans lésion visible : ${ok.join(", ")}` : ""].filter(Boolean).join("\n");
}

export const REQUESTED_BY: Record<string, string> = { proprietaire: "Le propriétaire", veterinaire: "Le vétérinaire", eleveur: "L'éleveur", autre: "Autre" };
export const CONSERVATION: Record<string, string> = { frais: "Cadavre frais", refrigere: "Réfrigéré", congele: "Congelé", debut_putrefaction: "Début de putréfaction", putrefie: "Putréfié" };

/** Toutes les photos d'une autopsie, légendées avec l'organe (pour le compte rendu et le téléchargement). */
export function necropsyPhotos(n: { species: string; findings: SystemExamEntry[]; photos?: { id: string; dataUrl: string; caption?: string; at: string }[] }) {
  const org = necropsyOrgans(n.species);
  const lesions = n.findings.flatMap((f) => (f.photos ?? []).map((p) => ({ ...p, caption: [org.find((s) => s.key === f.key)?.label ?? f.key, p.caption?.trim() || f.chips.join(", ")].filter(Boolean).join(" : ") })));
  return [...lesions, ...(n.photos ?? [])];
}
