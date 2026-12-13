/**
 * Conseils d'utilisation pendant la rédaction d'une ordonnance : associations à éviter, délais à respecter
 * entre deux médicaments, précautions selon l'espèce, l'âge ou la race, et consignes à donner au propriétaire.
 *
 * Ce sont des repères de bonnes pratiques reconnus, volontairement prudents : le vétérinaire les vérifie avec
 * la notice du produit et son jugement clinique, puis choisit de les reporter ou non sur l'ordonnance.
 * Les molécules sont reconnues par mots-clés dans le nom du produit, le principe actif et la composition.
 */
import { normalize } from "./format";
import { ELIM_LABEL, organMetaFor, patientOrganStatus, type OrganStatus } from "./pharma/organs";
import type { DemoDB, Patient, Product } from "./types";

export type RxClass =
  | "cortico" | "ains" | "atb" | "tetracycline" | "fluoroquinolone" | "aminoside" | "betalactame" | "macrolide" | "phenicol"
  | "metronidazole" | "cation" | "sucralfate" | "adsorbant" | "probiotique" | "furosemide" | "ieca" | "lactone_macrocyclique"
  | "pyrethrinoide" | "paracetamol" | "antiepileptique" | "vaccin" | "vermifuge" | "vitamine" | "azole" | "ciclosporine"
  | "tramadol" | "serotoninergique" | "amitraze" | "loperamide" | "acepromazine";

const WORDS: Record<RxClass, string[]> = {
  cortico: ["prednisolone", "prednisone", "dexamethasone", "methylprednisolone", "betamethasone", "triamcinolone", "hydrocortisone", "corticoide", "cortico"],
  ains: ["meloxicam", "carprofen", "robenacoxib", "ketoprofen", "flunixin", "firocoxib", "cimicoxib", "mavacoxib", "tolfenam", "phenylbutazone", "acide acetylsalicylique", "aspirine", "grapiprant", "ains", "anti-inflammatoire non"],
  atb: ["antibiotique"],
  tetracycline: ["doxycycline", "oxytetracycline", "tetracycline", "chlortetracycline", "minocycline"],
  fluoroquinolone: ["enrofloxacine", "marbofloxacine", "pradofloxacine", "ciprofloxacine", "danofloxacine", "difloxacine", "orbifloxacine", "flumequine"],
  aminoside: ["gentamicine", "amikacine", "neomycine", "streptomycine", "dihydrostreptomycine", "kanamycine", "apramycine", "tobramycine"],
  betalactame: ["amoxicilline", "ampicilline", "penicilline", "benzylpenicilline", "cloxacilline", "cefalexine", "cefovecine", "ceftiofur", "cefquinome", "cefazoline", "cefpodoxime", "cefadroxil"],
  macrolide: ["spiramycine", "tylosine", "erythromycine", "azithromycine", "tilmicosine", "tulathromycine", "clindamycine", "lincomycine"],
  phenicol: ["florfenicol", "chloramphenicol", "thiamphenicol"],
  metronidazole: ["metronidazole", "ornidazole", "ronidazole"],
  cation: ["calcium", "magnesium", "fer ", "ferreux", "ferrique", "zinc", "aluminium", "oligo-element", "oligoelement", "mineral", "antiacide", "lait "],
  sucralfate: ["sucralfate"],
  adsorbant: ["smectite", "kaolin", "charbon", "montmorillonite", "diosmectite", "bentonite", "attapulgite"],
  probiotique: ["probiotique", "lactobacillus", "enterococcus faecium", "saccharomyces", "ferments lactiques", "bacillus subtilis"],
  furosemide: ["furosemide", "torasemide"],
  ieca: ["benazepril", "enalapril", "ramipril", "imidapril", "telmisartan"],
  lactone_macrocyclique: ["ivermectine", "doramectine", "moxidectine", "milbemycine", "selamectine", "eprinomectine", "abamectine"],
  pyrethrinoide: ["permethrine", "deltamethrine", "cypermethrine", "flumethrine", "cyfluthrine", "pyrethrinoide"],
  paracetamol: ["paracetamol", "acetaminophene"],
  antiepileptique: ["phenobarbital", "bromure de potassium", "imepitoine", "levetiracetam"],
  vaccin: ["vaccin"],
  vermifuge: ["praziquantel", "pyrantel", "fenbendazole", "febantel", "albendazole", "mebendazole", "oxfendazole", "levamisole", "niclosamide", "emodepside", "vermifuge", "anthelminthique"],
  vitamine: ["vitamine", "multivitamine", "complexe b", "b12", "cyanocobalamine", "oligovit", "fortifiant"],
  azole: ["ketoconazole", "itraconazole", "fluconazole"],
  ciclosporine: ["ciclosporine", "cyclosporine"],
  tramadol: ["tramadol"],
  serotoninergique: ["fluoxetine", "clomipramine", "selegiline", "amitriptyline", "trazodone"],
  amitraze: ["amitraze", "amitraz"],
  loperamide: ["loperamide"],
  acepromazine: ["acepromazine", "acepromazine"],
};

