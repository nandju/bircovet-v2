// GET /api/health : sonde de santé utilisée pour vérifier que l'API
// ET la base de données répondent. Une simple requête SQL (SELECT 1)
// est exécutée ; si elle échoue on renvoie une erreur 503.
// @Public() : la sonde doit rester accessible sans jeton (monitoring).
import { Controller, ForbiddenException, Get, Inject, ServiceUnavailableException } from "@nestjs/common";
import { SCHEMA_VERSION } from "@cliva/core";
import { Public } from "../auth/public.decorator";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { AgendaAlertsService } from "../agenda/agenda-alerts.service";
import { BriefsCloseService } from "../briefs/briefs-close.service";
import { PrismaService } from "../prisma/prisma.service";
import { ClinicStateCache } from "../state/clinic-state-cache.service";

@Controller("health")
export class HealthController {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ClinicStateCache) private readonly cache: ClinicStateCache,
    @Inject(AgendaAlertsService) private readonly agendaAlerts: AgendaAlertsService,
    @Inject(BriefsCloseService) private readonly briefs: BriefsCloseService,
  ) {}

  // GET /api/health/live : sonde « liveness » légère — NE TOUCHE PAS la
  // base. À utiliser pour garder le service éveillé (Render s'endort après
  // 15 min) sans réveiller Neon. /api/health garde le vrai test de base.
  // Effet de bord : cron-job.org l'appelle toutes les 10 min — c'est aussi le
  // déclencheur des fiches du soir (contrôle en mémoire, une tentative par
  // jour et par cabinet ; aucune requête lourde si déjà fait).
  @Public()
  @Get("live")
  live(): { status: string } {
    this.briefs.tickAll();
    this.agendaAlerts.tickAll();
    return { status: "ok" };
  }

  @Public()
  @Get()
  async check(): Promise<{ status: string; database: string }> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: "ok", database: "ok" };
    } catch {
      throw new ServiceUnavailableException({ status: "error", database: "unavailable" });
    }
  }

  // GET /api/health/usage : compteurs de lecture de clinic_states.data
  // depuis le démarrage — suivi de la consommation Neon. Réservé au DG
  // (métrique interne, les autres rôles n'ont pas à la voir).
  @Get("usage")
  usage(@CurrentUser() auth: AuthUser) {
    if (auth.roleId !== "dg") throw new ForbiddenException("Réservé à la direction");
    return this.cache.usage();
  }

  // GET /api/health/system : tableau « Santé du système » de la page
  // Administration → Santé. Réservé au DG (métriques internes). Ne renvoie
  // que des compteurs et des dates — jamais de données de l'état.
  @Get("system")
  async system(@CurrentUser() auth: AuthUser) {
    if (auth.roleId !== "dg") throw new ForbiddenException("Réservé à la direction");
    const t0 = Date.now();
    let database: { status: "ok" | "error"; latencyMs: number };
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      database = { status: "ok", latencyMs: Date.now() - t0 };
    } catch {
      database = { status: "error", latencyMs: Date.now() - t0 };
    }
    if (database.status === "error") {
      return {
        api: this.apiInfo(),
        database,
        operationsToday: null,
        backups: { lastAutomatic: null, lastServerCopy: null },
      };
    }
    const dayStart = new Date();
    dayStart.setUTCHours(0, 0, 0, 0);
    const [operationsToday, lastAutomatic, lastServerCopy] = await Promise.all([
      this.prisma.operation.count({ where: { clinicId: auth.clinicId, serverAt: { gte: dayStart } } }),
      this.prisma.backupLog.findFirst({
        where: { clinicId: auth.clinicId, kind: "automatique" },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true, device: true, userName: true, version: true },
      }),
      this.prisma.clinicSnapshot.findFirst({
        where: { clinicId: auth.clinicId },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true, version: true, reason: true },
      }),
    ]);
    return { api: this.apiInfo(), database, operationsToday, backups: { lastAutomatic, lastServerCopy } };
  }

  private apiInfo() {
    return {
      status: "ok" as const,
      version: process.env.npm_package_version ?? "dev",
      uptimeSec: Math.round(process.uptime()),
      schemaVersion: SCHEMA_VERSION,
    };
  }
}
