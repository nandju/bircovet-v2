// Alertes d'agenda (v114) — produites par le SERVEUR, jamais par les
// navigateurs : runAgendaAlerts ne part plus d'un poste vers /api/ops
// (la boucle de 30 s du client a été retirée d'AlertCenter ; les écrans ne
// font qu'AFFICHER les alertes reçues — AgendaPopups, DeviceAlerts).
//
// Déclencheurs :
//   a) GET /api/health/live (cron-job.org toutes les 10 min) — garde mémoire
//      légère : une tentative par tranche de 5 minutes et par cabinet ;
//   b) en secours, premier chargement de l'état (GET /api/state) par le DG.
//
// Économie : l'état est d'abord lu SANS verrou (cache/version) ; la
// transaction FOR UPDATE + écriture n'a lieu QUE si agendaDelta signale du
// nouveau (alerte à envoyer ou à retirer). Sinon : aucune écriture, aucune
// version, aucune ligne Operation — c'est ce qui garde le test anti-boucle
// à 0. Idempotence : identifiants fixes des alertes + agendaAlertLog, et
// opKey déterministe par tranche de 5 minutes (un rejeu ne recrée rien).
import { randomUUID } from "node:crypto";
import { Inject, Injectable, Logger } from "@nestjs/common";
import {
  agendaDelta, executeService, isoLocal, refreshDerived, runAgendaAlerts, SCHEMA_VERSION,
  type ActionCtx, type DemoDB, type ServiceResult, type User,
} from "@cliva/core";
import { PrismaService } from "../prisma/prisma.service";
import { PushService } from "../push/push.service";
import { ClinicStateCache } from "../state/clinic-state-cache.service";
import { persistNewState } from "../state/clinic-tables";
import { SchemaMigrationService } from "../state/schema-migration.service";

const AGENDA_OP = "systeme.alertes-agenda";
const BUCKET_MIN = 5; // plus petit pas d'alerte (MINUTE_CHOICES) : tranche de 5 min

const nowIso = (d: Date): string => `${isoLocal(d)}:${String(d.getSeconds()).padStart(2, "0")}`;
const bucketOf = (d: Date): string => `${d.toISOString().slice(0, 15)}${Math.floor(d.getUTCMinutes() / BUCKET_MIN) * BUCKET_MIN}`;

@Injectable()
export class AgendaAlertsService {
  private readonly log = new Logger(AgendaAlertsService.name);
  private readonly attempted = new Map<string, string>(); // clinicId → tranche tentée
  private readonly running = new Set<string>();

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
        for (const { clinicId } of rows) this.maybeScan(clinicId);
      })
      .catch((e: unknown) => this.log.warn(`alertes agenda : ${e instanceof Error ? e.message : e}`));
  }

  /** Une tentative par tranche de 5 min et par processus — sinon aucune requête. */
  maybeScan(clinicId: string, at = new Date()): void {
    const bucket = bucketOf(at);
    if (this.attempted.get(clinicId) === bucket || this.running.has(clinicId)) return;
    this.attempted.set(clinicId, bucket);
    this.running.add(clinicId);
    void this.scan(clinicId, at)
      .catch((e: unknown) => {
        if (this.attempted.get(clinicId) === bucket) this.attempted.delete(clinicId);
        this.log.warn(`alertes agenda ${clinicId.slice(0, 8)}… : ${e instanceof Error ? e.message : e}`);
      })
      .finally(() => {
        this.running.delete(clinicId);
      });
  }

  /**
   * Envoie les alertes d'agenda dues / retire les obsolètes. Lecture légère
   * d'abord ; écriture (verrou FOR UPDATE, version+1, ligne Operation) seulement
   * s'il y a du nouveau. Renvoie le nombre d'alertes ajoutées, ou 0.
   */
  async scan(clinicId: string, at = new Date()): Promise<number> {
    await this.migration.ensureCurrent(clinicId);
    const now = nowIso(at);
    // 1) Lecture légère : agendaDelta sur l'état courant (cache/version relue).
    const current = await this.cache.forRead(this.prisma, clinicId);
    if (!agendaDelta(current.data, now).add.length && !agendaDelta(current.data, now).drop.length) return 0;
    // 2) Quelque chose à faire : transaction verrouillée (l'état est relu dedans).
    const opKey = `alertes-agenda:${bucketOf(at)}`;
    const written: { value?: { before: DemoDB; after: DemoDB; added: number } } = {};
    await this.prisma.$transaction(
      async (tx) => {
        const { version, data, tablesMigrated } = await this.cache.forUpdate(tx, clinicId);
        if (!agendaDelta(data, now).add.length && !agendaDelta(data, now).drop.length) return;
        const actor = data.users.find((u: User) => u.roleId === "dg" && u.active) ?? data.users[0];
        if (!actor) return;
        const ctx: ActionCtx = {
          user: actor,
          establishmentId: actor.establishmentId,
          offline: false,
          now,
          opKey: randomUUID(),
        };
        const result = executeService(
          runAgendaAlerts as (db: DemoDB, c: ActionCtx, input: unknown) => ServiceResult<unknown>,
          data,
          ctx,
          {},
        );
        if (!result.ok) return;
        const added = Number(result.data ?? 0);
        const newData = refreshDerived(result.db, ctx.now.slice(0, 10));
        const v2 = version + 1;
        await persistNewState(
          tx,
          clinicId,
          data as unknown as Record<string, unknown>,
          newData as unknown as Record<string, unknown>,
          tablesMigrated,
          v2,
          newData.schemaVersion ?? SCHEMA_VERSION,
        );
        // Journal : opKey déterministe par tranche — si la ligne existe déjà
        // (état restauré), on n'en crée pas une seconde.
        const alreadyLogged = await tx.operation.findUnique({
          where: { clinicId_opKey: { clinicId, opKey } },
          select: { id: true },
        });
        if (!alreadyLogged) {
          await tx.operation.create({
            data: {
              clinicId,
              opKey,
              name: AGENDA_OP,
              input: { added },
              userId: "systeme",
              clientNow: at,
              status: "ok",
              resultVersion: v2,
            },
          });
        }
        this.cache.set(clinicId, v2, newData);
        written.value = { before: data, after: newData, added };
        this.log.log(`alertes agenda ${clinicId.slice(0, 8)}… : +${added} alerte(s) — état v${v2}`);
      },
      { timeout: 15_000 },
    );
    // Notifications d'agenda nouvelles → push Web Push (préférences respectées).
    if (written.value) await this.push.dispatch(clinicId, written.value.before, written.value.after);
    return written.value?.added ?? 0;
  }
}
