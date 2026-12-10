/**
 * Mini Marc côté serveur Cliva : conversation, rédaction et dictée par DeepSeek.
 * - connexion obligatoire (jeton) : personne d'extérieur ne consomme le crédit DeepSeek de la clinique ;
 * - le rôle vient du jeton, jamais du navigateur (il filtre les actions de navigation proposées) ;
 * - la clé DEEPSEEK_API_KEY reste sur le serveur ; seuls le texte de la conversation ou l'audio dicté partent chez DeepSeek ;
 * - module non vital : s'il tombe ou si DeepSeek est en panne, le reste de Cliva fonctionne.
 */
import { respond, type ModuleDef } from "../core/module.ts";
import * as appNs from "../../../src/lib/serverEntry.ts";

type AppLib = typeof appNs;
const app: AppLib = ((appNs as unknown as { default?: AppLib }).default ?? appNs) as AppLib;

function fail(e: unknown) {
  if (e instanceof app.AssistantError) return respond(app.ASSISTANT_STATUS[e.code], { error: { code: e.code, message: app.ASSISTANT_MESSAGES[e.code] } });
  throw e;
}

export const assistantModule: ModuleDef = {
  id: "assistant",
  label: "Mini Marc (assistant IA)",
  autoTrip: { errors: 10, windowMs: 60_000 },
  routes(r) {
    r.get("/etat", async () => ({ configured: app.assistantConfigured() }));

    r.post("/chat", async ({ body }, t) => {
      try {
        if (t.ctx.role === "public") throw new app.AssistantError("bad_input");
        app.rateLimit("chat", `${t.ctx.clinicId}:${t.ctx.userId}`);
        const b = (body ?? {}) as { messages?: { role?: string; text?: string }[] };
        if (!Array.isArray(b.messages)) throw new app.AssistantError("bad_input");
        const role = t.ctx.role as Parameters<typeof app.assistantChat>[1];
        const reply = await app.assistantChat(
          b.messages.map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", text: String(m.text ?? "") })),
          role,
        );
        const action = app.resolveAction(reply.actionKey ?? undefined, role);
        return { reply: { type: action ? "navigation" : reply.type, text: reply.text }, action: action ? { key: action.key, label: action.label, path: action.path } : null, tool: reply.tool ?? null };
      } catch (e) {
        return fail(e);
      }
    });

    /** Dictée : { audio: base64 d'un WAV 16 bits (converti par l'application), mime }. Rien n'est conservé. */
    r.post("/transcription", async ({ body }, t) => {
      try {
        app.rateLimit("transcribe", `${t.ctx.clinicId}:${t.ctx.userId}`);
        const b = (body ?? {}) as { audio?: string; mime?: string };
        if (typeof b.audio !== "string" || !b.audio) throw new app.AssistantError("bad_input");
        const bytes = Buffer.from(b.audio, "base64");
        const text = await app.transcribeAudio(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), (b.mime ?? "audio/wav").split(";")[0]!.trim().toLowerCase());
        return { text };
      } catch (e) {
        return fail(e);
      }
    });
  },
};
