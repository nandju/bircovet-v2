import { catalogForModel, isKnownActionKey } from "./actions";
import { cleanArgs, isToolKey, toolAllowed, toolCatalogForModel, type ToolArgs, type ToolKey } from "./tools";
import type { RoleId } from "../types";

/**
 * Accès serveur à DeepSeek pour CLIVA AI (conversation, rédaction, dictée).
 * ⚠️ Serveur uniquement — la clé API ne quitte jamais ce module et n'est
 * jamais exposée dans les réponses, les erreurs ou les journaux.
 * Utilisé par le serveur Cliva (module « assistant », avec connexion) et, en démonstration, par les routes /api/assistant.
 *
 * Configuration (variables d'environnement) :
 *   DEEPSEEK_API_KEY   — requise (https://platform.deepseek.com/api_keys)
 *   DEEPSEEK_MODEL     — défaut : deepseek-flash
 *   DEEPSEEK_BASE_URL  — défaut : https://api.deepseek.com
 *
 * Données envoyées : le texte de la conversation (12 derniers messages au plus) ou l'audio dicté, jamais la base
 * de la clinique. Pour une question sur l'activité, le modèle demande un OUTIL (clé + arguments) ; Cliva l'exécute
 * avec les droits de l'utilisateur et renvoie seulement son résultat court. L'audio n'est pas conservé par Cliva.
 */

export const CHAT_MODEL = () => process.env.DEEPSEEK_MODEL?.trim() || "deepseek-flash";
const BASE_URL = () => (process.env.DEEPSEEK_BASE_URL?.trim() || "https://api.deepseek.com").replace(/\/+$/, "");
const apiKey = () => process.env.DEEPSEEK_API_KEY?.trim() ?? "";

export function isConfigured(): boolean {
  return Boolean(apiKey());
}

/* ----------------------------- Erreurs mappées ----------------------------- */

export type AssistantErrorCode =
  | "not_configured"
  | "invalid_key"
  | "model_unavailable"
  | "quota"
  | "timeout"
  | "invalid_response"
  | "rate_limited"
  | "bad_input"
  | "no_speech"
  | "audio_too_large"
  | "unsupported_format"
  | "upstream";

export class AssistantError extends Error {
  code: AssistantErrorCode;
  constructor(code: AssistantErrorCode, cause?: unknown) {
    super(code);
    this.code = code;
    if (cause !== undefined) (this as { cause?: unknown }).cause = cause;
  }
}

/** Messages montrés à l'équipe (mêmes textes pour le serveur Cliva et les routes de démonstration). */
export const ASSISTANT_MESSAGES: Record<AssistantErrorCode, string> = {
  not_configured: "CLIVA AI n'est pas encore configuré : la clé DeepSeek est absente sur le serveur (variable DEEPSEEK_API_KEY). La navigation locale et la dictée du navigateur restent disponibles.",
  invalid_key: "La clé DeepSeek configurée est invalide ou refusée. Vérifiez DEEPSEEK_API_KEY sur le serveur.",
  model_unavailable: "Le modèle configuré n'est pas disponible pour ce compte. Ajustez DEEPSEEK_MODEL (ex. deepseek-flash).",
  quota: "Le solde ou le quota DeepSeek est épuisé. Rechargez le compte DeepSeek ou réessayez plus tard.",
  rate_limited: "Trop de demandes en peu de temps — patientez une minute avant de réessayer.",
  timeout: "Le service a mis trop de temps à répondre. Réessayez (ou un enregistrement plus court).",
  invalid_response: "La réponse du modèle est illisible. Réessayez ou reformulez votre demande.",
  bad_input: "Le message est vide ou trop long (4 000 caractères au plus par message).",
  no_speech: "Aucune voix détectée dans cet enregistrement. Parlez plus près du micro et réessayez.",
  audio_too_large: "L'enregistrement est trop long : 10 minutes au plus.",
  unsupported_format: "Format audio non pris en charge. L'application convertit l'audio automatiquement : réessayez depuis Cliva.",
  upstream: "Le service IA est momentanément indisponible. Réessayez dans un instant.",
};

export const ASSISTANT_STATUS: Record<AssistantErrorCode, number> = {
  not_configured: 503,
  invalid_key: 502,
  model_unavailable: 502,
  quota: 429,
  rate_limited: 429,
  timeout: 504,
  invalid_response: 502,
  bad_input: 400,
  no_speech: 422,
  audio_too_large: 413,
  unsupported_format: 415,
  upstream: 502,
};

