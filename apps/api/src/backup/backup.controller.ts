// Sauvegardes de SA clinique (clinicId du jeton uniquement) :
//   GET  /api/backup/export?kind=&device=&encrypted=   fichier JSON (DG ; Associé si autorisé)
//   POST /api/backup/restore                           restauration (DG)
//   GET  /api/backup/history                           historique (DG)
// Complément des copies quotidiennes automatiques dans clinic_snapshots.
import { Body, Controller, Get, HttpCode, Inject, Post, Query, Res, ValidationPipe } from "@nestjs/common";
import type { Response } from "express";
import { backupFileName, type BackupEnvelope } from "@cliva/core";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { BackupTransferService } from "./backup-transfer.service";
import { ExportQueryDto, RestoreDto } from "./backup.dto";

const pipe = (expectedType: new () => object) =>
  new ValidationPipe({ expectedType, whitelist: true, forbidNonWhitelisted: true, transform: true });

@Controller("backup")
export class BackupController {
  constructor(@Inject(BackupTransferService) private readonly backups: BackupTransferService) {}

  @Get("export")
  async export(@CurrentUser() auth: AuthUser, @Query(pipe(ExportQueryDto)) q: ExportQueryDto, @Res() res: Response): Promise<void> {
    const envelope = await this.backups.export(auth, {
      kind: q.kind === "automatique" ? "automatique" : "telechargement",
      device: q.device,
      encrypted: q.encrypted === "1",
    });
    res.set({
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${backupFileName()}"`,
      "Cache-Control": "no-store",
    });
    res.send(JSON.stringify(envelope));
  }

  @HttpCode(200)
  @Post("restore")
  restore(@CurrentUser() auth: AuthUser, @Body(pipe(RestoreDto)) dto: RestoreDto) {
    return this.backups.restore(auth, dto.backup as unknown as BackupEnvelope, dto.confirmClinicName, dto.device);
  }

  @Get("history")
  history(@CurrentUser() auth: AuthUser) {
    return this.backups.history(auth);
  }
}
