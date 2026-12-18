/** Rayons de la vue générale de la pharmacie (catégorie × espèce). */
export interface Shelf {
  key: string;
  group: string;
  label: string;
}

export const SHELVES: Shelf[] = [
  { key: "vac-chien", group: "Vaccins", label: "Chien" },
  { key: "vac-chat", group: "Vaccins", label: "Chat" },
  { key: "vac-volaille", group: "Vaccins", label: "Volailles" },
  { key: "vac-ruminant", group: "Vaccins", label: "Bovins et petits ruminants" },
  { key: "vac-porc", group: "Vaccins", label: "Porc" },
  { key: "apr-chien", group: "Antiparasitaires", label: "Canins" },
  { key: "apr-chat", group: "Antiparasitaires", label: "Félins" },
  { key: "apr-rente", group: "Antiparasitaires", label: "Animaux de rente" },
  { key: "atb-compagnie", group: "Antibiotiques", label: "Animaux de compagnie" },
  { key: "atb-rente", group: "Antibiotiques", label: "Animaux de rente" },
  { key: "ains", group: "Anti-inflammatoires et analgésiques", label: "Toutes espèces" },
  { key: "ali-chien", group: "Aliments", label: "Chien" },
  { key: "ali-chat", group: "Aliments", label: "Chat" },
  { key: "ali-volaille", group: "Aliments", label: "Volailles" },
  { key: "ali-ruminant", group: "Aliments", label: "Ruminants" },
  { key: "ali-porc", group: "Aliments", label: "Porc" },
  { key: "acc-compagnie", group: "Accessoires et matériel", label: "Animaux de compagnie" },
  { key: "acc-rente", group: "Accessoires et matériel", label: "Animaux de rente" },
  { key: "humain", group: "Spécialités humaines", label: "Usage hors AMM" },
  { key: "consommable", group: "Consommables de soins", label: "Clinique et terrain" },
];

/** v106 : rayons de la clinique (rayons ajoutés, rayons d'origine renommés ou masqués). */
export interface ShelfSettings {
  custom?: Shelf[];
  renamed?: Record<string, { group: string; label: string }>;
  hidden?: string[];
}

/** Tous les rayons visibles, dans l'ordre : rayons d'origine (renommés au besoin) puis rayons ajoutés. */
export function shelvesFor(cfg?: ShelfSettings, opts: { includeHidden?: boolean } = {}): (Shelf & { custom?: boolean; hidden?: boolean })[] {
  const hidden = new Set(cfg?.hidden ?? []);
  const base = SHELVES.map((s) => ({ ...s, ...(cfg?.renamed?.[s.key] ?? {}), hidden: hidden.has(s.key) }));
  const extra = (cfg?.custom ?? []).map((s) => ({ ...s, custom: true, hidden: hidden.has(s.key) }));
  const all = [...base, ...extra];
  // Les rayons ajoutés à un groupe existant se placent avec ce groupe.
  const groups = [...new Set(all.map((s) => s.group))];
  const ordered = groups.flatMap((g) => all.filter((s) => s.group === g));
  return opts.includeHidden ? ordered : ordered.filter((s) => !s.hidden);
}

export const shelfOf = (key?: string, cfg?: ShelfSettings) => shelvesFor(cfg, { includeHidden: true }).find((s) => s.key === key);
export const shelfLabel = (key?: string, cfg?: ShelfSettings) => {
  const s = shelfOf(key, cfg);
  return s ? `${s.group} · ${s.label}` : "Non classé";
};

/** Rayon par défaut déduit de la catégorie quand l'article n'est pas classé. */
export function defaultShelf(category: string): string | undefined {
  return category === "consommable" ? "consommable" : category === "materiel" ? "acc-compagnie" : undefined;
}