function codeFromStatus(status: number, body: string): AssistantErrorCode {
  if (status === 401 || status === 403) return "invalid_key";
  if (status === 402 || status === 429) return "quota";
  if (status === 404 || (status === 400 && /model/i.test(body))) return "model_unavailable";
  if (status === 408 || status === 504) return "timeout";
  if (status === 400 || status === 422) return "bad_input";
  return "upstream";
}

/** Journal serveur assaini : code + statut + extrait court, jamais la clé ni l'audio. */
function logAssistantError(context: string, code: AssistantErrorCode, detail = ""): void {
  console.error(`[mini-marc] ${context}: ${code}${detail ? ` — ${detail.replace(/sk-[\w-]{8,}/g, "***").slice(0, 300)}` : ""}`);
}

/** Appel HTTP vers DeepSeek avec délai ; toute erreur devient un code métier. */
async function callDeepSeek(path: string, init: { json?: unknown; form?: FormData; timeoutMs: number }): Promise<unknown> {
  const key = apiKey();
  if (!key) throw new AssistantError("not_configured");
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), init.timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${BASE_URL()}${path}`, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, ...(init.json !== undefined ? { "content-type": "application/json" } : {}) },
      body: init.json !== undefined ? JSON.stringify(init.json) : init.form,
      signal: ctl.signal,
    });
  } catch (e) {
    const code: AssistantErrorCode = (e as { name?: string })?.name === "AbortError" ? "timeout" : "upstream";
    logAssistantError(path, code, String((e as Error)?.message ?? e));
    throw new AssistantError(code, e);
  } finally {
    clearTimeout(timer);
  }
  const text = await res.text();
  if (!res.ok) {
    const code = codeFromStatus(res.status, text);
    logAssistantError(path, code, `${res.status} ${text}`);
    throw new AssistantError(code);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new AssistantError("invalid_response");
  }
}

/* --------------------------- Limitation de débit --------------------------- */
/* En mémoire (par processus) : suffisant pour une clinique ; à remplacer par un quota partagé si plusieurs serveurs. */

const buckets = new Map<string, { count: number; resetAt: number }>();
const LIMITS: Record<string, { max: number; windowMs: number }> = {
  chat: { max: 20, windowMs: 60_000 },
  transcribe: { max: 8, windowMs: 60_000 },
};

export function rateLimit(kind: "chat" | "transcribe", key: string): void {
  const { max, windowMs } = LIMITS[kind];
  const now = Date.now();
  const b = buckets.get(`${kind}:${key}`);
  if (b && now < b.resetAt) {
    if (b.count >= max) throw new AssistantError("rate_limited");
    b.count += 1;
  } else {
    buckets.set(`${kind}:${key}`, { count: 1, resetAt: now + windowMs });
  }
  if (buckets.size > 500) for (const [k, v] of buckets) if (now > v.resetAt) buckets.delete(k);
}

/* --------------------------------- Chat ---------------------------------- */

export interface ChatReply {
  /** conversation | redaction | navigation | clarification | donnees (demande d'outil) */
  type: "conversation" | "redaction" | "navigation" | "clarification" | "donnees";
  text: string;
  /** Clé du catalogue d'actions — validée côté serveur, jamais une URL libre. */
  actionKey: string | null;
  /** Outil de lecture demandé (type « donnees ») — validé contre le rôle. */
  tool?: { key: ToolKey; args: ToolArgs } | null;
}

const MAX_MESSAGES = 12;
const MAX_MESSAGE_CHARS = 4_000;
const MAX_TOTAL_CHARS = 20_000;

function systemPrompt(roleId: RoleId | undefined, today: string): string {
  const catalog = catalogForModel(roleId)
    .map((a) => `- ${a.key} : ${a.label} — ${a.hint}`)
    .join("\n");
  const tools = toolCatalogForModel(roleId);
  return `Tu es CLIVA AI, l'assistant intelligent de Cliva, un logiciel de gestion de clinique ou de cabinet vétérinaire. Nous sommes le ${today}.
