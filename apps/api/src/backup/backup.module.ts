// Module de sauvegarde : tâche quotidienne (snapshots) + export, restauration
// et historique des sauvegardes faites sur les appareils.
import { Module } from "@nestjs/common";
import { StateModule } from "../state/state.module";
import { BackupController } from "./backup.controller";
import { BackupService } from "./backup.service";
import { BackupTransferService } from "./backup-transfer.service";

@Module({ imports: [StateModule], controllers: [BackupController], providers: [BackupService, BackupTransferService] })
export class BackupModule {}
