// Effacement des demandes de pré-inscription du portail (références PRE-…)
// de plus de INTAKE_DAYS jours, et des invitations expirées. Pas de tâche
// planifiée : le nettoyage se fait au fil des envois et au chargement de
// l'état par le DG (au plus une fois par heure et par processus).
import { randomUUID } from "node:crypto";
import { Inject, Injectable, Logger } from "@nestjs/common";
import { isoLocal, SCHEMA_VERSION, type DemoDB } from "@cliva/core";
import { PrismaService } from "../prisma/prisma.service";
import { ClinicStateCache } from "../state/clinic-state-cache.service";
import { persistNewState } from "../state/clinic-tables";
import { readIntakeConfig } from "./intake.config";

const HOUR = 3_600_000;
const DAY = 86_400_000;

const nowIso = (): string => {
  const d = new Date();
  return `${isoLocal(d)}:${String(d.getSeconds()).padStart(2, "0")}`;
};

/** Identifiants PRE-… expirés (aucun effet sur les demandes saisies à la main). */
export function expiredIntakeIds(db: Pick<DemoDB, "preRegistrations">, days: number, nowMs = Date.now()): Set<string> {
  return new Set(
    (db.preRegistrations ?? [])
      .filter((x) => x.id.startsWith("PRE-") && Date.parse(x.receivedAt) < nowMs - days * DAY)
      .map((x) => x.id),
  );
}

/** Retire de l'état (copie de travail) les demandes expirées et leurs notifications ; renvoie le nombre retiré. */
export function dropExpiredIntake(next: DemoDB, days: number): number {
  const expired = expiredIntakeIds(next, days);
  if (!expired.size) return 0;
  next.preRegistrations = (next.preRegistrations ?? []).filter((x) => !expired.has(x.id));
  next.notifications = next.notifications.filter((n) => !(n.id.startsWith("intake:") && expired.has(n.id.slice(7))));
  return expired.size;
}

@Injectable()
export class IntakePruneService {
  private readonly log = new Logger(IntakePruneService.name);
  private last = 0;
  private running = false;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ClinicStateCache) private readonly cache: ClinicStateCache,
  ) {}

  /** Appelé au chargement de l'état par le DG : au plus une fois par heure, jamais bloquant ni bruyant. */
  pruneIfDue(clinicId: string): void {
    const cfg = readIntakeConfig();
    if (!cfg || cfg.clinicId !== clinicId || this.running || Date.now() - this.last < HOUR) return;
    this.last = Date.now();
    this.running = true;
    void this.prune(clinicId, cfg.days)
      .catch((e: unknown) => this.log.warn(`purge pré-inscriptions : ${e instanceof Error ? e.message : e}`))
      .finally(() => { this.running = false; });
  }

  async prune(clinicId: string, days: number): Promise<number> {
    await this.prisma.intakeInvite.deleteMany({ where: { clinicId, expiresAt: { lte: new Date() } } });
    const { data } = await this.cache.forRead(this.prisma, clinicId);
    if (!expiredIntakeIds(data, days).size) return 0;
    let removed = 0;
    await this.prisma.$transaction(async (tx) => {
      const { version, data: locked, tablesMigrated } = await this.cache.forUpdate(tx, clinicId);
      const next = structuredClone(locked);
      removed = dropExpiredIntake(next, days);
      if (!removed) return;
      const v2 = version + 1;
      await persistNewState(tx, clinicId, locked as unknown as Record<string, unknown>, next as unknown as Record<string, unknown>, tablesMigrated, v2, next.schemaVersion ?? SCHEMA_VERSION);
      await tx.operation.create({
        data: { clinicId, opKey: `intake-purge:${randomUUID()}`, name: "systeme.preinscription.purge", input: { removed, days, at: nowIso() }, userId: "systeme", clientNow: new Date(), status: "ok", resultVersion: v2 },
      });
      this.cache.set(clinicId, v2, next);
    }, { timeout: 15_000 });
    if (removed) this.log.log(`pré-inscriptions : ${removed} demande(s) de plus de ${days} jours effacée(s)`);
    return removed;
  }
}
