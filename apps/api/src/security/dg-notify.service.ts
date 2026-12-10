// Notification (liste + push) aux DG d'une clinique, écrite dans l'état avec le même verrou/version qu'une opération.
// Ne lève jamais : une alerte de sécurité ne doit pas bloquer l'action qui l'a déclenchée.
import { Inject, Injectable, Logger } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { isoLocal, SCHEMA_VERSION, type AppNotification, type DemoDB } from "@cliva/core";
import { PrismaService } from "../prisma/prisma.service";
import { PushService } from "../push/push.service";
import { ClinicStateCache } from "../state/clinic-state-cache.service";
import { persistNewState } from "../state/clinic-tables";
import { SchemaMigrationService } from "../state/schema-migration.service";

@Injectable()
export class DgNotifyService {
  private readonly log = new Logger(DgNotifyService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ClinicStateCache) private readonly cache: ClinicStateCache,
    @Inject(SchemaMigrationService) private readonly migration: SchemaMigrationService,
    @Inject(PushService) private readonly push: PushService,
  ) {}

  async notifyDgs(clinicId: string, n: { title: string; body: string; link: string; level?: AppNotification["level"] }): Promise<void> {
    try {
      await this.migration.ensureCurrent(clinicId);
      const written: { value?: { before: DemoDB; after: DemoDB } } = {};
      await this.prisma.$transaction(async (tx) => {
        const { version, data, tablesMigrated } = await this.cache.forUpdate(tx, clinicId);
        const next = structuredClone(data);
        const note: AppNotification = {
          id: `ntf-sec-${randomUUID().slice(0, 8)}`,
          date: `${isoLocal(new Date())}:00`,
          read: false,
          title: n.title,
          body: n.body,
          level: n.level ?? "alerte",
          link: n.link,
          toRoles: ["dg"],
          push: true,
        };
        next.notifications = [note, ...next.notifications].slice(0, 100);
        await persistNewState(tx, clinicId, data as unknown as Record<string, unknown>, next as unknown as Record<string, unknown>, tablesMigrated, version + 1, next.schemaVersion ?? SCHEMA_VERSION);
        this.cache.set(clinicId, version + 1, next);
        written.value = { before: data, after: next };
      }, { timeout: 15_000 });
      if (written.value) void this.push.dispatch(clinicId, written.value.before, written.value.after);
    } catch (e) {
      this.log.warn(`alerte DG ignorée : ${(e as Error).message}`);
    }
  }
}
