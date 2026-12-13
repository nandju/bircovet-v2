/**
 * Mensurations de l'adulte par race : poids (kg) et hauteur au garrot (cm), mâles et femelles confondus.
 * Ordres de grandeur tirés des standards de race courants (chiens et chats) et des descriptions usuelles
 * des races d'élevage ; ce sont des repères indicatifs, À VALIDER par la clinique, qui peut les corriger.
 * Ils servent à situer un animal adulte en consultation (poids dans la fourchette de sa race ou non).
 */
export interface BreedNorm {
  weight: [number, number];
  height?: [number, number];
}

const D: Record<string, BreedNorm> = {
  "Chien local (africain)": { weight: [12, 25], height: [45, 60] },
  Basenji: { weight: [9.5, 11], height: [40, 43] },
  Akita: { weight: [32, 59], height: [58, 71] },
  "American Bully": { weight: [25, 55], height: [33, 51] },
  "American Staffordshire Terrier": { weight: [18, 32], height: [43, 48] },
  Beagle: { weight: [9, 14], height: [33, 40] },
  "Berger allemand": { weight: [22, 40], height: [55, 65] },
  "Berger australien": { weight: [16, 32], height: [46, 58] },
  "Berger belge Malinois": { weight: [20, 30], height: [56, 66] },
  "Berger belge Tervueren": { weight: [20, 30], height: [56, 66] },
  "Berger blanc suisse": { weight: [25, 40], height: [53, 66] },
  "Berger d'Anatolie (Kangal)": { weight: [40, 65], height: [71, 81] },
  "Berger de Beauce (Beauceron)": { weight: [30, 45], height: [61, 70] },
  "Berger des Shetland": { weight: [6, 11], height: [35, 38] },
  "Bichon frisé": { weight: [3, 6], height: [23, 30] },
  "Bichon maltais": { weight: [3, 4], height: [20, 25] },
  Bobtail: { weight: [27, 45], height: [54, 61] },
  "Border Collie": { weight: [14, 22], height: [46, 56] },
  Boerboel: { weight: [55, 90], height: [59, 70] },
  "Boston Terrier": { weight: [4.5, 11.5], height: [38, 43] },
  "Bouledogue anglais": { weight: [18, 25], height: [31, 40] },
  "Bouledogue français": { weight: [8, 14], height: [24, 35] },
  "Bouvier bernois": { weight: [35, 55], height: [58, 70] },
  Boxer: { weight: [25, 32], height: [53, 63] },
  "Braque allemand": { weight: [20, 32], height: [58, 66] },
  "Bull Terrier": { weight: [20, 35], height: [45, 55] },
  Bullmastiff: { weight: [41, 59], height: [61, 69] },
  "Cane Corso": { weight: [40, 50], height: [60, 68] },
  Caniche: { weight: [2, 30], height: [24, 60] },
  Carlin: { weight: [6.3, 8.1], height: [25, 33] },
  "Cavalier King Charles": { weight: [5.4, 8.2], height: [30, 33] },
  Chihuahua: { weight: [1.5, 3], height: [15, 23] },
  "Chow-chow": { weight: [20, 32], height: [46, 56] },
  "Cocker anglais": { weight: [12, 15], height: [38, 41] },
  "Cocker américain": { weight: [11, 13], height: [34, 39] },
  Colley: { weight: [18, 30], height: [51, 61] },
  Dalmatien: { weight: [24, 32], height: [54, 61] },
  Dobermann: { weight: [32, 45], height: [63, 72] },
  "Dogue allemand": { weight: [50, 90], height: [72, 86] },
  "Dogue argentin": { weight: [40, 45], height: [60, 68] },
  "Dogue de Bordeaux": { weight: [45, 65], height: [58, 68] },
  "Épagneul breton": { weight: [14, 18], height: [47, 52] },
  "Fox Terrier": { weight: [7, 8.5], height: [36, 39] },
  "Golden Retriever": { weight: [25, 36], height: [51, 61] },
  "Husky sibérien": { weight: [16, 27], height: [51, 60] },
  "Jack Russell Terrier": { weight: [5, 6], height: [25, 30] },
  "Labrador Retriever": { weight: [25, 36], height: [54, 57] },
  "Lévrier afghan": { weight: [23, 27], height: [63, 74] },
  "Lévrier Azawakh": { weight: [15, 25], height: [60, 74] },
  "Lévrier Sloughi": { weight: [20, 28], height: [61, 72] },
  "Lhassa Apso": { weight: [5, 8], height: [24, 27] },
  "Malamute de l'Alaska": { weight: [34, 43], height: [58, 64] },
  Mastiff: { weight: [70, 100], height: [70, 80] },
  "Montagne des Pyrénées": { weight: [40, 60], height: [65, 80] },
  Pékinois: { weight: [3, 6], height: [15, 23] },
  "Pinscher nain": { weight: [4, 6], height: [25, 30] },
  "Pit-bull (American Pit Bull Terrier)": { weight: [14, 30], height: [43, 53] },
  Pointer: { weight: [20, 34], height: [61, 69] },
  "Rhodesian Ridgeback": { weight: [32, 36.5], height: [61, 69] },
  Rottweiler: { weight: [42, 50], height: [56, 68] },
  "Saint-Bernard": { weight: [64, 120], height: [65, 90] },
  Samoyède: { weight: [17, 30], height: [51, 60] },
  Schnauzer: { weight: [14, 20], height: [45, 50] },
  "Setter irlandais": { weight: [27, 32], height: [55, 67] },
  "Shar-pei": { weight: [18, 25], height: [44, 51] },
  "Shiba Inu": { weight: [8, 11], height: [35, 41] },
  "Shih Tzu": { weight: [4.5, 8], height: [20, 27] },
  "Spitz allemand (Loulou de Poméranie)": { weight: [1.5, 3.5], height: [18, 24] },
  "Staffordshire Bull Terrier": { weight: [11, 17], height: [35, 41] },
  Teckel: { weight: [4, 9], height: [20, 27] },
  "Terre-Neuve": { weight: [54, 68], height: [66, 71] },
  Whippet: { weight: [10, 14], height: [44, 51] },
  "Yorkshire Terrier": { weight: [2, 3.2], height: [18, 23] },
};

