import { NextRequest, NextResponse } from "next/server";
import { resolveAction } from "@/lib/assistant/actions";
import { ASSISTANT_MESSAGES, ASSISTANT_STATUS } from "@/lib/assistant/errors";
import { AssistantError, assistantChat, rateLimit } from "@/lib/assistant/server";
import { ROLE_LABELS } from "@/lib/permissions";
import type { RoleId } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function clientKey(req: NextRequest): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}

function err(e: unknown) {
  const code = e instanceof AssistantError ? e.code : "upstream";
  return NextResponse.json({ error: { code, message: ASSISTANT_MESSAGES.chat[code] } }, { status: ASSISTANT_STATUS[code] });
}

/**
 * POST /api/assistant/chat — conversation et rédaction Mini Marc (mode
 * DÉMONSTRATION uniquement : en mode connecté, le front appelle POST
 * /api/assistant de l'API NestJS, où la clé Gemini vit).
 * NB : l'authentification de cette application de démonstration est simulée
 * côté client ; le `roleId` reçu sert uniquement à filtrer les actions du
 * catalogue (validation côté serveur de la clé et de la permission simulée).
 */
export async function POST(req: NextRequest) {
  try {
    rateLimit("chat", clientKey(req));
    const body = (await req.json().catch(() => null)) as { messages?: { role?: string; text?: string }[]; roleId?: string } | null;
    const roleId = body?.roleId && body.roleId in ROLE_LABELS ? (body.roleId as RoleId) : undefined;
    if (!Array.isArray(body?.messages)) throw new AssistantError("bad_input");
    const reply = await assistantChat(
      body.messages.map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", text: String(m.text ?? "") })),
      roleId
    );
    // La clé est revalidée ici : catalogue + permission du rôle. Jamais d'URL libre.
    const action = resolveAction(reply.actionKey ?? undefined, roleId);
    return NextResponse.json({
      reply: { type: action ? "navigation" : reply.type, text: reply.text },
      action: action ? { key: action.key, label: action.label, path: action.path } : null,
      tool: reply.tool ?? null,
    });
  } catch (e) {
    return err(e);
  }
}
