// POST /api/assistant : chat et rédaction de Mini Marc.
// POST /api/assistant/transcribe : transcription audio (multipart).
// clinicId/userId viennent UNIQUEMENT du jeton JWT (@CurrentUser) — la clé
// Gemini ne quitte jamais le serveur et le quota est par utilisateur.
import {
  Body, Controller, HttpCode, HttpException, Inject, Post, UploadedFile, UseInterceptors, ValidationPipe,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { AssistantError, ASSISTANT_MESSAGES, ASSISTANT_STATUS } from "@cliva/core";
import { CurrentUser, type AuthUser } from "../auth/current-user.decorator";
import { AssistantChatDto } from "./assistant.dto";
import { AssistantService, type AssistantReply, type UploadedAudio } from "./assistant.service";

const dtoPipe = new ValidationPipe({
  expectedType: AssistantChatDto,
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

const AUDIO_MAX_BYTES = 15 * 1024 * 1024;

/** Traduit une erreur métier en réponse HTTP {error:{code,message}}. */
function toHttp(e: unknown, kind: "chat" | "transcribe"): never {
  if (e instanceof AssistantError) {
    throw new HttpException(
      { error: { code: e.code, message: ASSISTANT_MESSAGES[kind][e.code] } },
      ASSISTANT_STATUS[e.code],
    );
  }
  // Fichier trop gros arrêté par multer avant le service.
  const err = e as { code?: string; name?: string };
  if (err?.code === "LIMIT_FILE_SIZE" || err?.name === "MulterError") {
    throw new HttpException(
      { error: { code: "audio_too_large", message: ASSISTANT_MESSAGES[kind].audio_too_large } },
      ASSISTANT_STATUS.audio_too_large,
    );
  }
  throw e;
}

@Controller("assistant")
export class AssistantController {
  constructor(@Inject(AssistantService) private readonly assistant: AssistantService) {}

  @HttpCode(200)
  @Post()
  async chat(@CurrentUser() auth: AuthUser, @Body(dtoPipe) dto: AssistantChatDto): Promise<AssistantReply> {
    try {
      return await this.assistant.chat(auth, dto);
    } catch (e) {
      toHttp(e, "chat");
    }
  }

  @HttpCode(200)
  @Post("transcribe")
  @UseInterceptors(FileInterceptor("audio", { limits: { fileSize: AUDIO_MAX_BYTES } }))
  async transcribe(@CurrentUser() auth: AuthUser, @UploadedFile() file?: UploadedAudio): Promise<{ text: string }> {
    try {
      return await this.assistant.transcribe(auth, file);
    } catch (e) {
      toHttp(e, "transcribe");
    }
  }
}
