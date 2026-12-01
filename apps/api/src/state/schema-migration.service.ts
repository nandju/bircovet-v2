// Migration automatique des états de clinique écrits par une version plus
// ancienne du schéma métier (v23 → v24 : 12 rôles de clinique + matrice).
//
// Le serveur applique la MÊME chaîne que upgrade() du navigateur — migrateDb,
// module partagé @cliva/core (src/lib/migrations.ts) — au premier chargement
// d'un état plus ancien, dans UNE transaction :
//   1) SELECT … FOR UPDATE (même verrou que les opérations métier),
//   2) copie de l'état d'AVANT dans clinic_snapshots (motif « avant
//      migration vN → vN+1 ») pour pouvoir revenir en arrière,
//   3) état migré écrit avec version+1 et schemaVersion à jour,
//   4) ligne Operation « systeme.migration » (journal idempotent),
//   5) cache rafraîchi : les lectures suivantes voient l'état migré.
import { Inject, Injectable } from "@nestjs/common";
import { migrateDb, SCHEMA_VERSION, type DemoDB } from "@cliva/core";
import { PrismaService } from "../prisma/prisma.service";
import { ClinicStateCache } from "./clinic-state-cache.service";
import { loadStateFromTables, writeAllToTables } from "./clinic-tables";

@Injectable()
export class SchemaMigrationService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ClinicStateCache) private readonly cache: ClinicStateCache,
  ) {}

  /**
   * Appelé avant chaque chargement d'état (GET /api/state, POST /api/ops,
   * création de compte) : migre l'état en base si son schéma est plus ancien
   * que celui du code. Sans effet si l'état est déjà à jour (une lecture
   * de deux colonnes seulement — jamais le JSON d'1 Mo).
   */
  async ensureCurrent(clinicId: string): Promise<void> {
    const row = await this.prisma.clinicState.findUnique({
      where: { clinicId },
      select: { schemaVersion: true },
    });
    if (!row || row.schemaVersion >= SCHEMA_VERSION) return;
    await this.migrate(clinicId);
  }

  /** Migration transactionnelle vN → SCHEMA_VERSION (snapshot + Operation). */
  private async migrate(clinicId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      // Verrou de ligne : sérialise avec les opérations et une éventuelle
      // migration concurrente sur une autre instance de l'API.
      const rows = await tx.$queryRaw<{ version: number; schema_version: number; tables_migrated: boolean; data: DemoDB }[]>`
        SELECT version, schema_version, tables_migrated, data FROM clinic_states WHERE clinic_id = ${clinicId}::uuid FOR UPDATE
      `;
      const cur = rows[0];
      if (!cur) return; // état absent : l'appelant obtiendra son 404 habituel
      const from = cur.schema_version;
      if (typeof from !== "number" || from >= SCHEMA_VERSION) return; // déjà migré entre-temps

      // État courant : tables d'état si la clinique y a été basculée (S7),
      // document data sinon.
      const current = cur.tables_migrated
        ? await loadStateFromTables(tx, clinicId)
        : cur.data;
      const migrated = migrateDb(current);
      const version = cur.version + 1;

      // Copie de l'état AVANT migration : retour arrière possible.
      await tx.clinicSnapshot.create({
        data: {
          clinicId,
          version: cur.version,
          data: current as object,
          reason: `avant migration v${from} → v${SCHEMA_VERSION}`,
        },
      });
      if (cur.tables_migrated) {
        // Réécriture complète : la migration de schéma touche potentiellement
        // toutes les collections — le diff n'apporterait rien.
        await writeAllToTables(tx, clinicId, migrated as unknown as Record<string, unknown>);
        await tx.clinicState.update({
          where: { clinicId },
          data: { version, schemaVersion: SCHEMA_VERSION },
        });
      } else {
        await tx.clinicState.update({
          where: { clinicId },
          data: { version, schemaVersion: SCHEMA_VERSION, data: migrated as object },
        });
      }
      await tx.operation.create({
        data: {
          clinicId,
          opKey: `systeme.migration.v${from}.v${SCHEMA_VERSION}.v${cur.version}`,
          name: "systeme.migration",
          input: { fromSchema: from, toSchema: SCHEMA_VERSION } as object,
          userId: "systeme",
          clientNow: new Date(),
          status: "ok",
          resultVersion: version,
        },
      });
      // L'état migré devient la référence du cache.
      this.cache.set(clinicId, version, migrated);
    }, { timeout: 60_000 }); // réécriture complète des tables sur Neon distant
  }
}
