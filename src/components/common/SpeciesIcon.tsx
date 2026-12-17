import { cn } from "@/utils";

/** Pictogramme d'espèce (emoji système : aucun fichier à charger). */
const MAP: [RegExp, string][] = [
  [/chien|canin/i, "🐕"],
  [/chat|f[ée]lin/i, "🐈"],
  [/volaill|poule|poulet|pondeu|chair|caille|dinde/i, "🐔"],
  [/pintade/i, "🐦"],
  [/canard|oie/i, "🦆"],
  [/bovin|z[ée]bu|vache|veau|taur/i, "🐄"],
  [/ovin|mouton|brebis|b[ée]lier/i, "🐑"],
  [/caprin|ch[èe]vre|bouc/i, "🐐"],
  [/porc|truie|porcelet/i, "🐖"],
  [/lapin/i, "🐇"],
  [/poisson|tilapia|silure|clarias|piscic/i, "🐟"],
  [/cheval|[ée]quid|[âa]ne/i, "🐎"],
  [/tortue|chelon/i, "🐢"],
  [/serpent|python|boa/i, "🐍"],
  [/l[ée]zard|iguane|agame|cam[ée]l[ée]on|gecko|reptile/i, "🦎"],
  [/h[ée]risson/i, "🦔"],
  [/rongeur|hamster|cobaye|cochon d.inde|rat\b|souris/i, "🐹"],
  [/oiseau|perroquet|perruche|ara\b|ins[ée]parable|nac/i, "🦜"],
  [/abeille/i, "🐝"],
];

export const speciesEmoji = (species?: string) => MAP.find(([re]) => re.test(species ?? ""))?.[1] ?? "🐾";

/** v102 : icônes proposées à l'enregistrement d'un animal ; la clinique choisit celle qui lui convient. */
export const PET_ICONS = ["🐕", "🐈", "🐇", "🐹", "🦔", "🦜", "🐦", "🐢", "🦎", "🐍", "🐟", "🐔", "🦆", "🐄", "🐑", "🐐", "🐖", "🐎", "🐒", "🐾"];

/** Icône d'un animal : celle choisie à l'enregistrement, sinon celle de son espèce précise, sinon de son espèce. */
export const patientEmoji = (p?: { icon?: string; species?: string; nacKind?: string; breed?: string }) => p?.icon || (p?.nacKind ? speciesEmoji(p.nacKind) : "") || speciesEmoji(`${p?.species ?? ""}`) ;

export default function SpeciesIcon({ species, icon, className, withLabel = false }: { species?: string; /** Icône choisie pour l'animal (prioritaire). */ icon?: string; className?: string; withLabel?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap", className)} title={species}>
      <span aria-hidden className="text-[1.1em] leading-none">{icon || speciesEmoji(species)}</span>
      {withLabel && <span>{species}</span>}
    </span>
  );
}
