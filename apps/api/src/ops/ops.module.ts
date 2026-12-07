// Module des opérations métier (POST /api/ops).
import { Module } from "@nestjs/common";
import { PushModule } from "../push/push.module";
import { GcalModule } from "../gcal/gcal.module";
import { StateModule } from "../state/state.module";
import { OpsController } from "./ops.controller";
import { OpsService } from "./ops.service";

@Module({ imports: [StateModule, PushModule, GcalModule], controllers: [OpsController], providers: [OpsService] })
export class OpsModule {}
