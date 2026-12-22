// Fiches du soir (« Rapports individuels ») — produites par le SERVEUR,
// jamais par les navigateurs : en mode connecté, l'intervalle du front ne
// tourne pas (src/context/DemoStoreContext.tsx) et aucune opération
// automatique ne part vers /api/ops.
//
// Déclencheurs, au plus une tentative par jour cible et par processus :
//   a) GET /api/health/live (cron-job.org toutes les 10 min) — contrôle en
//      mémoire, AUCUNE requête si le jour a déjà été tenté ;
//   b) en secours, premier chargement de l'état (GET /api/state) par le DG.
//
// clCloseDay choisit le jour : avant 20 h UTC (Abidjan = UTC) il clôt la
// veille si elle manque, après 20 h il clôt le jour même. Idempotent : la
// fiche existe déjà → aucune écriture, aucune version, aucune notification.
// Sans DG actif, rien n'est créé.
import { randomUUID } from "node:crypto";
import { Inject, Injectable, Logger } from "@nestjs/common";
import { clCloseDay, isoLocal, SCHEMA_VERSION, type DemoDB } from "@cliva/core";
import { PrismaService } from "../prisma/prisma.service";
import { PushService } from "../push/push.service";
import { ClinicStateCache } from "../state/clinic-state-cache.service";
import { persistNewState } from "../state/clinic-tables";
import { SchemaMigrationService } from "../state/schema-migration.service";

const CLOSE_OP = "systeme.fiches-du-soir";
const CLOSE_HOUR_UTC = 20; // 20 h UTC = 20 h à Abidjan (pas de décalage horaire)

const nowIso = (d: Date): string => `${isoLocal(d)}:${String(d.getSeconds()).padStart(2, "0")}`;

/** Jour que clCloseDay clôturerait à l'instant `at` (même règle que le métier). */
export const expectedBriefDay = (at: Date, hour = CLOSE_HOUR_UTC): string => {
  const d = new Date(at);
  if (d.getUTCHours() < hour) d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

@Injectable()
export class BriefsCloseService {
  private readonly log = new Logger(BriefsCloseService.name);
  private readonly attempted = new Map<string, string>(); // clinicId → dernier jour cible tenté
  private readonly running = new Set<string>(); // clinicId en cours d'écriture

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ClinicStateCache) private readonly cache: ClinicStateCache,
    @Inject(SchemaMigrationService) private readonly migration: SchemaMigrationService,
    @Inject(PushService) private readonly push: PushService,
  ) {}

  /** Route de vie : liste des cabinets (requête légère) puis déclenchement non bloquant. */
  tickAll(): void {
    void this.prisma.clinicState
      .findMany({ select: { clinicId: true } })
      .then((rows) => {
        for (const { clinicId } of rows) this.maybeClose(clinicId);
      })
      .catch((e: unknown) => this.log.warn(`fiches du soir : ${e instanceof Error ? e.message : e}`));
  }

  /** Une tentative par jour cible et par processus — sinon aucune requête. */
  maybeClose(clinicId: string, at = new Date()): void {
    const day = expectedBriefDay(at);
    if (this.attempted.get(clinicId) === day || this.running.has(clinicId)) return;
    this.attempted.set(clinicId, day);
    this.running.add(clinicId);
    void this.close(clinicId, at)
      .catch((e: unknown) => {
        // Échec : une nouvelle tentative reste possible au prochain appel.
        if (this.attempted.get(clinicId) === day) this.attempted.delete(clinicId);
        this.log.warn(`fiche du soir ${clinicId.slice(0, 8)}… : ${e instanceof Error ? e.message : e}`);
      })
      .finally(() => {
        this.running.delete(clinicId);
      });
  }

  /**
   * Clôture la journée si nécessaire (verrou FOR UPDATE, version+1, ligne
   * Operation, cache, tables S7). Renvoie le jour clôturé ou null (déjà
   * faite / pas de DG actif). Public pour les tests e2e (instant contrôlé).
   */
  async close(clinicId: string, at = new Date()): Promise<string | null> {
    const day = expectedBriefDay(at);
    // La montée de schéma doit avoir eu lieu AVANT l'écriture (comme le scan d'alertes).
    await this.migration.ensureCurrent(clinicId);
    const written: { value?: { before: DemoDB; after: DemoDB } } = {};
    await this.prisma.$transaction(
      async (tx) => {
        const { version, data, tablesMigrated } = await this.cache.forUpdate(tx, clinicId);
        if (data.staffBriefs?.some((b: { day: string }) => b.day === day)) return; // idempotent
        const opKey = `fiches-du-soir:${day}`;
        // Le journal Operation fait foi : s'il existe déjà (état restauré ou
        // réécrit sans la fiche), on recrée la fiche SANS nouvelle ligne —
        // l'unicité (clinic_id, op_key) ne doit jamais faire échouer la clôture.
        const alreadyLogged = await tx.operation.findUnique({
          where: { clinicId_opKey: { clinicId, opKey } },
          select: { id: true },
        });
        const next = structuredClone(data);
        if (!clCloseDay(next, nowIso(at), CLOSE_HOUR_UTC)) return; // pas de DG actif
        const v2 = version + 1;
        await persistNewState(
          tx,
          clinicId,
          data as unknown as Record<string, unknown>,
          next as unknown as Record<string, unknown>,
          tablesMigrated,
          v2,
          next.schemaVersion ?? SCHEMA_VERSION,
        );
        if (!alreadyLogged) {
          await tx.operation.create({
            data: {
              clinicId,
              opKey,
              name: CLOSE_OP,
              input: { day },
              userId: "systeme",
              clientNow: at,
              status: "ok",
              resultVersion: v2,
            },
          });
        }
        this.cache.set(clinicId, v2, next);
        written.value = { before: data, after: next };
        this.log.log(`fiche du soir ${day} créée — état v${v2}`);
      },
      { timeout: 15_000 },
    );
    if (written.value) await this.push.dispatch(clinicId, written.value.before, written.value.after);
    return written.value ? day : null;
  }
}