const C: Record<string, BreedNorm> = {
  "Européen (chat de gouttière)": { weight: [3, 6] },
  "Chat local": { weight: [2.5, 5] },
  Abyssin: { weight: [3, 5] },
  "Angora turc": { weight: [2.5, 5] },
  Bengal: { weight: [3.5, 7] },
  "Birman (Sacré de Birmanie)": { weight: [4, 6] },
  "British Shorthair": { weight: [4, 8] },
  Burmese: { weight: [3.5, 6] },
  Chartreux: { weight: [3, 7.5] },
  "Devon Rex": { weight: [2.5, 4.5] },
  "Exotic Shorthair": { weight: [3, 6] },
  Himalayen: { weight: [3, 6] },
  "Maine Coon": { weight: [5, 11] },
  Norvégien: { weight: [4, 9] },
  Oriental: { weight: [3, 5] },
  Persan: { weight: [3, 6] },
  Ragdoll: { weight: [4.5, 9] },
  "Russe bleu": { weight: [3, 5.5] },
  Savannah: { weight: [5, 11] },
  "Scottish Fold": { weight: [3, 6] },
  Siamois: { weight: [3, 5] },
  Sibérien: { weight: [4, 9] },
  Somali: { weight: [3, 5] },
  Sphynx: { weight: [3, 5] },
};

