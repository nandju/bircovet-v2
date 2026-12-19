// Portail de pré-inscription : routes publiques et du personnel, écriture
// système dans l'état du cabinet, notifications push.
import { Module } from "@nestjs/common";
import { PushModule } from "../push/push.module";
import { StateModule } from "../state/state.module";
import { IntakeController } from "./intake.controller";
import { IntakeService } from "./intake.service";

@Module({ imports: [StateModule, PushModule], controllers: [IntakeController], providers: [IntakeService] })
export class IntakeModule {}
