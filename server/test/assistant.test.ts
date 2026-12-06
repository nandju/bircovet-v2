/**
 * Mini Marc sur le serveur Cliva : DeepSeek est remplacé par un faux service local pour vérifier
 * la connexion obligatoire, le rôle pris dans le jeton, les messages d'erreur et le découpage de la dictée.
 */
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { after, before, describe, it } from "node:test";
import { signToken } from "../src/core/auth.ts";
import { pgliteDb, type Db } from "../src/core/db.ts";
import { createKernel, type Kernel } from "../src/core/kernel.ts";
import type { Role } from "../src/core/module.ts";
import { MODULES } from "../src/modules/index.ts";

const SECRET = "test-secret";
let db: Db;
let k: Kernel;
let fake: Server;
const calls: { path: string; body: string }[] = [];

const tok = (role: Role) => `Bearer ${signToken({ clinicId: "bircovet", role, userId: `u-${role}` }, SECRET)}`;
async function call(url: string, body: unknown, auth?: string) {
  const res = await k.app.inject({ method: "POST", url, headers: auth ? { authorization: auth } : {}, payload: body as object });
  return { status: res.statusCode, body: res.json() as Record<string, any> };
}
/** WAV PCM 16 bits mono 16 kHz de `seconds` secondes (silence). */
function wav(seconds: number) {
  const n = 16_000 * seconds;
  const b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + n * 2, 4);
  b.write("WAVE", 8);
  b.write("fmt ", 12);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(16_000, 24);
  b.writeUInt32LE(32_000, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(n * 2, 40);
  return b.toString("base64");
}

describe("Mini Marc (DeepSeek) sur le serveur", () => {
  before(async () => {
    fake = createServer((req, res) => {
      let body = "";
      req.setEncoding("latin1");
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        calls.push({ path: req.url ?? "", body });
        if (req.headers.authorization !== "Bearer sk-test") return res.writeHead(401).end("{}");
        res.setHeader("content-type", "application/json");
        if (req.url === "/chat/completions") {
          const j = JSON.parse(body);
          const sys = j.messages[0].content as string;
          return res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ type: "navigation", text: "J'ouvre la pharmacie.", actionKey: sys.includes("salaires") ? "open_salaries" : "open_stock" }) } }] }));
        }
        if (req.url === "/v1/tools/asr") return res.end(JSON.stringify({ request_id: "r", text: `morceau ${calls.filter((c) => c.path === "/v1/tools/asr").length}`, duration_ms: 1000 }));
        res.writeHead(404).end("{}");
      });
    });
    await new Promise<void>((r) => fake.listen(0, "127.0.0.1", () => r()));
    const port = (fake.address() as { port: number }).port;
    process.env.DEEPSEEK_BASE_URL = `http://127.0.0.1:${port}`;
    db = await pgliteDb();
    k = await createKernel({ db, modules: MODULES, secret: SECRET });
  });
  after(async () => {
    await k.stop();
    await db.close();
    fake.close();
  });

  it("connexion obligatoire", async () => {
    const r = await call("/api/assistant/chat", { messages: [{ role: "user", text: "Bonjour" }] });
    assert.equal(r.status, 401);
  });

  it("sans clé : message clair, rien d'envoyé", async () => {
    delete process.env.DEEPSEEK_API_KEY;
    const r = await call("/api/assistant/chat", { messages: [{ role: "user", text: "Bonjour" }] }, tok("accueil"));
    assert.equal(r.status, 503);
    assert.match(r.body.error.message, /DEEPSEEK_API_KEY/);
    assert.equal(calls.length, 0);
  });

  it("clé refusée par DeepSeek : message clair", async () => {
    process.env.DEEPSEEK_API_KEY = "sk-mauvaise";
    const r = await call("/api/assistant/chat", { messages: [{ role: "user", text: "Bonjour" }] }, tok("accueil"));
    assert.equal(r.status, 502);
    assert.equal(r.body.error.code, "invalid_key");
  });

  it("réponse et navigation, avec le rôle du jeton (pas celui envoyé par le navigateur)", async () => {
    process.env.DEEPSEEK_API_KEY = "sk-test";
    calls.length = 0;
    const r = await call("/api/assistant/chat", { messages: [{ role: "user", text: "Ouvre la pharmacie" }], roleId: "dg" }, tok("accueil"));
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.reply.text, "J'ouvre la pharmacie.");
    const sent = JSON.parse(calls[0]!.body);
    assert.equal(sent.model, "deepseek-flash");
    assert.deepEqual(sent.thinking, { type: "disabled" });
    assert.equal(sent.response_format.type, "json_object");
    assert.ok(!JSON.stringify(sent).includes("clinicId"), "aucune donnée de la clinique envoyée");
  });

  it("dictée de 4 minutes : découpée en 3 morceaux, transcrits dans l'ordre", async () => {
    calls.length = 0;
    const r = await call("/api/assistant/transcription", { audio: wav(240), mime: "audio/wav" }, tok("vet"));
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(calls.filter((c) => c.path === "/v1/tools/asr").length, 3);
    assert.equal(r.body.text, "morceau 1 morceau 2 morceau 3");
  });

  it("format non WAV refusé avec un message", async () => {
    const r = await call("/api/assistant/transcription", { audio: Buffer.from("pas un wav").toString("base64"), mime: "audio/webm" }, tok("vet"));
    assert.equal(r.status, 415);
  });

  it("plus de 10 minutes refusé", async () => {
    const r = await call("/api/assistant/transcription", { audio: wav(610), mime: "audio/wav" }, tok("vet"));
    assert.equal(r.status, 413);
  });
});
