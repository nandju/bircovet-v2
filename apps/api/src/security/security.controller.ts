// Journal des connexions : GET /api/security/login-events — DG uniquement, filtres date / compte / type / résultat.
import { Controller, ForbiddenException, Get, Inject, Query } from "@nestjs/common";
import type { User } from "@cliva/core";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { PrismaService } from "../prisma/prisma.service";
import { ClinicStateCache } from "../state/clinic-state-cache.service";
import { SchemaMigrationService } from "../state/schema-migration.service";
import type { Prisma } from "../generated/prisma/client";

const PAGE = 100;

@Controller("security")
export class SecurityController {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ClinicStateCache) private readonly cache: ClinicStateCache,
    @Inject(SchemaMigrationService) private readonly migration: SchemaMigrationService,
  ) {}

  @Get("login-events")
  async list(
    @CurrentUser() auth: AuthUser,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("email") email?: string,
    @Query("kind") kind?: string,
    @Query("result") result?: string,
    @Query("page") page?: string,
  ) {
    await this.migration.ensureCurrent(auth.clinicId);
    const { data } = await this.cache.forRead(this.prisma, auth.clinicId);
    const me = data.users.find((u: User) => u.id === auth.userId);
    if (!me || me.roleId !== "dg") throw new ForbiddenException("Réservé au directeur général.");

    const where: Prisma.LoginEventWhereInput = { clinicId: auth.clinicId };
    const range: { gte?: Date; lt?: Date } = {};
    if (from && !Number.isNaN(Date.parse(from))) range.gte = new Date(`${from.slice(0, 10)}T00:00:00`);
    if (to && !Number.isNaN(Date.parse(to))) range.lt = new Date(new Date(`${to.slice(0, 10)}T00:00:00`).getTime() + 86_400_000);
    if (range.gte || range.lt) where.createdAt = range;
    if (email?.trim()) where.email = { contains: email.trim(), mode: "insensitive" };
    if (kind) where.kind = kind;
    if (result) where.result = result;
    const p = Math.max(0, Number(page) || 0);
    const [rows, total] = await Promise.all([
      this.prisma.loginEvent.findMany({ where, orderBy: { createdAt: "desc" }, skip: p * PAGE, take: PAGE }),
      this.prisma.loginEvent.count({ where }),
    ]);
    return {
      total,
      page: p,
      pageSize: PAGE,
      events: rows.map((r) => ({ id: r.id, at: r.createdAt.toISOString(), email: r.email, userId: r.userId, kind: r.kind, result: r.result, ip: r.ip, device: r.device, detail: r.detail })),
    };
  }
}
