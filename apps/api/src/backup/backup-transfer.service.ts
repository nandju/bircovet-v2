// Sauvegardes sur les appareils : export, restauration, historique.
//
// - Export : DG (état complet) ; Associé si la matrice lui donne la lecture
//   d'Administration (export FILTRÉ par redactForRole, jamais restaurable).
// - Restauration : DG uniquement, clinicId du JETON. Le fichier est contrôlé
//   (même clinique, schéma connu, migré si plus ancien, compte DG présent),
//   puis dans UNE transaction : verrou FOR UPDATE, copie de l'état actuel
//   dans clinic_snapshots (« avant restauration »), état remplacé (version+1),
//   ligne Operation « systeme.restauration », historique. Le cache est mis à
//   jour ; les autres postes voient la nouvelle version et rechargent.
import { randomUUID } from "node:crypto";
import { BadRequestException, ForbiddenException, Inject, Injectable } from "@nestjs/common";
import {
  canDownloadBackup, canRestoreBackup, checkBackupForRestore, makeEnvelope, redactForRole, SCHEMA_VERSION,
  type BackupEnvelope, type DemoDB, type User,
} from "@cliva/core";
import type { AuthUser } from "../auth/current-user.decorator";
import { PrismaService } from "../prisma/prisma.service";
import { ClinicStateCache } from "../state/clinic-state-cache.service";
import { loadStateFromTables, writeAllToTables } from "../state/clinic-tables";
import { SchemaMigrationService } from "../state/schema-migration.service";

export type BackupKind = "telechargement" | "automatique" | "restauration";

export interface ExportOptions {
  kind: "telechargement" | "automatique";
  device?: string;
  encrypted: boolean;
}

@Injectable()
export class BackupTransferService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ClinicStateCache) private readonly cache: ClinicStateCache,
    @Inject(SchemaMigrationService) private readonly migration: SchemaMigrationService,
  ) {}

  /** Utilisateur de l'état (rôle qui fait foi, pas celui du jeton). */
  private async current(auth: AuthUser): Promise<{ version: number; data: DemoDB; user: User }> {
    await this.migration.ensureCurrent(auth.clinicId);
    const { version, data } = await this.cache.forRead(this.prisma, auth.clinicId);
    const user = data.users.find((u: User) => u.id === auth.userId && u.active);
    if (!user) throw new ForbiddenException("Utilisateur absent de l'état de la clinique");
    return { version, data, user };
  }

  async export(auth: AuthUser, opts: ExportOptions): Promise<BackupEnvelope> {
    const { version, data, user } = await this.current(auth);
    if (!canDownloadBackup(user.roleId, data.settings?.permissions)) throw new ForbiddenException("Sauvegardes réservées à la direction.");
    const redacted = user.roleId !== "dg";
    const envelope = makeEnvelope(redacted ? redactForRole(data, user) : data, { clinicId: auth.clinicId, version, redacted });
    await this.log(auth.clinicId, user, opts.kind, opts.device, opts.encrypted, version);
    return envelope;
  }

  async restore(auth: AuthUser, backup: BackupEnvelope, confirmClinicName: string, device?: string): Promise<{ ok: true; version: number; fromSchema: number; restoredFrom: string }> {
    const { data: current, user } = await this.current(auth);
    if (!canRestoreBackup(user.roleId)) throw new ForbiddenException("Restauration réservée au directeur général.");
    const check = checkBackupForRestore(backup, {
      clinicId: auth.clinicId,
      userId: user.id,
      confirmName: confirmClinicName,
      currentClinicName: current.settings?.clinicName ?? "",
    });
    if (!check.ok) throw new BadRequestException(check.error);

    const version = await this.prisma.$transaction(async (tx) => {
      // Même verrou que les opérations et la migration de schéma.
      const rows = await tx.$queryRaw<{ version: number; tables_migrated: boolean; data: DemoDB }[]>`
        SELECT version, tables_migrated, data FROM clinic_states WHERE clinic_id = ${auth.clinicId}::uuid FOR UPDATE
      `;
      const cur = rows[0];
      if (!cur) throw new BadRequestException("État de la clinique introuvable");
      const next = cur.version + 1;
      // État actuel réel : reconstitué depuis les tables si la clinique y a
      // été basculée (S7) — clinic_states.data est alors inerte.
      const curData = cur.tables_migrated
        ? await loadStateFromTables(tx, auth.clinicId)
        : cur.data;
      await tx.clinicSnapshot.create({
        data: { clinicId: auth.clinicId, version: cur.version, data: curData as object, reason: "avant restauration" },
      });
      if (cur.tables_migrated) {
        // Réécriture complète des tables d'état, dans la même transaction.
        await writeAllToTables(tx, auth.clinicId, check.data as unknown as Record<string, unknown>);
        await tx.clinicState.update({
          where: { clinicId: auth.clinicId },
          data: { version: next, schemaVersion: check.data.schemaVersion ?? SCHEMA_VERSION },
        });
      } else {
        await tx.clinicState.update({
          where: { clinicId: auth.clinicId },
          data: { version: next, schemaVersion: check.data.schemaVersion ?? SCHEMA_VERSION, data: check.data as object },
        });
      }
      await tx.operation.create({
        data: {
          clinicId: auth.clinicId,
          opKey: `systeme.restauration.${randomUUID()}`,
          name: "systeme.restauration",
          input: { exportedAt: backup.exportedAt, backupVersion: backup.version, fromSchema: check.fromSchema, toSchema: check.data.schemaVersion } as object,
          userId: user.id,
          clientNow: new Date(),
          status: "ok",
          resultVersion: next,
        },
      });
      await tx.backupLog.create({
        data: { clinicId: auth.clinicId, userId: user.id, userName: user.name, kind: "restauration", device: device ?? null, encrypted: false, version: next },
      });
      return next;
    }, { timeout: 120_000 }); // réécriture complète des tables sur Neon distant
    this.cache.set(auth.clinicId, version, check.data);
    return { ok: true, version, fromSchema: check.fromSchema, restoredFrom: backup.exportedAt };
  }

  async history(auth: AuthUser) {
    const { user } = await this.current(auth);
    if (!canRestoreBackup(user.roleId)) throw new ForbiddenException("Historique réservé au directeur général.");
    return this.prisma.backupLog.findMany({
      where: { clinicId: auth.clinicId },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: { id: true, createdAt: true, kind: true, userName: true, device: true, encrypted: true, version: true },
    });
  }

  private log(clinicId: string, user: User, kind: BackupKind, device: string | undefined, encrypted: boolean, version: number) {
    return this.prisma.backupLog.create({
      data: { clinicId, userId: user.id, userName: user.name, kind, device: device?.slice(0, 120) ?? null, encrypted, version },
    });
  }
}