const ATB_SUB: RxClass[] = ["tetracycline", "fluoroquinolone", "aminoside", "betalactame", "macrolide", "phenicol", "metronidazole"];
const BACTERIOSTATIC: RxClass[] = ["tetracycline", "macrolide", "phenicol"];

export const CLASS_LABELS: Partial<Record<RxClass, string>> = {
  cortico: "corticoïde", ains: "anti-inflammatoire (AINS)", atb: "antibiotique", tetracycline: "tétracycline", fluoroquinolone: "fluoroquinolone",
  aminoside: "aminoside", betalactame: "bêta-lactamine", macrolide: "macrolide ou apparenté", phenicol: "phénicolé", metronidazole: "métronidazole",
  cation: "produit riche en minéraux (calcium, fer, zinc, magnésium…)", sucralfate: "sucralfate", adsorbant: "pansement digestif (smectite, kaolin, charbon)",
  probiotique: "probiotique", furosemide: "diurétique de l'anse", ieca: "IECA / sartan", vitamine: "vitamines", vermifuge: "vermifuge", vaccin: "vaccin",
};

/** Classes reconnues pour un produit (nom, principe actif, catégorie). */
export function classesOf(p: Pick<Product, "name"> & Partial<Pick<Product, "activeIngredient" | "category">>): RxClass[] {
  const t = ` ${normalize(`${p.name} ${p.activeIngredient ?? ""} ${p.category ?? ""}`)} `;
  const out = (Object.keys(WORDS) as RxClass[]).filter((k) => WORDS[k].some((w) => t.includes(normalize(w))));
  if (out.some((c) => ATB_SUB.includes(c)) && !out.includes("atb")) out.push("atb");
  // Un vermifuge à base de milbémycine est aussi une lactone macrocyclique ; une « vitamine » minérale est aussi un cation.
  return Array.from(new Set(out));
}

export interface RxAdviceItem {
  id: string;
  level: "danger" | "attention" | "conseil";
  title: string;
  /** Explication pour le vétérinaire. */
  text: string;
  /** Phrase prête à reporter sur l'ordonnance (pour le propriétaire), si utile. */
  note?: string;
  products: string[];
}

interface Med {
  name: string;
  classes: RxClass[];
  /** Médicament d'une ordonnance récente (et non de celle-ci). */
  recent?: string;
}

const MDR1_BREEDS = ["colley", "collie", "berger australien", "australian shepherd", "shetland", "sheltie", "border collie", "berger blanc suisse", "bobtail", "old english sheepdog", "whippet", "silken windhound", "mc nab", "berger allemand"];

const list = (ms: Med[]) => ms.map((m) => (m.recent ? `${m.name} (${m.recent})` : m.name));
const names = (ms: Med[]) => list(ms).join(", ");

export interface RxAdviceContext {
  products: (Pick<Product, "id" | "name"> & Partial<Pick<Product, "activeIngredient" | "category">>)[];
  patient?: Pick<Patient, "species" | "breed" | "birthDate"> | null;
  /** Médicaments des ordonnances récentes du même animal (jours écoulés). */
  recent?: { name: string; activeIngredient?: string; category?: string; daysAgo: number }[];
  today?: string;
  /** Atteinte du rein ou du foie relevée dans le dossier (d'où elle vient). */
  organ?: OrganStatus;
}