const B: Record<string, BreedNorm> = {
  "N'Dama": { weight: [250, 400], height: [95, 120] },
  Baoulé: { weight: [180, 300], height: [90, 105] },
  Lagunaire: { weight: [120, 200], height: [80, 95] },
  "Zébu Peul": { weight: [300, 450], height: [125, 145] },
  "Zébu Goudali": { weight: [350, 550], height: [125, 145] },
  "Zébu Azawak": { weight: [300, 450], height: [120, 140] },
  "White Fulani": { weight: [300, 450], height: [125, 145] },
  Brahman: { weight: [450, 900], height: [130, 155] },
  Holstein: { weight: [600, 800], height: [140, 150] },
  Jersiaise: { weight: [350, 500], height: [120, 130] },
  Montbéliarde: { weight: [600, 800], height: [140, 145] },
  Charolaise: { weight: [700, 1100], height: [135, 150] },
  Limousine: { weight: [650, 1100], height: [135, 150] },
};
const O: Record<string, BreedNorm> = {
  "Djallonké (mouton nain d'Afrique de l'Ouest)": { weight: [20, 35], height: [40, 60] },
  "Mouton du Sahel (Peul)": { weight: [35, 60], height: [65, 85] },
  Touabire: { weight: [40, 70], height: [75, 90] },
  "Bali-Bali (Ouda)": { weight: [40, 70], height: [75, 90] },
  Dorper: { weight: [50, 100] },
  Mérinos: { weight: [45, 100] },
};
const K: Record<string, BreedNorm> = {
  "Chèvre naine d'Afrique de l'Ouest (Djallonké)": { weight: [18, 30], height: [40, 50] },
  "Chèvre du Sahel": { weight: [25, 45], height: [65, 85] },
  "Rousse de Maradi (Red Sokoto)": { weight: [20, 35], height: [60, 70] },
  Boer: { weight: [60, 110] },
  Saanen: { weight: [50, 90], height: [70, 90] },
  Alpine: { weight: [50, 80], height: [70, 85] },
  "Anglo-nubienne": { weight: [60, 80], height: [75, 90] },
};
const P: Record<string, BreedNorm> = {
  "Porc local (africain)": { weight: [40, 80] },
  "Large White": { weight: [250, 350] },
  Landrace: { weight: [250, 350] },
  Duroc: { weight: [250, 350] },
  Piétrain: { weight: [220, 300] },
};
const L: Record<string, BreedNorm> = {
  "Lapin local": { weight: [1.5, 3] },
  "Néo-Zélandais blanc": { weight: [4, 5.5] },
  Californien: { weight: [3.5, 5] },
  "Géant des Flandres": { weight: [6, 10] },
  "Fauve de Bourgogne": { weight: [3.5, 4.5] },
  Hollandais: { weight: [2, 2.5] },
  Rex: { weight: [3, 4.5] },
};
const E: Record<string, BreedNorm> = {
  Barbe: { weight: [400, 500], height: [145, 160] },
  Arabe: { weight: [380, 450], height: [140, 155] },
  "Arabe-barbe": { weight: [400, 500], height: [145, 160] },
  "Pur-sang anglais": { weight: [450, 550], height: [155, 170] },
  Poney: { weight: [150, 400], height: [90, 148] },
  Âne: { weight: [150, 300], height: [90, 130] },
};

export const BREED_NORMS: Record<string, Record<string, BreedNorm>> = { Chien: D, Chat: C, Bovin: B, Ovin: O, Caprin: K, Porcin: P, Lapin: L, Équidé: E };

export const breedNorm = (species?: string, breed?: string): BreedNorm | undefined => (species && breed ? BREED_NORMS[species]?.[breed] : undefined);

/** Situe un poids d'adulte dans la fourchette de sa race : « bas », « haut » ou rien (dans la fourchette, ou pas de repère). */
export function weightVsBreed(species: string | undefined, breed: string | undefined, kg: number | undefined, ageMonths?: number): { norm: BreedNorm; flag?: "bas" | "haut" } | undefined {
  const norm = breedNorm(species, breed);
  if (!norm || !kg) return norm ? { norm } : undefined;
  // Seulement pour l'adulte (croissance terminée vers 12 mois, 18 à 24 mois pour les grandes races et le bétail).
  const adult = ageMonths == null || ageMonths >= (species === "Chien" && norm.weight[1] > 40 ? 20 : species === "Chien" || species === "Chat" || species === "Lapin" ? 12 : 24);
  if (!adult) return { norm };
  return { norm, flag: kg < norm.weight[0] * 0.9 ? "bas" : kg > norm.weight[1] * 1.1 ? "haut" : undefined };
}

export const normText = (n: BreedNorm) => `${n.weight[0].toLocaleString("fr-FR")}–${n.weight[1].toLocaleString("fr-FR")} kg${n.height ? ` · ${n.height[0]}–${n.height[1]} cm au garrot` : ""}`;
