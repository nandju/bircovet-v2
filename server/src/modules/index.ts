/** Modules chargés par le serveur. Ajouter un module = l'ajouter ici ; il est isolé des autres. */
import type { ModuleDef } from "../core/module.ts";
import { assistantModule } from "./assistant.ts";
import { facturationModule } from "./facturation.ts";
import { fneModule, notificationsModule } from "./fne.ts";
import { paiementsModule } from "./paiements.ts";
import { plateformeModule } from "./plateforme.ts";
import { rapportsModule } from "./rapports.ts";
import { stockModule } from "./stock.ts";
import { synchroModule } from "./synchro.ts";

export const MODULES: ModuleDef[] = [stockModule, facturationModule, fneModule, notificationsModule, rapportsModule, paiementsModule, plateformeModule, synchroModule, assistantModule];
