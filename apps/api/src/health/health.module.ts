// Module NestJS du point de santé /api/health.
import { Module } from "@nestjs/common";
import { AlertsModule } from "../alerts/alerts.module";
import { BriefsModule } from "../briefs/briefs.module";
import { StateModule } from "../state/state.module";
import { HealthController } from "./health.controller";

@Module({ imports: [StateModule, BriefsModule, AlertsModule], controllers: [HealthController] })
export class HealthModule {}
