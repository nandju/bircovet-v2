// Portail de pré-inscription : écrit les demandes du public dans l'état du
// cabinet par l'opération SYSTÈME « systeme.preinscription » (même mécanique
// que /ops : verrou FOR UPDATE, version+1, ligne Operation, cache, tables S7),
// puis prévient l'accueil et les soignants par NOTRE Web Push.
//
// Spécification : routes du serveur du Docteur (synchro.ts), réécrites pour un
// seul cabinet. Rien ici ne renvoie de donnée d'un client ou d'un animal
// existant : seul le nom du cabinet, son WhatsApp et la référence reçue.
import { createHash, createHmac, randomBytes } from "node:crypto";
import {
  BadRequestException, ForbiddenException, HttpException, Inject, Injectable,
} from "@nestjs/common";
import {
  cleanPreReg, INTAKE_ROLES, isoLocal, phoneKey, roleIn, SCHEMA_VERSION,
  type AppNotification, type DemoDB, type PreRegistration, type PreRegRequest, type User,
} from "@cliva/core";
import type { AuthUser } from "../auth/current-user.decorator";
import { PrismaService } from "../prisma/prisma.service";
import { PushService } from "../push/push.service";
import { ClinicStateCache } from "../state/clinic-state-cache.service";
import { persistNewState } from "../state/clinic-tables";
import { SchemaMigrationService } from "../state/schema-migration.service";
import { dropExpiredIntake } from "./intake-prune.service";
import { requireIntakeConfig, type IntakeConfig } from "./intake.config";

const serverNowIso = (): string => {
  const d = new Date();
  return `${isoLocal(d)}:${String(d.getSeconds()).padStart(2, "0")}`;
};

/** Plafonds par heure : 6 envois par numéro, 250 au total. */
export const INTAKE_PER_PHONE_HOUR = 6;
export const INTAKE_TOTAL_HOUR = 250;
const HOUR = 3_600_000;
const NONCE = /^[a-f0-9-]{36}$/;
const INVITE = /^[a-f0-9]{64}$/;
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

interface PortalBody {
  action?: string;
  inv?: unknown;
  nonce?: unknown;
  website?: unknown;
  request?: Partial<PreRegRequest>;
}

export interface IntakeHeaders { origin?: string; contentType?: string }