RÈGLES :
- Réponds en français, de façon concise et pratique (quelques phrases sauf demande contraire).
- Tu peux : répondre aux questions sur l'utilisation de Cliva, reformuler, corriger l'orthographe, résumer, structurer des notes, préparer des brouillons (anamnèse, compte rendu, rapport de visite, plan d'actions).
- Contenu vétérinaire : tu structures les informations fournies par l'utilisateur, sans jamais inventer diagnostic, symptômes, posologie ou prescription. Rappelle que toute décision clinique est validée par un professionnel habilité.
- Si la demande est ambiguë, pose UNE question de précision au lieu d'inventer.
- DONNÉES DE LA CLINIQUE : tu ne lis pas la base. Pour une question sur l'activité (rendez-vous, stock, hospitalisés, recettes, impayés, rappels, tâches, traitements, dossier d'un animal), réponds avec "type": "donnees", la clé "tool" d'un outil ci-dessous et ses "args". Cliva l'exécute et te renvoie le résultat dans un message qui commence par [DONNÉES CLIVA].
- Quand un message commence par [DONNÉES CLIVA], réponds à la question précédente UNIQUEMENT à partir de ces données : n'invente aucun chiffre, aucun nom, aucune date. Si elles ne suffisent pas, dis-le.
- Si aucun outil ne couvre la question, ou si l'outil manque pour ce profil, dis simplement que tu n'as pas cette information. N'affirme jamais connaître un patient, un stock ou un chiffre sans [DONNÉES CLIVA].
- NAVIGATION : si l'utilisateur veut ouvrir une page ou effectuer une action de navigation, renvoie la clé correspondante du catalogue ci-dessous dans "actionKey" (sinon null). Ne mets jamais d'URL dans le texte.
- Les brouillons sont modifiables : présente-les clairement.

OUTILS DE DONNÉES AUTORISÉS POUR CE PROFIL (clés seules valides) :
${tools || "(aucun outil de données pour ce profil)"}

CATALOGUE D'ACTIONS AUTORISÉES (clés seules valides) :
${catalog || "(aucune action disponible pour ce profil)"}

