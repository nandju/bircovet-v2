// Paramètres des routes de sauvegarde (pipes explicites : tsx n'émet pas
// les métadonnées de types).
import { IsIn, IsObject, IsOptional, IsString, MaxLength } from "class-validator";

export class ExportQueryDto {
  @IsOptional()
  @IsIn(["telechargement", "automatique"])
  kind?: "telechargement" | "automatique";

  @IsOptional()
  @IsString()
  @MaxLength(120)
  device?: string;

  @IsOptional()
  @IsIn(["0", "1"])
  encrypted?: "0" | "1";
}

export class RestoreDto {
  // Enveloppe complète (déchiffrée dans le navigateur) : contrôlée en
  // profondeur par checkBackupForRestore (clinique, schéma, contenu).
  @IsObject()
  backup!: Record<string, unknown>;

  @IsString()
  @MaxLength(200)
  confirmClinicName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  device?: string;
}
