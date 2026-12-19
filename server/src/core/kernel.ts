/**
 * Noyau du serveur Cliva : charge les modules en les isolant les uns des autres.
 *
 * Ce qui empêche un bug de tout arrêter :
 * 1. Démarrage : un module dont la migration ou l'initialisation échoue est mis « en échec » ; les autres démarrent.
 * 2. Requêtes : chaque appel s'exécute dans sa transaction ; une erreur annule tout ce que l'appel avait écrit,
 *    répond 500 avec une référence d'incident, et ne touche ni les autres requêtes ni les autres modules.
 * 3. Interrupteurs : un module peut être coupé à chaud (par le DG, ou automatiquement s'il accumule les erreurs) ;
 *    il répond 503, le reste continue.
 * 4. Services extérieurs : passent par une file d'envois différés (outbox) et des disjoncteurs ;
 *    une panne de la FNE ou des SMS ne bloque jamais une vente.
 * 5. Données : chaque clinique est isolée par les règles RLS de PostgreSQL.
 */
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import { verifyToken } from "./auth.ts";
import { BreakerOpenError, CircuitBreaker } from "./breaker.ts";
import { CORE_SCHEMA, pushOutbox, type Db, type Sql } from "./db.ts";
import { DomainError, ForbiddenError, isExpected, ModuleUnavailableError } from "./errors.ts";
import { EDITOR_TENANT, statusOf, type Handler, type HandlerTools, type JobCtx, type ModuleDef, type ModuleRouter, type RequestCtx, type Role } from "./module.ts";

export interface KernelOptions {
  db: Db;
  modules: ModuleDef[];
  secret: string;
  logger?: boolean;
  /** Durée de mémorisation des interrupteurs (ms). */
  flagTtlMs?: number;
  /** Nombre maximal d'essais d'un envoi différé. */
  maxAttempts?: number;
  /** Taille maximale d'une requête (octets). L'envoi initial des données d'une clinique peut peser plusieurs Mo. */
  bodyLimit?: number;
  /** Adresses autorisées à appeler l'API depuis un navigateur (CORS). Vide ou absent : toutes (jetons Bearer, pas de cookie). */
  origins?: string[];
}

export interface ModuleStatus {
  def: ModuleDef;
  state: "actif" | "echec_demarrage";
  startError?: string;
  requests: number;
  errors: number;
  recent: number[];
  lastError?: { at: string; message: string; incidentId: string };
}

export interface Kernel {
  app: FastifyInstance;
  modules: Map<string, ModuleStatus>;
  breaker(name: string): CircuitBreaker;
  runOutboxOnce(now?: Date): Promise<{ done: number; retried: number; failed: number; waiting: number }>;
  startWorker(intervalMs?: number): void;
  stop(): Promise<void>;
  recordIncident(module: string, kind: string, err: unknown, ctx?: { requestId?: string; clinicId?: string }): Promise<string>;
}

/** Message de maintenance du serveur, ou null : variable CLIVA_MAINTENANCE=1, ou fichier (CLIVA_MAINTENANCE_FILE, défaut ./maintenance.flag) dont le texte est le message. */
let maintCache: { at: number; value: string | null } = { at: 0, value: null };
export function serverMaintenance(): string | null {
  const now = Date.now();
  if (now - maintCache.at < 3000) return maintCache.value;
  let value: string | null = null;
  if (process.env.CLIVA_MAINTENANCE === "1") value = process.env.CLIVA_MAINTENANCE_MESSAGE || "Cliva est en maintenance : mise à jour en cours, revenez dans quelques minutes.";
  else {
    const file = process.env.CLIVA_MAINTENANCE_FILE || "maintenance.flag";
    try {
      if (existsSync(file)) value = readFileSync(file, "utf8").trim().slice(0, 300) || "Cliva est en maintenance : mise à jour en cours, revenez dans quelques minutes.";
    } catch {
      value = null;
    }
  }
  maintCache = { at: now, value };
  return value;
}

