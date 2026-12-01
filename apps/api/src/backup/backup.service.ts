// Sauvegarde quotidienne des états de cliniques (clinic_snapshots).
// L'offre gratuite Neon ne conserve que ~6 h d'historique : chaque nuit à
// 2 h UTC, on copie l'état de chaque clinique — uniquement si sa version a
// changé depuis la dernière copie — et on garde les 14 dernières.
import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { loadStateFromTables } from "../state/clinic-tables";

const KEEP = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Millisecondes jusqu'à la prochaine occurrence de 2 h UTC. */
function msUntilNextRun(): number {
  const now = new Date();
  const next = new Date(now);
  next.setUTCHours(2, 0, 0, 0);
  if (next.getTime() <= now.getTime()) next.setTime(next.getTime() + DAY_MS);
  return next.getTime() - now.getTime();
}

@Injectable()
export class BackupService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(BackupService.name);
  private timer?: NodeJS.Timeout;
  private daily?: NodeJS.Timeout;
  private running = false;

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  onModuleInit(): void {
    if (process.env.NODE_ENV === "test" || process.env.BACKUP_DISABLED === "1") return;
    this.timer = setTimeout(() => {
      this.daily = setInterval(() => void this.snapshotAll(), DAY_MS);
      this.daily.unref();
      void this.snapshotAll();
    }, msUntilNextRun());
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearTimeout(this.timer);
    if (this.daily) clearInterval(this.daily);
  }

  /** Une passe sur TOUTES les cliniques (jamais deux en même temps). */
  async snapshotAll(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const clinics = await this.prisma.clinicState.findMany({
        select: { clinicId: true, version: true, tablesMigrated: true, data: true },
      });
      for (const clinic of clinics) {
        try {
          // État réel : reconstitué depuis les tables d'état quand la clinique
          // y a été basculée (S7) — clinic_states.data est alors inerte.
          const data = clinic.tablesMigrated
            ? await loadStateFromTables(this.prisma, clinic.clinicId)
            : clinic.data;
          await this.snapshotClinic(clinic.clinicId, clinic.version, data);
        } catch (e) {
          this.log.warn(`snapshot ${clinic.clinicId.slice(0, 8)}… : ${e instanceof Error ? e.message : e}`);
        }
      }
    } finally {
      this.running = false;
    }
  }

  /**
   * Copie l'état si la version a changé depuis la dernière sauvegarde,
   * puis supprime les copies au-delà des 14 plus récentes.
   */
  private async snapshotClinic(clinicId: string, version: number, data: unknown): Promise<void> {
    const last = await this.prisma.clinicSnapshot.findFirst({
      where: { clinicId },
      orderBy: { createdAt: "desc" },
      select: { version: true },
    });
    if (last?.version === version) return; // rien de nouveau : pas de copie
    await this.prisma.clinicSnapshot.create({ data: { clinicId, version, data: data as object } });
    this.log.log(`snapshot ${clinicId.slice(0, 8)}… : état v${version} sauvegardé`);
    // Rétention : on garde les KEEP copies les plus récentes.
    const old = await this.prisma.clinicSnapshot.findMany({
      where: { clinicId },
      orderBy: { createdAt: "desc" },
      skip: KEEP,
      select: { id: true },
    });
    if (old.length > 0) {
      await this.prisma.clinicSnapshot.deleteMany({ where: { id: { in: old.map((s) => s.id) } } });
    }
  }
}
