// Fiches du soir côté serveur : déclenchées par la route de vie et, en
// secours, par le premier chargement de l'état du DG (StateModule,
// forwardRef — le service a besoin du cache d'état).
import { forwardRef, Module } from "@nestjs/common";
import { PushModule } from "../push/push.module";
import { StateModule } from "../state/state.module";
import { BriefsCloseService } from "./briefs-close.service";

@Module({ imports: [forwardRef(() => StateModule), forwardRef(() => PushModule)], providers: [BriefsCloseService], exports: [BriefsCloseService] })
export class BriefsModule {}
