// GET /api/backup/export : téléchargement de l'état complet de SA clinique
// en JSON — réservé au DG (sauvegarde à la demande, complément des copies
// quotidiennes automatiques dans clinic_snapshots).
import { Controller, ForbiddenException, Get, Inject, NotFoundException, Res } from "@nestjs/common";
import type { Response } from "express";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { PrismaService } from "../prisma/prisma.service";

@Controller("backup")
export class BackupController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Get("export")
  async export(@CurrentUser() auth: AuthUser, @Res() res: Response): Promise<void> {
    if (auth.roleId !== "dg") throw new ForbiddenException("Réservé à la direction");
    const state = await this.prisma.clinicState.findUnique({
      where: { clinicId: auth.clinicId },
      select: { version: true, data: true },
    });
    if (!state) throw new NotFoundException("État de la clinique introuvable");
    const day = new Date().toISOString().slice(0, 10);
    res.set({
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="cliva-sauvegarde-${day}.json"`,
    });
    res.send(JSON.stringify({ exportedAt: new Date().toISOString(), version: state.version, data: state.data }));
  }
}