Réponds UNIQUEMENT en JSON : {"type": "conversation|redaction|navigation|clarification|donnees", "text": "…", "actionKey": "clé_du_catalogue|null", "tool": "clé_d_outil|null", "args": {"day": "AAAA-MM-JJ", "period": "jour|hier|semaine|mois", "q": "nom"}}.`;
}

export function parseReply(raw: string | undefined | null, roleId?: RoleId): ChatReply {
  if (!raw) throw new AssistantError("invalid_response");
  let parsed: { type?: string; text?: string; actionKey?: string | null; tool?: string | null; args?: unknown };
  try {
    parsed = JSON.parse(raw);
  } catch {
    // Le modèle a rendu du texte brut malgré la consigne — repli contrôlé.
    if (raw.trim()) return { type: "conversation", text: raw.trim().slice(0, 2_000), actionKey: null };
    throw new AssistantError("invalid_response");
  }
  // Demande d'outil : la clé doit exister ET être permise à ce rôle (vérifiée une seconde fois à l'exécution).
  if (isToolKey(parsed.tool) && toolAllowed(roleId, parsed.tool)) {
    return { type: "donnees", text: typeof parsed.text === "string" ? parsed.text.trim().slice(0, 300) : "", actionKey: null, tool: { key: parsed.tool, args: cleanArgs(parsed.args) } };
  }
  const type = (["conversation", "redaction", "navigation", "clarification"] as const).find((t) => t === parsed.type) ?? "conversation";
  const text = typeof parsed.text === "string" ? parsed.text.trim().slice(0, 4_000) : "";
  if (!text) throw new AssistantError("invalid_response");
  // La clé est conservée seulement si elle figure au catalogue (validation stricte).
  const actionKey = typeof parsed.actionKey === "string" && isKnownActionKey(parsed.actionKey) ? parsed.actionKey : null;
  return { type, text, actionKey };
}

export interface ChatInputMessage {
  role: "user" | "assistant";
  text: string;
}

export async function assistantChat(messages: ChatInputMessage[], roleId: RoleId | undefined, today = new Date().toISOString().slice(0, 10)): Promise<ChatReply> {
  if (!isConfigured()) throw new AssistantError("not_configured");
  const clean = messages
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.text === "string" && m.text.trim())
    .slice(-MAX_MESSAGES)
    .map((m) => ({ role: m.role, text: m.text.trim().slice(0, MAX_MESSAGE_CHARS) }));
  if (!clean.length || clean.reduce((s, m) => s + m.text.length, 0) > MAX_TOTAL_CHARS) throw new AssistantError("bad_input");

  const res = (await callDeepSeek("/chat/completions", {
    timeoutMs: 45_000,
    json: {
      model: CHAT_MODEL(),
      messages: [{ role: "system", content: systemPrompt(roleId, today) }, ...clean.map((m) => ({ role: m.role, content: m.text }))],
      response_format: { type: "json_object" },
      // Réponses courtes et rapides : pas de phase de réflexion.
      thinking: { type: "disabled" },
      temperature: 0.4,
      max_tokens: 1_500,
    },
  })) as { choices?: { message?: { content?: string | null } }[] };
  return parseReply(res.choices?.[0]?.message?.content, roleId);
}

/* ------------------------------ Transcription ----------------------------- */
/*
 * DeepSeek (POST /v1/tools/asr) accepte du WAV PCM 16 bits (ou Ogg Opus), 8 Mio et 120 s au plus par fichier,
 * langue détectée automatiquement (le français est pris en charge). L'application convertit l'enregistrement en
 * WAV mono 16 kHz ; ici, un enregistrement plus long est découpé en morceaux de 110 s, transcrits dans l'ordre.
 */

export const AUDIO_MAX_SECONDS = 600;
export const AUDIO_MAX_BYTES = 16_000 * 2 * AUDIO_MAX_SECONDS + 1_024;
export const AUDIO_MIME_TYPES = ["audio/wav", "audio/x-wav", "audio/wave"];
const CHUNK_SECONDS = 110;

interface Pcm {
  sampleRate: number;
  channels: number;
  data: Uint8Array;
}

/** Lit un WAV PCM 16 bits (en-tête RIFF) ; refuse tout autre contenu. */
export function readWav(bytes: Uint8Array): Pcm {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (o: number) => String.fromCharCode(bytes[o]!, bytes[o + 1]!, bytes[o + 2]!, bytes[o + 3]!);
  if (bytes.byteLength < 44 || tag(0) !== "RIFF" || tag(8) !== "WAVE") throw new AssistantError("unsupported_format");
  let o = 12;
  let fmt: { channels: number; sampleRate: number; bits: number; format: number } | null = null;
  while (o + 8 <= bytes.byteLength) {
    const id = tag(o);
    const size = dv.getUint32(o + 4, true);
    if (id === "fmt ") fmt = { format: dv.getUint16(o + 8, true), channels: dv.getUint16(o + 10, true), sampleRate: dv.getUint32(o + 12, true), bits: dv.getUint16(o + 22, true) };
    if (id === "data") {
      if (!fmt || fmt.format !== 1 || fmt.bits !== 16) throw new AssistantError("unsupported_format");
      return { sampleRate: fmt.sampleRate, channels: fmt.channels, data: bytes.subarray(o + 8, Math.min(bytes.byteLength, o + 8 + size)) };
    }
    o += 8 + size + (size % 2);
  }
  throw new AssistantError("unsupported_format");
}

export function writeWav(p: Pcm): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(44 + p.data.byteLength));
  const dv = new DataView(out.buffer);
  const put = (o: number, s: string) => [...s].forEach((c, i) => (out[o + i] = c.charCodeAt(0)));
  put(0, "RIFF");
  dv.setUint32(4, 36 + p.data.byteLength, true);
  put(8, "WAVE");
  put(12, "fmt ");
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, p.channels, true);
  dv.setUint32(24, p.sampleRate, true);
  dv.setUint32(28, p.sampleRate * p.channels * 2, true);
  dv.setUint16(32, p.channels * 2, true);
  dv.setUint16(34, 16, true);
  put(36, "data");
  dv.setUint32(40, p.data.byteLength, true);
  out.set(p.data, 44);
  return out;
}

const ASR_RATES = [8000, 16000, 22050, 24000, 32000, 44100, 48000];

export async function transcribeAudio(bytes: ArrayBuffer, mimeType: string): Promise<string> {
  if (!isConfigured()) throw new AssistantError("not_configured");
  if (!bytes.byteLength) throw new AssistantError("bad_input");
  if (!AUDIO_MIME_TYPES.includes(mimeType)) throw new AssistantError("unsupported_format");
  const pcm = readWav(new Uint8Array(bytes));
  if (!ASR_RATES.includes(pcm.sampleRate)) throw new AssistantError("unsupported_format");
  const bytesPerSecond = pcm.sampleRate * pcm.channels * 2;
  if (pcm.data.byteLength / bytesPerSecond > AUDIO_MAX_SECONDS + 1) throw new AssistantError("audio_too_large");
  const step = CHUNK_SECONDS * bytesPerSecond;
  const parts: string[] = [];
  for (let at = 0; at < pcm.data.byteLength; at += step) {
    const slice = pcm.data.subarray(at, Math.min(pcm.data.byteLength, at + step));
    if (slice.byteLength < bytesPerSecond / 4) break; // reste de moins d'un quart de seconde
    const form = new FormData();
    form.append("file", new Blob([writeWav({ ...pcm, data: slice })], { type: "audio/wav" }), "dictee.wav");
    const res = (await callDeepSeek("/v1/tools/asr", { form, timeoutMs: 90_000 })) as { text?: string };
    if (typeof res.text === "string" && res.text.trim()) parts.push(res.text.trim());
  }
  const text = parts.join(" ").trim();
  if (!text) throw new AssistantError("no_speech");
  return text.slice(0, 20_000);
}
