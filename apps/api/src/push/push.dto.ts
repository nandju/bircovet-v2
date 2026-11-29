// Corps des routes push, validés par des pipes explicites (tsx n'émet pas
// les métadonnées de types : expectedType est indiqué dans le contrôleur).
import { Type } from "class-transformer";
import {
  IsBoolean, IsNumber, IsObject, IsOptional, IsString, IsUrl, Matches, Max, MaxLength, Min, ValidateNested,
} from "class-validator";

const BASE64URL = /^[A-Za-z0-9_-]+=*$/;

export class PushKeysDto {
  @IsString()
  @MaxLength(200)
  @Matches(BASE64URL)
  p256dh!: string;

  @IsString()
  @MaxLength(100)
  @Matches(BASE64URL)
  auth!: string;
}

export class SubscribeDto {
  @IsUrl({ protocols: ["https"], require_protocol: true })
  @MaxLength(1000)
  endpoint!: string;

  @ValidateNested()
  @Type(() => PushKeysDto)
  keys!: PushKeysDto;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  device?: string;
}

export class UnsubscribeDto {
  @IsString()
  @MaxLength(1000)
  endpoint!: string;
}

export class NotificationPrefsDto {
  @IsBoolean()
  sound!: boolean;

  @IsNumber()
  @Min(0)
  @Max(1)
  volume!: number;

  // Contenu borné ensuite par normalizePrefs (clés connues, booléens).
  @IsObject()
  types!: Record<string, boolean>;
}
