/**
 * Lieux de Côte d'Ivoire proposés pendant la frappe (régions, villes et communes, quartiers d'Abidjan).
 * Liste large mais non exhaustive : toute autre saisie reste acceptée. À compléter au fil des besoins.
 */

export const CI_REGIONS = [
  "District autonome d'Abidjan", "District autonome de Yamoussoukro",
  "Agnéby-Tiassa", "Bafing", "Bagoué", "Bélier", "Béré", "Bounkani", "Cavally", "Folon", "Gbêkê", "Gbôklé", "Gôh", "Gontougo",
  "Grands-Ponts", "Guémon", "Hambol", "Haut-Sassandra", "Iffou", "Indénié-Djuablin", "Kabadougou", "La Mé", "Lôh-Djiboua",
  "Marahoué", "Moronou", "Nawa", "N'Zi", "Poro", "San-Pédro", "Sud-Comoé", "Tchologo", "Tonkpi", "Worodougou",
];

/** Communes du District autonome d'Abidjan. */
export const ABIDJAN_COMMUNES = ["Abobo", "Adjamé", "Anyama", "Attécoubé", "Bingerville", "Cocody", "Koumassi", "Marcory", "Plateau", "Port-Bouët", "Songon", "Treichville", "Yopougon"];

/** Villes et communes de l'intérieur. */
export const CI_TOWNS = [
  "Abengourou", "Aboisso", "Adiaké", "Adzopé", "Agboville", "Agnibilékrou", "Akoupé", "Alépé", "Arrah", "Assinie-Mafia", "Attiégouakro", "Azaguié",
  "Bangolo", "Béoumi", "Bettié", "Biankouma", "Bloléquin", "Bocanda", "Bondoukou", "Bongouanou", "Bonon", "Bonoua", "Botro", "Bouaflé", "Bouaké", "Bouna",
  "Boundiali", "Buyo", "Dabakala", "Dabou", "Daloa", "Danané", "Daoukro", "Didiévi", "Dimbokro", "Divo", "Djékanou", "Duékoué", "Ferkessédougou", "Fresco",
  "Gagnoa", "Grand-Bassam", "Grand-Béréby", "Grand-Lahou", "Guiglo", "Guitry", "Issia", "Jacqueville", "Kani", "Katiola", "Kong", "Korhogo",
  "Kouassi-Kouassikro", "Lakota", "Madinani", "Man", "Mankono", "M'Bahiakro", "M'Batto", "Méagui", "Minignan", "Odienné", "Oumé", "Ouangolodougou",
  "Prikro", "Sakassou", "San-Pédro", "Sassandra", "Séguéla", "Sikensi", "Sinfra", "Soubré", "Taabo", "Tabou", "Tanda", "Tengréla", "Tiassalé",
  "Tiébissou", "Touba", "Toulepleu", "Toumodi", "Vavoua", "Yamoussoukro", "Zouan-Hounien", "Zuénoula",
];

/** Quartiers courants, par commune. */
export const CI_DISTRICTS: Record<string, string[]> = {
  Abobo: ["Abobo Gare", "Abobo Baoulé", "Akeikoi", "Anonkoua-Kouté", "Avocatier", "Belleville", "Clouetcha", "Kennedy", "N'Dotré", "PK 18", "Sagbé", "Samaké"],
  Adjamé: ["220 Logements", "Bracodi", "Dallas", "Habitat Extension", "Liberté", "Mairie", "Paillet", "Williamsville"],
  Anyama: ["Anyama Centre", "Akoupé-Zeudji", "Ebimpé"],
  Attécoubé: ["Abobo-Doumé", "Agban", "Boribana", "Locodjro", "Mossikro", "Santé"],
  Bingerville: ["Bingerville Centre", "Akandjé", "Gbagba", "Santai"],
  Cocody: ["Abatta", "Akouédo", "Ambassades", "Angré", "Attoban", "Blockhaus", "Cité des Arts", "Danga", "Deux-Plateaux", "Djorobité", "Golf", "M'Pouto", "Mermoz", "Riviera 1", "Riviera 2", "Riviera 3", "Riviera Bonoumin", "Riviera Faya", "Riviera Palmeraie", "Saint-Jean"],
  Koumassi: ["Divo", "Grand Campement", "Prodomo", "Remblais", "Sicogi", "Zone industrielle"],
  Marcory: ["Anoumabo", "Biétry", "Hibiscus", "Remblais", "Résidentiel", "Sans-Fil", "Zone 4"],
  Plateau: ["Plateau Centre", "Cité administrative", "Indénié"],
  "Port-Bouët": ["Adjouffou", "Aéroport", "Anani", "Derrière Wharf", "Gonzagueville", "Jean Folly", "Vridi"],
  Songon: ["Songon Agban", "Songon Kassemblé", "Songon M'Brathé", "Songon Té"],
  Treichville: ["Arras", "Belleville", "Biafra", "Gare de Bassam", "Zone portuaire"],
  Yopougon: ["Académie", "Ananeraie", "Andokoi", "Azito", "Banco", "Camp Militaire", "Gesco", "Koweït", "Kouté", "Lubafrique", "Mamie Adjoua", "Maroc", "Millionnaire", "Niangon", "Port-Bouët 2", "Selmer", "Sicogi", "Sideci", "Siporex", "Toits Rouges", "Wassakara", "Yao Séhi", "Zone industrielle"],
};

/** Toutes les communes et villes, pour un champ « ville / commune ». */
export const CI_PLACES = [...ABIDJAN_COMMUNES, ...CI_TOWNS].sort((a, b) => a.localeCompare(b, "fr"));

/** Quartiers proposés pour une commune (tous ceux d'Abidjan si la commune n'est pas connue). */
export function districtsFor(city: string): string[] {
  const key = Object.keys(CI_DISTRICTS).find((k) => k.toLowerCase() === city.trim().toLowerCase());
  return key ? CI_DISTRICTS[key]! : Object.entries(CI_DISTRICTS).flatMap(([c, q]) => q.map((x) => `${x} (${c})`));
}

/** Pour une localité d'élevage : villes, communes et régions. */
export const CI_LOCALITIES = [...CI_PLACES, ...CI_REGIONS];