/** Conseils pour l'ensemble des médicaments prescrits (et ceux des 10 derniers jours pour l'animal). */
export function rxAdvice(ctx: RxAdviceContext): RxAdviceItem[] {
  const cur: Med[] = ctx.products.map((p) => ({ name: p.name, classes: classesOf(p) }));
  const rec: Med[] = (ctx.recent ?? []).map((r) => ({ name: r.name, classes: classesOf(r), recent: r.daysAgo <= 0 ? "aujourd'hui" : `il y a ${r.daysAgo} j` }));
  const all = [...cur, ...rec];
  const has = (c: RxClass, ms: Med[] = cur) => ms.filter((m) => m.classes.includes(c));
  const out: RxAdviceItem[] = [];
  const add = (x: Omit<RxAdviceItem, "products"> & { meds: Med[] }) => {
    if (!x.meds.length) return;
    out.push({ id: x.id, level: x.level, title: x.title, text: x.text, note: x.note, products: list(x.meds) });
  };
  if (!cur.length) return out;

  // --- Associations ---
  const cort = has("cortico"), ains = has("ains"), cortAll = has("cortico", all), ainsAll = has("ains", all);
  if ((cort.length && ainsAll.length) || (ains.length && cortAll.length)) {
    const meds = [...cortAll, ...ainsAll];
    const past = meds.some((m) => m.recent);
    add({ id: "cortico-ains", level: "danger", meds, title: "Corticoïde et AINS : association déconseillée",
      text: `${names(meds)}. Risque d'ulcère et de saignement digestif, et d'atteinte rénale. ${past ? "Un des deux a été donné récemment : " : ""}On attend souvent 5 à 7 jours entre l'arrêt de l'un et le début de l'autre (selon la molécule et la durée du traitement). Si l'association est inévitable, protéger l'estomac et surveiller.`,
      note: "Ne pas donner en même temps un autre anti-inflammatoire ou un corticoïde sans l'avis du vétérinaire. Arrêter et appeler en cas de vomissement, de selles noires ou de refus de manger." });
  }
  if (ainsAll.length > 1 && ains.length) add({ id: "ains-ains", level: "danger", meds: ainsAll, title: "Deux anti-inflammatoires (AINS)", text: `${names(ainsAll)}. Pas de deux AINS ensemble : le risque digestif et rénal s'additionne. Délai de relais souvent de quelques jours selon la molécule.`, note: "Ne pas associer d'autre anti-inflammatoire." });

  const tetra = has("tetracycline"), fq = has("fluoroquinolone"), cations = [...has("cation"), ...has("vitamine").filter((m) => m.classes.includes("cation"))];
  const adsorb = has("adsorbant"), sucral = has("sucralfate");
  if (tetra.length && (cations.length || adsorb.length)) add({ id: "tetra-cations", level: "attention", meds: [...tetra, ...cations, ...adsorb], title: "Tétracycline et minéraux ou pansement digestif", text: `${names([...tetra, ...cations, ...adsorb])}. Le calcium, le fer, le zinc, le magnésium, le lait et les pansements digestifs fixent la tétracycline et réduisent son absorption.`, note: `Donner ${tetra[0].name} au moins 2 à 3 heures avant ou après ${[...cations, ...adsorb].map((m) => m.name).join(", ")}, et pas avec du lait.` });
  if (fq.length && (cations.length || sucral.length || adsorb.length)) add({ id: "fq-cations", level: "attention", meds: [...fq, ...cations, ...sucral, ...adsorb], title: "Fluoroquinolone et minéraux, sucralfate ou pansement", text: `${names([...fq, ...cations, ...sucral, ...adsorb])}. Absorption de la fluoroquinolone fortement diminuée s'ils sont donnés ensemble.`, note: `Donner ${fq[0].name} au moins 2 heures avant ${[...cations, ...sucral, ...adsorb].map((m) => m.name).join(", ")}.` });
  const others = cur.filter((m) => !m.classes.includes("sucralfate") && !m.classes.includes("adsorbant") && !m.classes.includes("vaccin"));
  if ((sucral.length || adsorb.length) && others.length && !(tetra.length || fq.length)) add({ id: "pansement", level: "conseil", meds: [...sucral, ...adsorb, ...others], title: "Pansement digestif : espacer les autres médicaments", text: `${names([...sucral, ...adsorb])} tapisse le tube digestif et peut gêner l'absorption des autres comprimés et sirops.`, note: `Donner les autres médicaments 2 heures avant ${[...sucral, ...adsorb].map((m) => m.name).join(", ")}.` });
  const atb = has("atb"), probio = has("probiotique");
  if (atb.length && probio.length) add({ id: "probio-atb", level: "conseil", meds: [...atb, ...probio], title: "Probiotique et antibiotique : à distance", text: "L'antibiotique détruit une partie des ferments s'ils sont donnés ensemble.", note: `Donner ${probio[0].name} 2 à 3 heures après l'antibiotique, et le poursuivre quelques jours après la fin du traitement.` });
  const amino = has("aminoside", all).filter(() => has("aminoside").length || has("furosemide").length || ains.length);
  const furo = has("furosemide", all);
  if (amino.length && (furo.length || ainsAll.length)) add({ id: "amino-rein", level: "danger", meds: [...amino, ...furo, ...ainsAll], title: "Aminoside avec diurétique ou AINS : risque rénal", text: `${names([...amino, ...furo, ...ainsAll])}. Toxicité rénale et auditive augmentée. Éviter l'association ; sinon hydrater, raccourcir et surveiller la fonction rénale.` });
  const bstat = BACTERIOSTATIC.flatMap((c) => has(c)), bcide = has("betalactame");
  if (bstat.length && bcide.length) add({ id: "bstat-bcide", level: "attention", meds: [...bcide, ...bstat], title: "Antibiotique bactéricide et bactériostatique", text: `${names([...bcide, ...bstat])}. Une bêta-lactamine agit sur les bactéries qui se multiplient ; un bactériostatique les freine : l'association peut être moins efficace. À réserver aux cas justifiés.` });
  if (furo.length && cortAll.length && (has("furosemide").length || cort.length)) add({ id: "furo-cortico", level: "attention", meds: [...furo, ...cortAll], title: "Diurétique et corticoïde : potassium", text: "Les deux font baisser le potassium (faiblesse, troubles du rythme). Surveiller la kaliémie sur un traitement long." });
  const ieca = has("ieca", all);
  if (ieca.length && ainsAll.length && furo.length && (has("ieca").length || ains.length || has("furosemide").length)) add({ id: "triple", level: "danger", meds: [...ieca, ...ainsAll, ...furo], title: "IECA, AINS et diurétique ensemble", text: "Association connue pour provoquer une insuffisance rénale aiguë. Éviter, ou surveiller étroitement la fonction rénale." });
  const azole = has("azole", all), ciclo = has("ciclosporine", all);
  if (azole.length && ciclo.length) add({ id: "azole-ciclo", level: "attention", meds: [...azole, ...ciclo], title: "Azolé et ciclosporine", text: "Le kétoconazole et l'itraconazole augmentent nettement le taux de ciclosporine : adapter la dose de ciclosporine." });
  const tram = has("tramadol", all), sero = has("serotoninergique", all);
  if (tram.length && sero.length) add({ id: "serotonine", level: "danger", meds: [...tram, ...sero], title: "Tramadol et antidépresseur ou sélégiline", text: "Risque de syndrome sérotoninergique (agitation, tremblements, fièvre). Éviter l'association." });
  const vac = has("vaccin");
  if (vac.length && cortAll.length) add({ id: "vaccin-cortico", level: "attention", meds: [...vac, ...cortAll], title: "Vaccin et corticoïde", text: "Sous corticoïde à dose immunosuppressive, la réponse au vaccin peut être moins bonne. Si possible, vacciner après l'arrêt du traitement." });
  const verm = has("vermifuge", all);
  if (vac.length && verm.length) add({ id: "vaccin-vermifuge", level: "conseil", meds: [...vac, ...verm], title: "Vermifuger avant de vacciner", text: "Un animal bien déparasité répond mieux au vaccin : on vermifuge en général quelques jours à deux semaines avant.", note: "Vermifuger l'animal avant le prochain vaccin." });

  // --- Selon l'animal ---
  const sp = normalize(ctx.patient?.species ?? "");
  const cat = sp.startsWith("chat"), dog = sp.startsWith("chien");
  const ageMonths = ctx.patient?.birthDate ? (new Date(ctx.today ?? new Date().toISOString().slice(0, 10)).getTime() - new Date(ctx.patient.birthDate).getTime()) / (30.44 * 864e5) : undefined;
  if (cat && has("pyrethrinoide").length) add({ id: "chat-permethrine", level: "danger", meds: has("pyrethrinoide"), title: "Perméthrine et pyréthrinoïdes : toxiques pour le chat", text: "Tremblements et convulsions, même par contact avec un chien traité. Ne pas utiliser chez le chat sauf produit autorisé pour lui." });
  if (cat && has("paracetamol").length) add({ id: "chat-paracetamol", level: "danger", meds: has("paracetamol"), title: "Paracétamol : toxique pour le chat", text: "Contre-indiqué chez le chat, à toute dose." });
  if (cat && has("amitraze").length) add({ id: "chat-amitraze", level: "danger", meds: has("amitraze"), title: "Amitraze : déconseillé chez le chat", text: "Toxicité (sédation, bradycardie, hypothermie) ; utiliser une autre molécule." });
  if (cat && has("fluoroquinolone").some((m) => /enrofloxa/.test(normalize(m.name)))) add({ id: "chat-enro", level: "attention", meds: has("fluoroquinolone"), title: "Enrofloxacine chez le chat", text: "Au-delà de 5 mg/kg/jour, risque de lésions de la rétine (cécité). Respecter la dose ; préférer une autre fluoroquinolone si besoin." });
  if (cat && tetra.some((m) => /doxy/.test(normalize(m.name)))) add({ id: "chat-doxy", level: "attention", meds: tetra, title: "Doxycycline chez le chat : risque d'œsophagite", text: "Un comprimé qui reste dans l'œsophage peut provoquer un rétrécissement.", note: "Après le comprimé de doxycycline, donner un peu d'eau (seringue) ou un peu de nourriture." });
  if (cat && ainsAll.length && ains.length) add({ id: "chat-ains", level: "attention", meds: ains, title: "AINS chez le chat", text: "Le chat est sensible aux AINS (rein) : produit et dose autorisés pour l'espèce, animal bien hydraté, durée la plus courte." });
  if (ageMonths !== undefined && ageMonths < 12 && dog && fq.length) add({ id: "jeune-fq", level: "attention", meds: fq, title: "Fluoroquinolone chez un chien en croissance", text: "Risque d'atteinte du cartilage de croissance (jusqu'à 12 mois, 18 mois en grande race). À éviter sauf nécessité." });
  if (ageMonths !== undefined && ageMonths < 6 && tetra.length) add({ id: "jeune-tetra", level: "conseil", meds: tetra, title: "Tétracycline chez un jeune", text: "Coloration possible des dents en formation ; la doxycycline est la moins concernée." });
  const breed = normalize(ctx.patient?.breed ?? "");
  const mdr1 = dog && MDR1_BREEDS.some((b) => breed.includes(b));
  const mdrMeds = [...has("lactone_macrocyclique"), ...has("loperamide"), ...has("acepromazine")];
  if (mdr1 && mdrMeds.length) add({ id: "mdr1", level: "danger", meds: mdrMeds, title: "Race sensible (gène MDR1)", text: `${ctx.patient?.breed} : sensibilité possible à l'ivermectine et apparentées à forte dose, au lopéramide, et à l'acépromazine (réduire la dose). Préférer un produit et une dose autorisés pour ces races ; un test génétique existe.` });

  // --- Consignes générales ---
  if (atb.length) add({ id: "atb-fin", level: "conseil", meds: atb, title: "Antibiotique : traitement jusqu'au bout", text: "Arrêter trop tôt favorise les rechutes et les résistances.", note: "Donner l'antibiotique jusqu'à la fin de la durée prescrite, même si l'animal va mieux." });
  if (has("metronidazole").length) add({ id: "metro", level: "conseil", meds: has("metronidazole"), title: "Métronidazole", text: "Goût amer (salivation), mieux toléré avec le repas ; à forte dose ou longtemps, troubles neurologiques possibles.", note: "Donner le métronidazole pendant le repas. Arrêter et appeler si l'animal titube ou tremble." });
  if (cort.length) add({ id: "cortico-arret", level: "conseil", meds: cort, title: "Corticoïde : arrêt progressif", text: "Après plus de deux semaines de traitement, l'arrêt se fait par paliers pour laisser les surrénales reprendre.", note: "Ne pas arrêter le corticoïde d'un coup : suivre la diminution indiquée. L'animal peut boire et uriner plus." });
  if (has("antiepileptique").length) add({ id: "epi", level: "attention", meds: has("antiepileptique"), title: "Antiépileptique : jamais d'arrêt brutal", text: "Un arrêt brutal peut déclencher des crises en série.", note: "Donner chaque jour à heure fixe. Ne jamais arrêter le traitement sans l'avis du vétérinaire." });
  if (ains.length) add({ id: "ains-repas", level: "conseil", meds: ains, title: "AINS : avec le repas, animal hydraté", text: "Mieux toléré pendant le repas ; éviter chez un animal déshydraté.", note: "Donner l'anti-inflammatoire pendant le repas. Arrêter et appeler en cas de vomissement, de selles noires ou de refus de manger." });
  const vit = has("vitamine").filter((m) => !m.classes.includes("cation"));
  if (vit.length && others.length > 1) add({ id: "vitamines", level: "conseil", meds: vit, title: "Vitamines avec les autres médicaments", text: "Les vitamines se donnent en général avec le repas. Si le complément contient aussi des minéraux (fer, calcium, zinc), l'espacer de 2 heures des tétracyclines et fluoroquinolones.", note: "Donner les vitamines avec le repas." });

  // --- Rein, foie : élimination et toxicité (données à valider, l'alerte n'interdit rien) ---
  const seen = new Set<string>();
  for (const p of ctx.products) {
    for (const m of organMetaFor(`${p.name} ${p.activeIngredient ?? ""}`)) {
      if (seen.has(m.label)) continue;
      seen.add(m.label);
      const med: Med = { name: p.name, classes: [] };
      if (ctx.organ?.renal.length && (m.nephrotoxic || m.elimination === "renale" || m.elimination === "mixte") && m.renal) {
        add({ id: `rein-${m.label}`, level: m.nephrotoxic ? "danger" : "attention", meds: [med], title: `${m.label} chez un animal atteint aux reins`, text: `Atteinte rénale notée (${ctx.organ.renal.join(", ")}). Élimination ${ELIM_LABEL[m.elimination]}${m.nephrotoxic ? ", toxique pour le rein" : ""}. ${m.renal}${m.altRenal ? ` Alternative à envisager : ${m.altRenal}` : ""}` });
      }
      if (ctx.organ?.hepatic.length && (m.hepatotoxic || m.elimination === "hepatique" || m.elimination === "mixte" || m.elimination === "biliaire") && m.hepatic) {
        add({ id: `foie-${m.label}`, level: m.hepatotoxic ? "danger" : "attention", meds: [med], title: `${m.label} chez un animal atteint au foie`, text: `Atteinte hépatique notée (${ctx.organ.hepatic.join(", ")}). Élimination ${ELIM_LABEL[m.elimination]}${m.hepatotoxic ? ", toxique pour le foie" : ""}. ${m.hepatic}${m.altHepatic ? ` Alternative à envisager : ${m.altHepatic}` : ""}` });
      }
      if (m.ti === "etroit") add({ id: `ti-${m.label}`, level: "conseil", meds: [med], title: `${m.label} : index thérapeutique étroit`, text: "Peu d'écart entre la dose utile et la dose toxique : peser l'animal, calculer la dose exacte et respecter l'intervalle." });
    }
  }

  const rank = { danger: 0, attention: 1, conseil: 2 } as const;
  return out.sort((a, b) => rank[a.level] - rank[b.level]);
}

