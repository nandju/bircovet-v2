// Module racine de l'API : il assemble les modules fonctionnels.
// La preuve que @cliva/core (TypeScript source, non compilé) est bien
// importable depuis l'API : SCHEMA_VERSION vient du code métier partagé.
import { Module } from "@nestjs/common";
import { APP_INTERCEPTOR } from "@nestjs/core";
import { SentryModule } from "@sentry/nestjs/setup";
import { SCHEMA_VERSION } from "@cliva/core";
import { PrismaModule } from "./prisma/prisma.module";
import { DbResilienceInterceptor } from "./prisma/db-resilience";
import { HealthModule } from "./health/health.module";
import { AuthModule } from "./auth/auth.module";
import { StateModule } from "./state/state.module";
import { OpsModule } from "./ops/ops.module";
import { AccountsModule } from "./accounts/accounts.module";
import { AlertsModule } from "./alerts/alerts.module";
import { BackupModule } from "./backup/backup.module";
import { AssistantModule } from "./assistant/assistant.module";
import { PushModule } from "./push/push.module";
import { SecurityModule } from "./security/security.module";
import { GcalModule } from "./gcal/gcal.module";
import { IntakeModule } from "./intake/intake.module";
import { BriefsModule } from "./briefs/briefs.module";

// Référencé ici pour que le bundler inclue réellement @cliva/core
// et que l'import soit testé au démarrage (affiché dans les logs).
export const CLIVA_SCHEMA_VERSION = SCHEMA_VERSION;

@Module({
  imports: [SentryModule.forRoot(), PrismaModule, HealthModule, AuthModule, StateModule, OpsModule, AccountsModule, AlertsModule, BackupModule, AssistantModule, PushModule, GcalModule, SecurityModule, IntakeModule, BriefsModule],
  providers: [
    // Coupure Neon : une nouvelle tentative par requête (connexion recréée),
    // puis 503 propre si la base reste injoignable.
    { provide: APP_INTERCEPTOR, useClass: DbResilienceInterceptor },
  ],
})
export class AppModule {}
