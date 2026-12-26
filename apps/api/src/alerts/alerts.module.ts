// Module des tâches d'alertes côté serveur : scan périodique des règles
// (AlertsScanService) et alertes d'agenda déclenchées par la route de vie
// (AgendaAlertsService — jamais depuis les navigateurs).
import { forwardRef, Module } from "@nestjs/common";
import { AgendaAlertsService } from "../agenda/agenda-alerts.service";
import { PushModule } from "../push/push.module";
import { StateModule } from "../state/state.module";
import { AlertsScanService } from "./alerts-scan.service";

@Module({ imports: [forwardRef(() => StateModule), forwardRef(() => PushModule)], providers: [AlertsScanService, AgendaAlertsService], exports: [AgendaAlertsService] })
export class AlertsModule {}
