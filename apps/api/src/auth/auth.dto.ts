// Corps de requêtes du module auth, validés par le ValidationPipe global
// (whitelist: les champs inconnus sont rejetés).
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from "class-validator";

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  password!: string;

  /** Code à 6 chiffres de l'application d'authentification, ou code de secours (si la double authentification est active). */
  @IsOptional()
  @IsString()
  @MaxLength(20)
  code?: string;
}

export class TwoFactorCodeDto {
  @IsString()
  @MaxLength(20)
  code!: string;
}

export class TwoFactorDisableDto {
  @IsString()
  password!: string;

  @IsString()
  @MaxLength(20)
  code!: string;
}

export class ForgotDto {
  @IsEmail()
  email!: string;
}

export class ResetWithCodeDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  code!: string;

  // 10 caractères minimum (même politique que le changement de mot de passe).
  @IsString()
  @MinLength(10)
  nouveauMotDePasse!: string;
}

export class ChangePasswordDto {
  @IsString()
  oldPassword!: string;

  // Politique demandée : 10 caractères minimum.
  @IsString()
  @MinLength(10)
  newPassword!: string;
}
