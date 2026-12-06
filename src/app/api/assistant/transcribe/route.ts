import { NextRequest, NextResponse } from "next/server";
import { ASSISTANT_MESSAGES, ASSISTANT_STATUS, AssistantError, rateLimit, transcribeAudio } from "@/lib/assistant/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/assistant/transcribe — dictée en DÉMONSTRATION : { audio: base64 d'un WAV 16 bits, mime: "audio/wav" }.
 * L'audio est traité en mémoire et n'est pas conservé. Avec le serveur de la clinique, la dictée passe par le serveur Cliva.
 */
export async function POST(req: NextRequest) {
  try {
    rateLimit("transcribe", req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local");
    const body = (await req.json().catch(() => null)) as { audio?: string; mime?: string } | null;
    if (typeof body?.audio !== "string" || !body.audio) throw new AssistantError("bad_input");
    const bytes = Buffer.from(body.audio, "base64");
    const text = await transcribeAudio(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), (body.mime ?? "audio/wav").split(";")[0]!.trim().toLowerCase());
    return NextResponse.json({ text });
  } catch (e) {
    const code = e instanceof AssistantError ? e.code : "upstream";
    return NextResponse.json({ error: { code, message: ASSISTANT_MESSAGES[code] } }, { status: ASSISTANT_STATUS[code] });
  }
}
