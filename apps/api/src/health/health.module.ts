// Module NestJS du point de santé /api/health.
import { Module } from "@nestjs/common";
import { BriefsModule } from "../briefs/briefs.module";
import { StateModule } from "../state/state.module";
import { HealthController } from "./health.controller";

@Module({ imports: [StateModule, BriefsModule], controllers: [HealthController] })
export class HealthModule {}
