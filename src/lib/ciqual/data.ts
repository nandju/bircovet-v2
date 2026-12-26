/** Table Ciqual 2025 (Anses), chargée seulement quand un écran en a besoin. Produite par scripts/build-ciqual.py. */
import data from "./ciqual.json";
import type { CiqualFile } from "./index";

export default data as unknown as CiqualFile;
