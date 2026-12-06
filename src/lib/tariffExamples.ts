/**
 * Exemples de tarifs et de forfaits, pour démarrer : les prix sont des EXEMPLES à remplacer par ceux de la clinique.
 * Chargés automatiquement dans la démonstration ; dans une clinique réelle, seulement si le DG le demande.
 */
import { uid } from "./format";
import type {
  ActTariff,
  CarePackage,
  CarePackageLine,
  DemoDB,
  TariffVariant,
} from "./types";

const NOTE = "Exemple : prix à remplacer par vos tarifs.";
type V = [
  label: string,
  species: string[],
  maxKg: number | undefined,
  price: number,
  floor: number,
];
const variants = (vs: V[]): TariffVariant[] =>
  vs.map(([label, species, maxKg, price, floorPrice]) => ({
    id: uid("tv"),
    label,
    species,
    maxKg,
    price,
    floorPrice,
  }));

const T = (
  key: string,
  name: string,
  category: string,
  unit: string,
  price: number,
  floorPrice: number,
  vs: V[] = [],
  description?: string,
) => ({
  key,
  t: {
    name,
    category,
    unit,
    price,
    floorPrice,
    variants: variants(vs),
    description: description ?? NOTE,
    status: "actif" as const,
  },
});

const TARIFFS = [
  T("consult", "Consultation générale", "consultation", "acte", 15000, 12000),
  T("controle", "Consultation de contrôle", "consultation", "acte", 5000, 3000),
  T(
    "bilan",
    "Bilan sanguin préopératoire (NFS + biochimie)",
    "analyses",
    "bilan",
    25000,
    22000,
    [],
    "Numération formule sanguine, urée, créatinine, ALAT, glycémie. " + NOTE,
  ),
  T(
    "nfs",
    "Numération formule sanguine (NFS)",
    "analyses",
    "examen",
    12000,
    10000,
  ),
  T("radio", "Radiographie", "imagerie", "cliché", 15000, 12000),
  T("echo", "Échographie abdominale", "imagerie", "examen", 25000, 20000),
  T("perf", "Pose de cathéter et perfusion", "soins", "acte", 10000, 8000),
  T("points", "Retrait des points", "soins", "acte", 5000, 3000),
  T(
    "hospi",
    "Hospitalisation (24 h)",
    "hospitalisation",
    "jour",
    15000,
    12000,
    [],
    "Box, surveillance, soins courants. " + NOTE,
  ),
  T("anesth", "Anesthésie générale", "anesthesie", "acte", 20000, 17000, [
    ["Chat", ["Chat"], undefined, 15000, 12000],
    ["Chien jusqu'à 10 kg", ["Chien"], 10, 20000, 17000],
    ["Chien de 10 à 25 kg", ["Chien"], 25, 30000, 25000],
    ["Chien de plus de 25 kg", ["Chien"], undefined, 40000, 34000],
  ]),
  T("castration", "Castration", "chirurgie", "acte", 30000, 25000, [
    ["Chat", ["Chat"], undefined, 25000, 20000],
    ["Chien jusqu'à 10 kg", ["Chien"], 10, 40000, 34000],
    ["Chien de 10 à 25 kg", ["Chien"], 25, 55000, 47000],
    ["Chien de plus de 25 kg", ["Chien"], undefined, 70000, 60000],
  ]),
  T(
    "ovario",
    "Ovariectomie (stérilisation de la femelle)",
    "chirurgie",
    "acte",
    60000,
    51000,
    [
      ["Chatte", ["Chat"], undefined, 40000, 34000],
      ["Chienne jusqu'à 10 kg", ["Chien"], 10, 60000, 51000],
      ["Chienne de 10 à 25 kg", ["Chien"], 25, 80000, 68000],
      ["Chienne de plus de 25 kg", ["Chien"], undefined, 100000, 85000],
    ],
  ),
  T("amput", "Amputation d'un membre", "chirurgie", "acte", 150000, 125000, [
    ["Chat", ["Chat"], undefined, 120000, 100000],
    ["Chien jusqu'à 25 kg", ["Chien"], 25, 150000, 125000],
    ["Chien de plus de 25 kg", ["Chien"], undefined, 200000, 170000],
  ]),
  T(
    "detartrage",
    "Détartrage sous anesthésie",
    "dentisterie",
    "acte",
    45000,
    38000,
  ),
];

type L = [
  kind: "acte" | "produit",
  ref: string,
  qty: number,
  phase: CarePackageLine["phase"],
  optional?: boolean,
  note?: string,
];
const FASTING =
  "Jeûne de 12 heures avant l'intervention (eau autorisée jusqu'à 2 heures avant). Apporter le carnet de santé.";