@Injectable()
export class IntakeService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ClinicStateCache) private readonly cache: ClinicStateCache,
    @Inject(SchemaMigrationService) private readonly migration: SchemaMigrationService,
    @Inject(PushService) private readonly push: PushService,
  ) {}

  /* ---------- Route publique ---------- */

  async portal(headers: IntakeHeaders, body: unknown): Promise<Record<string, unknown>> {
    const cfg = requireIntakeConfig();
    if (headers.origin !== cfg.origin || !String(headers.contentType ?? "").startsWith("application/json")) {
      throw new ForbiddenException("Origine refusée.");
    }
    const data = (body && typeof body === "object" && !Array.isArray(body) ? body : {}) as PortalBody;
    if (data.action === "info") {
      const clinic = await this.prisma.clinic.findUnique({ where: { id: cfg.clinicId }, select: { name: true } });
      if (!clinic) throw new BadRequestException("Clinique indisponible.");
      return { clinic: clinic.name, whatsapp: cfg.whatsapp, origin: cfg.origin };
    }
    if (data.action !== "submit") throw new BadRequestException("Demande invalide.");
    return this.submit(cfg, data);
  }

  private async submit(cfg: IntakeConfig, data: PortalBody): Promise<Record<string, unknown>> {
    const req = data.request;
    if (
      data.website || !req || typeof req !== "object" || req.consent !== true || !Array.isArray(req.animals) ||
      req.animals.length > 10 || !req.animals.every((a) => a && typeof a.species === "string") ||
      typeof data.nonce !== "string" || !NONCE.test(data.nonce)
    ) throw new BadRequestException("Demande invalide.");
    const inv = data.inv;
    if (inv !== undefined && inv !== null && inv !== "" && (typeof inv !== "string" || !INVITE.test(inv))) {
      throw new BadRequestException("Invitation invalide.");
    }
    const invite = typeof inv === "string" && inv ? inv : "";
    const now = serverNowIso();
    const cleaned = cleanPreReg({ ...req, id: "", createdAt: now }, now);
    if (typeof cleaned === "string") throw new BadRequestException(cleaned);
    const phone = phoneKey(cleaned.owner.phone);
    if (!/^\d{8,15}$/.test(phone)) throw new BadRequestException("Téléphone invalide.");

    // Référence idempotente : le même dossier rejoué donne la même référence.
    const id = "PRE-" + createHmac("sha256", cfg.key)
      .update(JSON.stringify([cfg.clinicId, data.nonce, cleaned.owner, cleaned.animals, cleaned.reason, cleaned.urgent, cleaned.atHome, cleaned.preferredDate, invite]))
      .digest("hex").slice(0, 24);
    const receipt = { id, origin: cfg.origin, whatsapp: cfg.whatsapp };

    await this.migration.ensureCurrent(cfg.clinicId);
    // Lecture rapide (cache) : une demande déjà reçue est rejouée sans verrou.
    if ((await this.cache.forRead(this.prisma, cfg.clinicId)).data.preRegistrations?.some((x) => x.id === id)) return receipt;

    const written: { before?: DemoDB; after?: DemoDB } = {};
    await this.prisma.$transaction(async (tx) => {
      const { version, data: current, tablesMigrated } = await this.cache.forUpdate(tx, cfg.clinicId);
      if (current.preRegistrations?.some((x) => x.id === id)) return; // rejeu concurrent
      const recent = (current.preRegistrations ?? []).filter((x) => Date.parse(x.receivedAt) > Date.now() - HOUR);
      if (recent.length >= INTAKE_TOTAL_HOUR || recent.filter((x) => phoneKey(x.request.owner.phone) === phone).length >= INTAKE_PER_PHONE_HOUR) {
        throw new HttpException("Réessayez plus tard ou appelez la clinique.", 429);
      }
      if (invite) {
        const used = await tx.intakeInvite.deleteMany({ where: { clinicId: cfg.clinicId, digest: sha256(invite), expiresAt: { gt: new Date() } } });
        if (!used.count) throw new BadRequestException("Invitation expirée ou déjà utilisée.");
      }
      const request: PreRegRequest = { ...cleaned, id };
      const next = structuredClone(current);
      dropExpiredIntake(next, cfg.days);
      const known = next.clients.filter((c) => !c.isWalkIn && c.status === "actif" && phoneKey(c.phone) === phone);
      const row: PreRegistration = { id, request, receivedAt: now, status: "a_traiter", knownClientId: known.length === 1 ? known[0].id : undefined };
      (next.preRegistrations ??= []).unshift(row);
      const notification: AppNotification = {
        id: "intake:" + id, date: now, title: request.urgent ? "Urgence déclarée à vérifier" : "Nouvelle pré-inscription",
        body: "Demande reçue · " + id, link: "/clients/inscriptions?ref=" + id, level: request.urgent ? "alerte" : "info",
        read: false, push: true, toRoles: ["dg", "accueil", "vet", "assistant"],
      };
      next.notifications.unshift(notification);
      const v2 = version + 1;
      await persistNewState(
        tx, cfg.clinicId, current as unknown as Record<string, unknown>, next as unknown as Record<string, unknown>,
        tablesMigrated, v2, next.schemaVersion ?? SCHEMA_VERSION,
      );
      await tx.operation.create({
        data: { clinicId: cfg.clinicId, opKey: `intake:${id}`, name: "systeme.preinscription", input: { id }, userId: "public", clientNow: new Date(), status: "ok", resultVersion: v2 },
      });
      this.cache.set(cfg.clinicId, v2, next);
      written.before = current;
      written.after = next;
    }, { timeout: 15_000 });
    // Notification push APRÈS la validation de l'écriture (préférences de chacun respectées par PushService).
    if (written.before && written.after) void this.push.dispatch(cfg.clinicId, written.before, written.after);
    return receipt;
  }

  /* ---------- Routes du personnel (jeton) ---------- */

  /** Le jeton doit être celui d'un membre actif de l'accueil ou du soin, dans CE cabinet. */
  private async staff(auth: AuthUser, cfg: IntakeConfig): Promise<void> {
    if (auth.clinicId !== cfg.clinicId) throw new ForbiddenException("Accès refusé.");
    const { data } = await this.cache.forRead(this.prisma, cfg.clinicId);
    const user = data.users.find((u: User) => u.id === auth.userId);
    if (!user || !user.active || !roleIn(user.roleId, INTAKE_ROLES)) throw new ForbiddenException("Accès refusé.");
  }

  async config(auth: AuthUser): Promise<{ link: string; whatsapp: string; sms: false }> {
    const cfg = requireIntakeConfig();
    await this.staff(auth, cfg);
    // Vérification SMS (Twilio) volontairement non activée.
    return { link: cfg.origin + "/inscription", whatsapp: cfg.whatsapp, sms: false };
  }

  async invitation(auth: AuthUser): Promise<{ link: string }> {
    const cfg = requireIntakeConfig();
    await this.staff(auth, cfg);
    const token = randomBytes(32).toString("hex");
    await this.prisma.intakeInvite.create({ data: { clinicId: cfg.clinicId, digest: sha256(token), expiresAt: new Date(Date.now() + 24 * HOUR) } });
    return { link: cfg.origin + "/inscription#inv=" + token };
  }
}
