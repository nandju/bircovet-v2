/**
 * Races proposées pendant la saisie, par espèce, races locales comprises. Liste large mais non exhaustive :
 * une race absente se tape librement (« Autre »). À compléter au besoin.
 */
export const BREEDS: Record<string, string[]> = {
  Chien: [
    "Croisé", "Chien local (africain)", "Basenji", "Akita", "American Bully", "American Staffordshire Terrier", "Beagle", "Berger allemand", "Berger australien",
    "Berger belge Malinois", "Berger belge Tervueren", "Berger blanc suisse", "Berger d'Anatolie (Kangal)", "Berger de Beauce (Beauceron)", "Berger des Shetland", "Bichon frisé",
    "Bichon maltais", "Bobtail", "Border Collie", "Boerboel", "Boston Terrier", "Bouledogue anglais", "Bouledogue français", "Bouvier bernois", "Boxer", "Braque allemand",
    "Bull Terrier", "Bullmastiff", "Cane Corso", "Caniche", "Carlin", "Cavalier King Charles", "Chihuahua", "Chow-chow", "Cocker anglais", "Cocker américain",
    "Colley", "Dalmatien", "Dobermann", "Dogue allemand", "Dogue argentin", "Dogue de Bordeaux", "Épagneul breton", "Fox Terrier", "Golden Retriever", "Husky sibérien",
    "Jack Russell Terrier", "Labrador Retriever", "Lévrier afghan", "Lévrier Azawakh", "Lévrier Sloughi", "Lhassa Apso", "Malamute de l'Alaska", "Mastiff", "Montagne des Pyrénées",
    "Pékinois", "Pinscher nain", "Pit-bull (American Pit Bull Terrier)", "Pointer", "Rhodesian Ridgeback", "Rottweiler", "Saint-Bernard", "Samoyède", "Schnauzer", "Setter irlandais",
    "Shar-pei", "Shiba Inu", "Shih Tzu", "Spitz allemand (Loulou de Poméranie)", "Staffordshire Bull Terrier", "Teckel", "Terre-Neuve", "Whippet", "Yorkshire Terrier",
  ],
  Chat: [
    "Européen (chat de gouttière)", "Chat local", "Abyssin", "Angora turc", "Bengal", "Birman (Sacré de Birmanie)", "British Shorthair", "Burmese", "Chartreux", "Devon Rex",
    "Exotic Shorthair", "Himalayen", "Maine Coon", "Norvégien", "Oriental", "Persan", "Ragdoll", "Russe bleu", "Savannah", "Scottish Fold", "Siamois", "Sibérien", "Somali", "Sphynx",
  ],
  Bovin: [
    "N'Dama", "Baoulé", "Lagunaire", "Méré (métis)", "Borgou", "Zébu Peul", "Zébu Goudali", "Zébu Azawak", "Zébu Bororo (M'Bororo)", "White Fulani", "Kouri", "Brahman", "Girolando",
    "Gir", "Holstein", "Jersiaise", "Montbéliarde", "Normande", "Charolaise", "Limousine", "Simmental", "Abondance", "Croisé",
  ],
  Ovin: ["Djallonké (mouton nain d'Afrique de l'Ouest)", "Mouton du Sahel (Peul)", "Touabire", "Bali-Bali (Ouda)", "Koundoum", "Poulfouli", "Dorper", "Mérinos", "Croisé"],
  Caprin: ["Chèvre naine d'Afrique de l'Ouest (Djallonké)", "Chèvre du Sahel", "Rousse de Maradi (Red Sokoto)", "Boer", "Saanen", "Alpine", "Anglo-nubienne", "Kalahari Red", "Croisé"],
  Porcin: ["Porc local (africain)", "Large White", "Landrace", "Duroc", "Piétrain", "Hampshire", "Croisé"],
  Volaille: [
    "Poulet local (bicyclette)", "Cobb 500", "Ross 308", "Arbor Acres", "Hubbard", "Sasso", "Kuroiler", "Coquelet", "ISA Brown", "Lohmann Brown", "Hy-Line Brown", "Bovans Brown",
    "Leghorn", "Brahma", "Pintade locale", "Pintade Galor", "Dinde", "Canard de Barbarie", "Canard Pékin", "Caille japonaise", "Oie",
    // Volailles d'ornement et exotiques
    "Poule soie (Nègre-soie)", "Poule de Padoue", "Poule Sebright", "Poule Pékin naine", "Poule Cochin", "Poule Orpington", "Poule Sussex", "Poule Wyandotte",
    "Poule Marans", "Poule Araucana", "Poule Faverolles", "Coq Combattant (Malais, Asil)", "Paon bleu", "Paon blanc", "Faisan doré", "Faisan de Colchide",
    "Faisan vénéré", "Pintade vulturine", "Canard mandarin", "Canard carolin", "Canard coureur indien", "Oie de Guinée (cygnoïde)", "Oie de Toulouse", "Cygne",
    "Autruche", "Émeu", "Pigeon voyageur", "Pigeon paon", "Pigeon Mondain", "Tourterelle",
  ],
  Oiseau: [
    // Perroquets et perruches
    "Perroquet gris du Gabon (jaco)", "Perroquet gris Timneh", "Amazone à front bleu", "Amazone à front jaune", "Ara bleu et jaune (ararauna)", "Ara chloroptère", "Ara macao",
    "Cacatoès à huppe jaune", "Cacatoès rosalbin", "Cacatoès blanc (alba)", "Éclectus", "Youyou du Sénégal", "Perroquet à ventre rouge", "Caïque à ventre blanc",
    "Conure soleil", "Conure de Molina", "Perruche ondulée", "Perruche calopsitte", "Perruche à collier", "Perruche de Bourke", "Perruche omnicolore",
    "Inséparable rosegorge", "Inséparable de Fischer", "Inséparable masqué", "Lori arc-en-ciel",
    // Petits oiseaux de cage
    "Canari", "Diamant mandarin", "Diamant de Gould", "Bengali", "Mainate religieux", "Tourterelle diamant",
  ],
  Lapin: ["Lapin local", "Néo-Zélandais blanc", "Californien", "Géant des Flandres", "Fauve de Bourgogne", "Hollandais", "Bélier", "Rex", "Chinchilla", "Papillon", "Croisé"],
  Équidé: ["Barbe", "Arabe", "Arabe-barbe", "Pur-sang anglais", "Anglo-arabe", "Poney", "Âne", "Mulet", "Croisé"],
  Cobaye: ["Cobaye commun", "Abyssin", "Péruvien", "Teddy"],
};

/** Races proposées pour une espèce (correspondance souple : « Chiens », « chien »…). */
export function breedsFor(species: string): string[] {
  const s = species.trim().toLowerCase();
  const key = Object.keys(BREEDS).find((k) => s.startsWith(k.toLowerCase().slice(0, 4)) || k.toLowerCase().startsWith(s.slice(0, 4)));
  return key ? BREEDS[key]! : [];
}