const PACKAGES: {
  name: string;
  category: string;
  description: string;
  clientNote: string;
  lines: L[];
}[] = [
  {
    name: "Castration du chat",
    category: "chirurgie",
    description: "Chat mâle en bonne santé, sortie le jour même. " + NOTE,
    clientNote: `${FASTING} Sortie le soir même ; surveiller la plaie 5 jours.`,
    lines: [
      ["acte", "consult", 1, "avant"],
      ["acte", "bilan", 1, "avant", true, "Conseillé à partir de 7 ans"],
      ["acte", "anesth", 1, "pendant"],
      ["acte", "castration", 1, "pendant"],
      ["produit", "prd-02", 1, "apres", false, "Anti-inflammatoire, 3 jours"],
      ["acte", "controle", 1, "apres", true],
    ],
  },
  {
    name: "Castration du chien",
    category: "chirurgie",
    description:
      "Avec bilan sanguin, perfusion et 24 h d'hospitalisation. " + NOTE,
    clientNote: `${FASTING} Hospitalisation 24 h ; collerette jusqu'au retrait des points (10 à 12 jours).`,
    lines: [
      ["acte", "consult", 1, "avant"],
      ["acte", "bilan", 1, "avant"],
      ["acte", "perf", 1, "pendant"],
      ["acte", "anesth", 1, "pendant"],
      ["acte", "castration", 1, "pendant"],
      ["acte", "hospi", 1, "apres"],
      ["produit", "prd-01", 2, "apres", false, "Antibiotique, 7 jours"],
      ["produit", "prd-02", 1, "apres", false, "Anti-inflammatoire"],
      ["acte", "points", 1, "apres"],
    ],
  },
  {
    name: "Ovariectomie de la chienne",
    category: "chirurgie",
    description:
      "Stérilisation avec bilan, perfusion et 24 h d'hospitalisation. " + NOTE,
    clientNote: `${FASTING} Hospitalisation 24 h ; repos et collerette 10 à 12 jours.`,
    lines: [
      ["acte", "consult", 1, "avant"],
      ["acte", "bilan", 1, "avant"],
      ["acte", "echo", 1, "avant", true, "Si doute de gestation ou chaleurs"],
      ["acte", "perf", 1, "pendant"],
      ["acte", "anesth", 1, "pendant"],
      ["acte", "ovario", 1, "pendant"],
      ["acte", "hospi", 1, "apres"],
      ["produit", "prd-01", 2, "apres"],
      ["produit", "prd-02", 1, "apres"],
      ["acte", "points", 1, "apres"],
    ],
  },
  {
    name: "Amputation d'un membre",
    category: "chirurgie",
    description:
      "Avec radiographies, 48 h d'hospitalisation et contrôle. " + NOTE,
    clientNote: `${FASTING} Hospitalisation 48 h ; contrôle à 5 jours et retrait des points à 12 jours.`,
    lines: [
      ["acte", "consult", 1, "avant"],
      ["acte", "bilan", 1, "avant"],
      ["acte", "radio", 2, "avant", false, "Membre atteint et thorax"],
      ["acte", "perf", 1, "pendant"],
      ["acte", "anesth", 1, "pendant"],
      ["acte", "amput", 1, "pendant"],
      ["acte", "hospi", 2, "apres"],
      ["produit", "prd-01", 2, "apres"],
      ["produit", "prd-02", 1, "apres"],
      ["acte", "controle", 1, "apres"],
      ["acte", "points", 1, "apres"],
    ],
  },
];

/** Ajoute les exemples manquants (même nom ignoré) ; renvoie le nombre d'actes et de forfaits ajoutés. */
export function addTariffExamples(d: DemoDB): {
  acts: number;
  packages: number;
} {
  d.tariffs ??= [];
  d.carePackages ??= [];
  const ids: Record<string, string> = {};
  let acts = 0;
  for (const x of TARIFFS) {
    const found = d.tariffs.find(
      (t) => t.name.toLowerCase() === x.t.name.toLowerCase(),
    );
    if (found) {
      ids[x.key] = found.id;
      continue;
    }
    d.counters.tariff = (d.counters.tariff ?? 0) + 1;
    const t: ActTariff = {
      id: uid("tar"),
      code: `ACT-${String(d.counters.tariff).padStart(3, "0")}`,
      ...x.t,
    };
    d.tariffs.push(t);
    ids[x.key] = t.id;
    acts++;
  }
  let packages = 0;
  for (const p of PACKAGES) {
    if (
      d.carePackages.some((x) => x.name.toLowerCase() === p.name.toLowerCase())
    )
      continue;
    const lines: CarePackageLine[] = p.lines
      .map(([kind, ref, qty, phase, optional, note]) => ({
        id: uid("pl"),
        kind,
        refId: kind === "acte" ? ids[ref] : ref,
        qty,
        phase,
        optional: optional || undefined,
        note,
      }))
      .filter((l) =>
        l.kind === "acte"
          ? !!l.refId
          : d.products.some((x) => x.id === l.refId),
      );
    d.counters.carePackage = (d.counters.carePackage ?? 0) + 1;
    const pkg: CarePackage = {
      id: uid("pkg"),
      code: `FOR-${String(d.counters.carePackage).padStart(3, "0")}`,
      name: p.name,
      category: p.category,
      description: p.description,
      clientNote: p.clientNote,
      validDays: 30,
      status: "actif",
      lines,
    };
    d.carePackages.push(pkg);
    packages++;
  }
  return { acts, packages };
}
