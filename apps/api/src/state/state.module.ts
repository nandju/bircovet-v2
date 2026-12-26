// Module de lecture de l'état clinique (GET /api/state[/version]).
// Le cache (ClinicStateCache) est exporté : OpsService l'utilise pour ne pas
// relire ~1 Mo de JSON à chaque opération, HealthModule pour /health/usage.
import { forwardRef, Module } from "@nestjs/common";
import { AlertsModule } from "../alerts/alerts.module";
import { BriefsModule } from "../briefs/briefs.module";
import { IntakePruneService } from "../intake/intake-prune.service";
import { ClinicStateCache } from "./clinic-state-cache.service";
import { SchemaMigrationService } from "./schema-migration.service";
import { StateController } from "./state.controller";

@Module({
  imports: [forwardRef(() => BriefsModule), forwardRef(() => AlertsModule)],
  controllers: [StateController],
  providers: [ClinicStateCache, SchemaMigrationService, IntakePruneService],
  exports: [ClinicStateCache, SchemaMigrationService, IntakePruneService],
})
export class StateModule {}
