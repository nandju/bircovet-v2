import fr from "../../src/messages/fr.json";
import { OPENABLE_PAGES, ZONES } from "../../src/lib/opening";

const groups = fr.sidebar.groups as Record<string, string>;
const items = fr.sidebar.items as Record<string, string>;
export const groupLabel = (k: string) => groups[k] ?? k;
export const itemLabel = (k: string) => items[k] ?? k;
export function entryLabel(id: string): string {
  const p = OPENABLE_PAGES.find((x) => x.id === id);
  return p ? itemLabel(p.key) : ZONES.find((z) => z.id === id)?.label ?? id;
}
