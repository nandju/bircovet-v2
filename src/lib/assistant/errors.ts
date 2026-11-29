import type { AssistantErrorCode } from "./server";

/**
 * Messages et statuts HTTP des erreurs Mini Marc — partagés entre les routes
 * Next du mode démonstration (src/app/api/assistant/*) et l'API NestJS
 * (apps/api/src/assistant/*) : la même erreur donne le même message et le
 * même statut quel que soit le serveur qui la renvoie.
 */

export const ASSISTANT_MESSAGES: Record<"chat" | "transcribe", Record<AssistantErrorCode, string>> = {
  chat: {
    not_configured: "Assistant non configuré : la clé Gemini est absente côté serveur (GEMINI_API_KEY). La navigation locale reste disponible.",
    invalid_key: "La clé API configurée est invalide ou refusée. Vérifiez la variable GEMINI_API_KEY côté serveur.",
    model_unavailable: "Le modèle configuré n'est pas disponible pour ce compte. Ajustez GEMINI_MODEL (ex. gemini-3.5-flash-lite).",
    quota: "Le quota de l'API Gemini est atteint. Réessayez plus tard ou vérifiez votre offre.",
    rate_limited: "Trop de requêtes en peu de temps — patientez une minute avant de réessayer.",
    timeout: "Le service a mis trop de temps à répondre. Réessayez.",
    invalid_response: "La réponse du modèle est illisible. Réessayez ou reformulez votre demande.",
    bad_input: "Le message est vide ou trop long. Raccourcissez-le (4000 caractères max par message).",
    no_speech: "Aucune voix détectée dans l'audio.",
    audio_too_large: "Le fichier audio dépasse la taille autorisée.",
    unsupported_format: "Format audio non pris en charge.",
    upstream: "Le service IA est momentanément indisponible. Réessayez dans un instant.",
  },
  transcribe: {
    not_configured: "La transcription serveur n'est pas configurée : clé Gemini absente (GEMINI_API_KEY). La dictée du navigateur reste disponible.",
    invalid_key: "La clé API configurée est invalide ou refusée. Vérifiez GEMINI_API_KEY côté serveur.",
    model_unavailable: "Le modèle de transcription n'est pas disponible pour ce compte. Ajustez GEMINI_TRANSCRIBE_MODEL.",
    quota: "Le quota de l'API Gemini est atteint. Réessayez plus tard ou utilisez la dictée du navigateur.",
    rate_limited: "Trop de transcriptions en peu de temps — patientez une minute.",
    timeout: "La transcription a dépassé le délai imparti. Essayez un enregistrement plus court.",
    invalid_response: "La transcription renvoyée est illisible. Réessayez.",
    bad_input: "Aucun audio exploitable reçu.",
    no_speech: "Aucune voix détectée dans cet enregistrement. Parlez plus près du micro et réessayez.",
    audio_too_large: "Le fichier audio dépasse 15 Mo. Enregistrez plus court ou compressez le fichier.",
    unsupported_format: "Format audio non pris en charge (acceptés : WebM, OGG, MP3, M4A/MP4, WAV, FLAC, AAC).",
    upstream: "Le service de transcription est momentanément indisponible. Réessayez.",
  },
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