export async function createKernel(opts: KernelOptions): Promise<Kernel> {
  const { db, secret } = opts;
  const ttl = opts.flagTtlMs ?? 5000;
  const maxAttempts = opts.maxAttempts ?? 8;
  const app = Fastify({ logger: opts.logger ?? false, genReqId: () => randomUUID(), bodyLimit: opts.bodyLimit ?? 40 * 1024 * 1024 });
  // Appels depuis l'application (autre adresse que l'API) : en-têtes CORS. Pas de cookie : le jeton voyage dans Authorization.
  const intakeRates=new Map<string,{until:number;hits:number}>();
  app.addHook("onRequest", async (req, reply) => {
    if(req.url.startsWith("/api/synchro/"))reply.header("cache-control","no-store");
    if(req.method==="POST"&&req.url.split("?")[0]==="/api/synchro/portail"){
      const now=Date.now();
      for(const [k,x] of intakeRates)if(x.until<=now)intakeRates.delete(k);
      const bucket=intakeRates.get(req.ip)||{until:now+60000,hits:0};
      if(++bucket.hits>80||intakeRates.size>10000)return reply.code(429).send({error:"Patientez une minute."});
      intakeRates.set(req.ip,bucket);
    }
    const origin = req.headers.origin;
    if (origin && (!opts.origins?.length || opts.origins.includes(origin))) {
      reply.header("access-control-allow-origin", origin).header("vary", "origin");
      reply.header("access-control-allow-headers", "authorization, content-type, idempotency-key").header("access-control-allow-methods", "GET, POST, PATCH, OPTIONS").header("access-control-max-age", "600");
    }
    if (req.method === "OPTIONS") return reply.code(204).send();
    // Maintenance du serveur (mise à jour par l'éditeur) : fichier « maintenance.flag » présent ou CLIVA_MAINTENANCE=1.
    // L'API répond 503 avec le message ; /health et les webhooks des prestataires restent servis.
    const flag = serverMaintenance();
    if (flag && req.url.startsWith("/api/") && !req.url.includes("/webhook")) {
      return reply.code(503).header("retry-after", "300").send({ error: flag, code: "MAINTENANCE" });
    }
  });
  // Corps gardé tel que reçu : les webhooks des intégrateurs sont signés sur le texte exact.
  const badBody = () => Object.assign(new Error("Corps de requête illisible."), { statusCode: 400 });
  app.addContentTypeParser("application/json", { parseAs: "string" }, (req, body, done) => {
    (req as FastifyRequest & { rawBody?: string }).rawBody = String(body);
    try {
      done(null, body ? JSON.parse(String(body)) : {});
    } catch {
      done(badBody(), undefined);
    }
  });
  app.addContentTypeParser("application/x-www-form-urlencoded", { parseAs: "string" }, (req, body, done) => {
    (req as FastifyRequest & { rawBody?: string }).rawBody = String(body);
    done(null, Object.fromEntries(new URLSearchParams(String(body))));
  });
  const modules = new Map<string, ModuleStatus>();
  const breakers = new Map<string, CircuitBreaker>();
  const breaker = (name: string) => {
    let b = breakers.get(name);
    if (!b) breakers.set(name, (b = new CircuitBreaker(name)));
    return b;
  };

  /* ───── Incidents : écrits hors de la transaction qui a échoué, et jamais bloquants ───── */
  async function recordIncident(module: string, kind: string, err: unknown, ctx?: { requestId?: string; clinicId?: string }) {
    const id = `inc_${randomUUID().slice(0, 12)}`;
    const e = err instanceof Error ? err : new Error(String(err));
    try {
      await db.query("INSERT INTO incidents (id, module, kind, message, stack, request_id, clinic_id) VALUES ($1,$2,$3,$4,$5,$6,$7)", [id, module, kind, e.message.slice(0, 1000), e.stack?.slice(0, 4000) ?? null, ctx?.requestId ?? null, ctx?.clinicId ?? null]);
    } catch (w) {
      app.log.error({ err: w }, "incident non enregistré");
    }
    app.log.error({ module, kind, incidentId: id, err: e.message }, "incident");
    return id;
  }

  /* ───── Démarrage : noyau puis chaque module, isolément ───── */
  await db.exec(CORE_SCHEMA);
  for (const def of opts.modules) {
    const st: ModuleStatus = { def, state: "actif", requests: 0, errors: 0, recent: [] };
    modules.set(def.id, st);
    try {
      for (const m of def.migrations ?? []) {
        const done = await db.query("SELECT 1 FROM schema_migrations WHERE module = $1 AND name = $2", [def.id, m.name]);
        if (done.length) continue;
        // Une migration = une transaction : tout ou rien.
        try {
          await db.exec(`BEGIN;\n${m.sql};\nINSERT INTO schema_migrations (module, name) VALUES (${lit(def.id)}, ${lit(m.name)});\nCOMMIT;`);
        } catch (e) {
          await db.exec("ROLLBACK").catch(() => undefined);
          throw new Error(`migration ${m.name} : ${e instanceof Error ? e.message : String(e)}`);
        }
      }
      await def.init?.();
    } catch (e) {
      st.state = "echec_demarrage";
      st.startError = e instanceof Error ? e.message : String(e);
      await recordIncident(def.id, "demarrage", e);
      if (def.critical) throw new Error(`Module vital « ${def.label} » en échec au démarrage : ${st.startError}`);
    }
  }

  /* ───── Interrupteurs (table module_flags, mémorisés quelques secondes) ───── */
  let flags = new Map<string, { enabled: boolean; reason: string | null }>();
  let flagsAt = 0;
  async function flagOf(id: string) {
    if (Date.now() - flagsAt > ttl) {
      const rows = await db.query<{ module: string; enabled: boolean; reason: string | null }>("SELECT module, enabled, reason FROM module_flags");
      flags = new Map(rows.map((r) => [r.module, r]));
      flagsAt = Date.now();
    }
    return flags.get(id);
  }
  async function setFlag(id: string, enabled: boolean, reason: string | null, by: string) {
    await db.query("INSERT INTO module_flags (module, enabled, reason, updated_by, updated_at) VALUES ($1,$2,$3,$4, now()) ON CONFLICT (module) DO UPDATE SET enabled = $2, reason = $3, updated_by = $4, updated_at = now()", [id, enabled, reason, by]);
    flagsAt = 0;
  }
  /** Lève ModuleUnavailableError si le module ne peut pas servir. */
  async function ensureAvailable(id: string) {
    const st = modules.get(id);
    if (!st) throw new ModuleUnavailableError(id, `Module « ${id} » inconnu.`);
    if (st.state !== "actif") throw new ModuleUnavailableError(id, `Le module « ${st.def.label} » n'a pas pu démarrer ; les autres modules fonctionnent.`);
    const f = await flagOf(id);
    if (f && !f.enabled) throw new ModuleUnavailableError(id, `Le module « ${st.def.label} » est temporairement coupé${f.reason ? ` (${f.reason})` : ""}.`);
  }
  const availableSync = (id: string) => {
    const st = modules.get(id);
    const f = flags.get(id);
    return !!st && st.state === "actif" && (!f || f.enabled);
  };
  function use<T>(id: string): T {
    const st = modules.get(id);
    if (!st || !availableSync(id) || st.def.provides === undefined) throw new ModuleUnavailableError(id, `Le module « ${st?.def.label ?? id} » est indisponible pour le moment.`);
    return st.def.provides as T;
  }

  /* ───── Exécution d'une route de module ───── */
  async function handle(def: ModuleDef, h: Handler, req: FastifyRequest, reply: FastifyReply, idempotent: boolean, isPublic = false) {
    const st = modules.get(def.id)!;
    let ctx: RequestCtx | undefined;
    const input = () => ({
      body: req.body ?? {},
      rawBody: (req as FastifyRequest & { rawBody?: string }).rawBody ?? "",
      headers: req.headers as Record<string, string | string[] | undefined>,
      params: (req.params ?? {}) as Record<string, string>,
      query: (req.query ?? {}) as Record<string, string>,
    });
    try {
      await ensureAvailable(def.id);
      if (isPublic) {
        // Webhook : pas de session ; transaction système, le gestionnaire vérifie la signature lui-même.
        const c: RequestCtx = { clinicId: "", userId: "public", role: "public", requestId: req.id, now: new Date() };
        ctx = c;
        const body = (await db.tx((sql) => h(input(), toolsFor(def, sql, c, true)))) ?? { ok: true };
        st.requests++;
        const s = statusOf(body);
        return s ? reply.code(s.status).send(s.body) : reply.send(body);
      }
      const claims = verifyToken(req.headers.authorization, secret);
      ctx = { clinicId: claims.clinicId, userId: claims.userId, role: claims.role, requestId: req.id, now: new Date() };
      const c = ctx;
      const key = idempotent ? String(req.headers["idempotency-key"] ?? "") : "";
      if (idempotent && !key) throw new DomainError("En-tête Idempotency-Key requis pour cette opération.");
      const out = await db.tx(
        async (sql) => {
          if (key) {
            const prev = await sql.query<{ status: number; body: unknown }>("SELECT status, body FROM idempotency WHERE clinic_id = $1 AND key = $2", [c.clinicId, key]);
            if (prev[0]) return { replay: prev[0] };
          }
          const tools = toolsFor(def, sql, c);
          const body = (await h(input(), tools)) ?? { ok: true };
          if (key) await sql.query("INSERT INTO idempotency (clinic_id, key, module, status, body) VALUES ($1,$2,$3,$4,$5)", [c.clinicId, key, def.id, 200, JSON.stringify(body)]);
          return { body };
        },
        { clinicId: c.clinicId },
      );
      st.requests++;
      if ("replay" in out && out.replay) return reply.header("idempotent-replay", "true").code(out.replay.status).send(out.replay.body);
      const s = statusOf(out.body);
      return s ? reply.code(s.status).send(s.body) : reply.send(out.body);
    } catch (e) {
      if (isExpected(e)) return reply.code(e.status).send({ error: e.message, code: e.code, module: def.id });
      if ((e as { code?: string }).code === "23505" && idempotent) return reply.code(409).send({ error: "Opération déjà en cours avec cette clé.", code: "DEJA_EN_COURS", module: def.id });
      st.errors++;
      const incidentId = await recordIncident(def.id, "requete", e, { requestId: req.id, clinicId: ctx?.clinicId });
      st.lastError = { at: new Date().toISOString(), message: e instanceof Error ? e.message : String(e), incidentId };
      await maybeTrip(st);
      return reply.code(500).send({ error: `Erreur inattendue dans « ${def.label} ». Rien n'a été enregistré pour cette opération ; les autres modules fonctionnent. Réf. ${incidentId}.`, code: "INCIDENT", incidentId, module: def.id });
    }
  }

  /** Coupure automatique d'un module non vital qui enchaîne les erreurs. */
  async function maybeTrip(st: ModuleStatus) {
    const rule = st.def.autoTrip;
    if (!rule || st.def.critical) return;
    const now = Date.now();
    st.recent = [...st.recent.filter((t) => now - t < rule.windowMs), now];
    if (st.recent.length >= rule.errors) {
      await setFlag(st.def.id, false, `coupé automatiquement après ${st.recent.length} erreurs`, "systeme").catch(() => undefined);
      st.recent = [];
      await recordIncident(st.def.id, "coupure_auto", new Error(`Module coupé automatiquement après ${rule.errors} erreurs en ${Math.round(rule.windowMs / 1000)} s`));
    }
  }

  function toolsFor(def: ModuleDef, sql: Sql, ctx: RequestCtx, isPublic = false): HandlerTools {
    return {
      sql,
      ctx,
      outbox: {
        async push(topic, payload, o) {
          const target = o?.clinicId ?? ctx.clinicId;
          if (!target) throw new Error("Envoi différé sans espace de destination.");
          if (!isPublic && target !== ctx.clinicId && target !== EDITOR_TENANT) throw new ForbiddenError("Envoi vers un autre espace interdit.");
          await pushOutbox(sql, target, topic, payload);
        },
      },
      use,
      async audit(action, target, detail) {
        await sql.query("INSERT INTO audit_log (clinic_id, user_id, module, action, target, detail) VALUES ($1,$2,$3,$4,$5,$6)", [ctx.clinicId, ctx.userId, def.id, action, target ?? null, detail === undefined ? null : JSON.stringify(detail)]);
      },
      requireRole(...roles: Role[]) {
        if (ctx.role === "public" || !roles.includes(ctx.role)) throw new ForbiddenError("Action non autorisée pour votre profil.");
      },
    };
  }

  /* ───── Routes : chaque module dans son espace /api/<module> ───── */
  for (const st of modules.values()) {
    const def = st.def;
    await app.register(
      async (scope) => {
        if (st.state !== "actif" || !def.routes) {
          scope.all("/*", async (_req, reply) => reply.code(503).send({ error: `Le module « ${def.label} » n'a pas pu démarrer ; les autres modules fonctionnent.`, code: "MODULE_INDISPONIBLE", module: def.id }));
          return;
        }
        const r: ModuleRouter = {
          get: (p, h) => void scope.get(p, (req, reply) => handle(def, h, req, reply, false)),
          post: (p, h, o) => void scope.post(p,p==="/portail"?{bodyLimit:16384}:{}, (req, reply) => handle(def, h, req, reply, !!o?.idempotent, !!o?.public)),
          patch: (p, h) => void scope.patch(p, (req, reply) => handle(def, h, req, reply, false)),
        };
        try {
          def.routes(r);
        } catch (e) {
          st.state = "echec_demarrage";
          st.startError = e instanceof Error ? e.message : String(e);
          await recordIncident(def.id, "demarrage", e);
        }
      },
      { prefix: `/api/${def.id}` },
    );
  }

  /* ───── Santé ───── */
  app.get("/health", async () => ({ status: "ok", uptime: Math.round(process.uptime()) }));
  app.get("/health/ready", async (_req, reply) => {
    try {
      await db.query("SELECT 1");
      return { status: "pret" };
    } catch {
      return reply.code(503).send({ status: "base indisponible" });
    }
  });
  app.get("/health/modules", async () => {
    await flagOf("__refresh__");
    const outbox = await db.query<{ status: string; n: number }>("SELECT status, count(*)::int AS n FROM outbox WHERE status IN ('attente','echec') GROUP BY status").catch(() => []);
    const list = [...modules.values()].map((s) => {
      const f = flags.get(s.def.id);
      const state = s.state !== "actif" ? "echec_demarrage" : f && !f.enabled ? "coupe" : s.lastError && Date.now() - new Date(s.lastError.at).getTime() < 5 * 60_000 ? "degrade" : "ok";
      return { id: s.def.id, label: s.def.label, state, reason: s.startError ?? f?.reason ?? undefined, requests: s.requests, errors: s.errors, lastError: s.lastError };
    });
    return {
      status: list.every((m) => m.state === "ok") ? "ok" : "degrade",
      modules: list,
      breakers: [...breakers.values()].map((b) => b.snapshot()),
      outbox: Object.fromEntries(outbox.map((o) => [o.status, o.n])),
    };
  });

  /* ───── Administration du noyau (DG) ───── */
  const asDg = (req: FastifyRequest) => {
    const c = verifyToken(req.headers.authorization, secret);
    if (c.role !== "dg") throw new ForbiddenError("Réservé à la direction.");
    return c;
  };
  const adminErr = (e: unknown, reply: FastifyReply) => (isExpected(e) ? reply.code(e.status).send({ error: e.message, code: e.code }) : reply.code(500).send({ error: "Erreur inattendue." }));
  app.post<{ Params: { id: string }; Body: { enabled: boolean; reason?: string } }>("/admin/modules/:id", async (req, reply) => {
    try {
      const c = asDg(req);
      const st = modules.get(req.params.id);
      if (!st) return reply.code(404).send({ error: "Module inconnu." });
      if (st.def.critical && req.body?.enabled === false) return reply.code(400).send({ error: "Module vital : il ne peut pas être coupé." });
      await setFlag(st.def.id, !!req.body?.enabled, req.body?.reason ?? null, c.userId);
      return { module: st.def.id, enabled: !!req.body?.enabled };
    } catch (e) {
      return adminErr(e, reply);
    }
  });
  app.get("/admin/incidents", async (req, reply) => {
    try {
      asDg(req);
      return await db.query("SELECT id, at, module, kind, message, request_id FROM incidents ORDER BY at DESC LIMIT 100");
    } catch (e) {
      return adminErr(e, reply);
    }
  });
  app.setErrorHandler((err: Error & { statusCode?: number }, _req, reply) => {
    // Erreurs hors modules (JSON mal formé, route inconnue…) : réponse propre, jamais d'arrêt.
    reply.code(err.statusCode && err.statusCode < 500 ? err.statusCode : 500).send({ error: err.statusCode && err.statusCode < 500 ? err.message : "Erreur inattendue." });
  });

  /* ───── Travailleur des envois différés ───── */
  const owner = (topic: string) => [...modules.values()].find((s) => s.def.jobs?.[topic]);
  async function runOutboxOnce(now = new Date()) {
    const res = { done: 0, retried: 0, failed: 0, waiting: 0 };
    const rows = await db.query<{ id: number; clinic_id: string; topic: string; payload: unknown; attempts: number }>(
      "UPDATE outbox SET status = 'en_cours' WHERE id IN (SELECT id FROM outbox WHERE status = 'attente' AND next_at <= $1 ORDER BY id LIMIT 25 FOR UPDATE SKIP LOCKED) RETURNING id, clinic_id, topic, payload, attempts",
      [now.toISOString()],
    );
    await flagOf("__refresh__");
    for (const row of rows) {
      const st = owner(row.topic);
      const later = (ms: number) => new Date(now.getTime() + ms).toISOString();
      if (!st || !availableSync(st.def.id)) {
        // Module destinataire coupé ou en échec : l'envoi attend, sans consommer d'essai.
        await db.query("UPDATE outbox SET status = 'attente', next_at = $2 WHERE id = $1", [row.id, later(60_000)]);
        res.waiting++;
        continue;
      }
      const jc: JobCtx = { clinicId: row.clinic_id, attempt: row.attempts + 1, now, use, breaker, tx: (fn) => db.tx(fn, { clinicId: row.clinic_id }) };
      try {
        await st.def.jobs![row.topic]!(row.payload, jc);
        await db.query("UPDATE outbox SET status = 'fait', done_at = $2, last_error = NULL WHERE id = $1", [row.id, now.toISOString()]);
        res.done++;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (e instanceof ModuleUnavailableError) {
          // Un module dont l'envoi a besoin est coupé : on attend sans consommer d'essai.
          await db.query("UPDATE outbox SET status = 'attente', next_at = $2, last_error = $3 WHERE id = $1", [row.id, later(60_000), msg]);
          res.waiting++;
          continue;
        }
        if (e instanceof BreakerOpenError) {
          await db.query("UPDATE outbox SET status = 'attente', next_at = $2, last_error = $3 WHERE id = $1", [row.id, later(breaker(e.service).opts.cooldownMs), msg]);
          res.waiting++;
          continue;
        }
        const attempts = row.attempts + 1;
        if (attempts >= maxAttempts) {
          await db.query("UPDATE outbox SET status = 'echec', attempts = $2, last_error = $3 WHERE id = $1", [row.id, attempts, msg]);
          await recordIncident(st.def.id, "envoi_differe", e, { clinicId: row.clinic_id });
          res.failed++;
        } else {
          const backoff = Math.min(30_000 * 2 ** (attempts - 1), 6 * 3600_000);
          await db.query("UPDATE outbox SET status = 'attente', attempts = $2, last_error = $3, next_at = $4 WHERE id = $1", [row.id, attempts, msg, later(backoff)]);
          res.retried++;
        }
      }
    }
    return res;
  }
  let timer: NodeJS.Timeout | undefined;
  let busy = false;
  const startWorker = (intervalMs = 5000) => {
    timer = setInterval(() => {
      if (busy) return;
      busy = true;
      runOutboxOnce()
        .catch((e) => recordIncident("noyau", "travailleur", e))
        .finally(() => (busy = false));
    }, intervalMs);
    timer.unref();
  };

  return {
    app,
    modules,
    breaker,
    runOutboxOnce,
    startWorker,
    recordIncident,
    async stop() {
      if (timer) clearInterval(timer);
      await app.close();
    },
  };
}

const lit = (s: string) => `'${s.replace(/'/g, "''")}'`;
