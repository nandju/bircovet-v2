// Mini Marc en mode API : le contexte envoyé à Gemini est construit ICI,
// côté serveur, à partir de redactForRole(état, utilisateur) — un rôle sans
// accès aux salaires ne peut jamais en obtenir via l'IA, et seules les
// fiches des modules lisibles par le rôle entrent dans le catalogue.
// La clé GEMINI_API_KEY vit uniquement dans l'environnement de l'API
// (jamais dans Vercel ni dans le navigateur).
import { ForbiddenException, Inject, Injectable } from "@nestjs/common";
import {
  assistantChat,
  AssistantError,
  buildAssistantCatalog,
  rateLimit,
  redactForRole,
  resolveAssistantAction,
  transcribeAudio,
  type User,
} from "@cliva/core";
import type { AuthUser } from "../auth/current-user.decorator";
import { PrismaService } from "../prisma/prisma.service";
import { ClinicStateCache } from "../state/clinic-state-cache.service";
import { SchemaMigrationService } from "../state/schema-migration.service";
import type { AssistantChatDto } from "./assistant.dto";

/** Quota demandé : 30 requêtes par minute et par utilisateur (par type). */
const PER_USER_LIMIT = 30;

/** Fichier audio reçu par le FileInterceptor (multer en mémoire). */
export interface UploadedAudio {
  buffer: Buffer;
  mimetype: string;
  size: number;
  originalname: string;
}

export interface AssistantReply {
  reply: { type: string; text: string };
  action: { key: string; label: string; path: string } | null;
  /** Outil de lecture demandé par le modèle (type « donnees ») : exécuté dans le navigateur, avec les droits de la personne. */
  tool?: { key: string; args: object } | null;
}

@Injectable()
export class AssistantService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ClinicStateCache) private readonly cache: ClinicStateCache,
    @Inject(SchemaMigrationService) private readonly migration: SchemaMigrationService,
  ) {}

  /** Chat + rédaction : POST /api/assistant. */
  async chat(auth: AuthUser, dto: AssistantChatDto): Promise<AssistantReply> {
    rateLimit("chat", `u:${auth.userId}`, PER_USER_LIMIT);

    // Migration éventuelle puis lecture (cache) — mêmes garde-fous que /state.
    await this.migration.ensureCurrent(auth.clinicId);
    const { data } = await this.cache.forRead(this.prisma, auth.clinicId);
    const user = data.users.find((u: User) => u.id === auth.userId);
    if (!user) throw new ForbiddenException("Utilisateur absent de l'état de la clinique");

    // Contexte STRICTEMENT limité aux droits du rôle : redactForRole retire
    // salaires, platform, demoPassword et les données confidentielles ; le
    // catalogue ne contient que les écrans et fiches lisibles (matrice).
    const perms = data.settings?.permissions;
    const redacted = redactForRole(data, user);
    const catalog = buildAssistantCatalog(perms, user.roleId, redacted);

    const reply = await assistantChat(dto.messages, user.roleId, { catalog, clinicIndex: true });
    const action = resolveAssistantAction(reply.actionKey, catalog, perms, user.roleId, redacted.settings?.subRoles);
    return {
      reply: { type: action ? "navigation" : reply.type, text: reply.text },
      action: action ? { key: action.key, label: action.label, path: action.path } : null,
      tool: reply.tool ?? null,
    };
  }

  /** Transcription audio : POST /api/assistant/transcribe (mémoire, non conservé). */
  async transcribe(auth: AuthUser, file: UploadedAudio | undefined): Promise<{ text: string }> {
    rateLimit("transcribe", `u:${auth.userId}`, PER_USER_LIMIT);
    if (!file?.buffer?.length) throw new AssistantError("bad_input");
    const mime = (file.mimetype || "audio/webm").split(";")[0].trim().toLowerCase();
    const text = await transcribeAudio(file.buffer, mime);
    return { text };
  }
}
