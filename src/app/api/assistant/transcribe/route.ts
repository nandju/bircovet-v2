import { NextRequest, NextResponse } from "next/server";
import { ASSISTANT_MESSAGES, ASSISTANT_STATUS } from "@/lib/assistant/errors";
import { AssistantError, rateLimit, transcribeAudio } from "@/lib/assistant/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/assistant/transcribe — transcription audio via Gemini (multipart).
 * Mode DÉMONSTRATION uniquement : en mode connecté, le front appelle
 * POST /api/assistant/transcribe de l'API NestJS.
 * Le fichier est traité en mémoire et n'est pas conservé.
 */
export async function POST(req: NextRequest) {
  try {
    rateLimit("transcribe", req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local");
    const form = await req.formData().catch(() => null);
    const file = form?.get("audio");
    if (!(file instanceof File)) throw new AssistantError("bad_input");
    // Types MIME avec paramètres (ex. "audio/webm;codecs=opus") — on conserve le type de base.
    const mime = (file.type || "audio/webm").split(";")[0].trim().toLowerCase();
    const text = await transcribeAudio(await file.arrayBuffer(), mime);
    return NextResponse.json({ text });
  } catch (e) {
    const code = e instanceof AssistantError ? e.code : "upstream";
    return NextResponse.json({ error: { code, message: ASSISTANT_MESSAGES.transcribe[code] } }, { status: ASSISTANT_STATUS[code] });
  }
}