/** Contexte prêt à l'emploi à partir de la base : produits choisis et médicaments des 10 derniers jours de l'animal. */
export function rxAdviceFor(db: DemoDB, productIds: string[], patientId?: string, opts: { excludeOrderId?: string; today?: string; contextText?: string; extra?: Pick<Product, "id" | "name" | "activeIngredient">[] } = {}): RxAdviceItem[] {
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  const products: RxAdviceContext["products"] = [...(opts.extra ?? []), ...productIds.map((id) => db.products.find((p) => p.id === id)).filter((p): p is Product => !!p)];
  const patient = patientId ? db.patients.find((p) => p.id === patientId) : undefined;
  const recent = patientId
    ? db.prescriptions
        .filter((r) => r.patientId === patientId && r.status !== "annulee" && (!opts.excludeOrderId || r.orderId !== opts.excludeOrderId) && !productIds.includes(r.productId))
        .map((r) => ({ r, d: Math.round((new Date(today).getTime() - new Date(r.date.slice(0, 10)).getTime()) / 864e5) }))
        .filter((x) => x.d >= 0 && x.d <= 10)
        .map(({ r, d }) => {
          const p = db.products.find((x) => x.id === r.productId);
          return { name: p?.name ?? "Médicament", activeIngredient: p?.activeIngredient, category: p?.category, daysAgo: d };
        })
    : [];
  return rxAdvice({ products, patient, recent, today, organ: patientOrganStatus(db, patientId, today, opts.contextText) });
}
