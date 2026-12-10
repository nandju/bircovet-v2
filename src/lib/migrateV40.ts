/**
 * Schéma v40 : campagnes et bibliothèque de liens.
 * Toutes les bases : listes vides. Démonstration : une campagne d'exemple (prix inventés, à remplacer)
 * et quelques liens d'exemple (adresses fictives example.com).
 */
import type { DemoDB, LibraryItem } from "./types";

export function migrateToV40(db: DemoDB, now: string, demo = false): DemoDB {
  const campaigns = db.campaigns ?? [];
  const library = db.library ?? [];
  const counters = { ...db.counters };
  if (demo && !campaigns.length) {
    const vet = db.users.find((u) => u.roleId === "vet" && u.active) ?? db.users.find((u) => u.roleId === "dg");
    counters.campaign = (counters.campaign ?? 0) + 1;
    campaigns.push({
      id: "cmp-demo-1",
      code: `CMP-${String(counters.campaign).padStart(4, "0")}`,
      name: "Vaccination antirabique de quartier (démo)",
      kind: "vaccination",
      place: "Place du marché (fictif)",
      startDate: now.slice(0, 10),
      status: "en_cours",
      vetId: vet?.id ?? "",
      acts: [
        { id: "cact-rage", label: "Vaccin antirabique", price: 3000, vaccine: true, nextDueDays: 365 },
        { id: "cact-vermi", label: "Déparasitage interne", price: 1000, nextDueDays: 90 },
        { id: "cact-cons", label: "Consultation rapide", price: 2000 },
      ],
      note: "Exemple de démonstration : prix inventés, à remplacer par vos tarifs.",
      createdAt: now,
      createdById: db.users.find((u) => u.roleId === "dg")?.id ?? "",
    });
  }
  if (demo && !library.length) {
    const by = db.users.find((u) => u.roleId === "dg")?.id ?? "";
    const L = (id: string, title: string, category: string, audience: LibraryItem["audience"], description: string, tags: string[]): LibraryItem => ({ id, title, url: `https://example.com/cliva-demo/${id}.pdf`, category, audience, description, tags, createdAt: now, createdById: by });
    library.push(
      L("lib-1", "Guide d'accueil des nouveaux assistants (exemple)", "Formation interne", "interne", "Lien fictif de démonstration : remplacez-le par le lien de votre Drive.", ["accueil", "formation"]),
      L("lib-2", "Protocole de nettoyage du bloc (exemple)", "Protocoles", "interne", "Lien fictif de démonstration.", ["hygiène", "bloc"]),
      L("lib-3", "Calendrier de vaccination du chiot et du chaton (exemple)", "Conseils aux propriétaires", "client", "Lien fictif de démonstration, à partager aux clients.", ["vaccin", "chiot", "chaton"]),
      L("lib-4", "Biosécurité en élevage de poulets de chair (exemple)", "Élevage", "client", "Lien fictif de démonstration.", ["volaille", "biosécurité"]),
    );
  }
  return { ...db, schemaVersion: 40, campaigns, library, counters };
}
