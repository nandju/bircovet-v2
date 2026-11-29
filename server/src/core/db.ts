/**
 * Accès PostgreSQL. Deux branchements, même interface :
 * - production : un vrai serveur PostgreSQL (paquet `pg`, pool de connexions) ;
 * - développement et tests : PGlite (PostgreSQL complet en mémoire, sans installation).
 *
 * Cloisonnement par clinique : chaque requête métier s'exécute dans une transaction
 * sous le rôle `cliva_app`, avec `app.clinic_id` positionné ; les politiques RLS de PostgreSQL
 * empêchent alors de lire ou d'écrire les données d'une autre clinique, même en cas de bug dans le code.
 */
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

export interface Sql {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]>;
}

export interface Db extends Sql {
  /** Transaction ; avec `clinicId`, les règles RLS de cette clinique s'appliquent. */
  tx<T>(fn: (q: Sql) => Promise<T>, opts?: { clinicId?: string }): Promise<T>;
  /** Plusieurs instructions SQL d'un coup (migrations). */
  exec(sql: string): Promise<void>;
  close(): Promise<void>;
}

async function enterClinic(q: Sql, clinicId: string) {
  await q.query("SET LOCAL ROLE cliva_app");
  await q.query("SELECT set_config('app.clinic_id', $1, true)", [clinicId]);
}

export async function pgliteDb(): Promise<Db> {
  const lite = await PGlite.create();
  const wrap = (x: { query: PGlite["query"] }): Sql => ({
    async query<T>(text: string, params?: unknown[]) {
      return (await x.query<T>(text, params as unknown[])).rows;
    },
  });
  // PGlite ne gère qu'une connexion : on enchaîne les transactions (suffisant en test et en développement).
  let chain: Promise<unknown> = Promise.resolve();
  return {
    ...wrap(lite),
    tx<T>(fn: (q: Sql) => Promise<T>, opts?: { clinicId?: string }) {
      const run = chain.then(() =>
        lite.transaction(async (t) => {
          const q = wrap(t);
          if (opts?.clinicId) await enterClinic(q, opts.clinicId);
          return fn(q);
        }),
      );
      chain = run.catch(() => undefined);
      return run as Promise<T>;
    },
    async exec(sql: string) {
      await lite.exec(sql);
    },
    async close() {
      await lite.close();
    },
  };
}

export function postgresDb(url: string, max = 10): Db {
  const pool = new pg.Pool({ connectionString: url, max, statement_timeout: 15000, idleTimeoutMillis: 30000 });
  // Une connexion qui casse ne doit pas faire tomber le processus.
  pool.on("error", (e) => console.error("[db] connexion perdue", e.message));
  const sql: Sql = {
    async query<T>(text: string, params?: unknown[]) {
      return (await pool.query(text, params)).rows as T[];
    },
  };
  return {
    ...sql,
    async tx<T>(fn: (q: Sql) => Promise<T>, opts?: { clinicId?: string }) {
      const c = await pool.connect();
      const q: Sql = { query: async <R>(t: string, p?: unknown[]) => (await c.query(t, p)).rows as R[] };
      try {
        await c.query("BEGIN");
        if (opts?.clinicId) await enterClinic(q, opts.clinicId);
        const out = await fn(q);
        await c.query("COMMIT");
        return out;
      } catch (e) {
        await c.query("ROLLBACK").catch(() => undefined);
        throw e;
      } finally {
        c.release();
      }
    },
    async exec(text: string) {
      await pool.query(text);
    },
    async close() {
      await pool.end();
    },
  };
}

/** Tables communes à tous les modules : migrations, interrupteurs, incidents, envois différés, idempotence, journal. */
export const CORE_SCHEMA = `
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'cliva_app') THEN CREATE ROLE cliva_app NOLOGIN; END IF;
END $$;
GRANT USAGE ON SCHEMA public TO cliva_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO cliva_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO cliva_app;

CREATE TABLE IF NOT EXISTS schema_migrations (
  module text NOT NULL, name text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (module, name)
);
CREATE TABLE IF NOT EXISTS module_flags (
  module text PRIMARY KEY, enabled boolean NOT NULL DEFAULT true, reason text, updated_by text, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS incidents (
  id text PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), module text NOT NULL, kind text NOT NULL,
  message text NOT NULL, stack text, request_id text, clinic_id text
);
CREATE TABLE IF NOT EXISTS outbox (
  id bigserial PRIMARY KEY, clinic_id text NOT NULL, topic text NOT NULL, payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'attente', attempts int NOT NULL DEFAULT 0, next_at timestamptz NOT NULL DEFAULT now(),
  last_error text, created_at timestamptz NOT NULL DEFAULT now(), done_at timestamptz
);
CREATE INDEX IF NOT EXISTS outbox_due ON outbox (status, next_at);
CREATE TABLE IF NOT EXISTS idempotency (
  clinic_id text NOT NULL, key text NOT NULL, module text NOT NULL, status int NOT NULL, body jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (clinic_id, key)
);
CREATE TABLE IF NOT EXISTS audit_log (
  id bigserial PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), clinic_id text NOT NULL, user_id text NOT NULL,
  module text NOT NULL, action text NOT NULL, target text, detail jsonb
);
-- Les tables communes sont écrites par le noyau : le rôle applicatif n'y écrit que par les fonctions du noyau.
GRANT SELECT, INSERT, UPDATE ON outbox, idempotency, audit_log TO cliva_app;
GRANT USAGE, SELECT ON SEQUENCE outbox_id_seq, audit_log_id_seq TO cliva_app;
`;

/** Dépose un envoi différé à traiter dans l'espace `clinicId` (dans la transaction en cours). */
export async function pushOutbox(sql: Sql, clinicId: string, topic: string, payload: unknown) {
  await sql.query("INSERT INTO outbox (clinic_id, topic, payload) VALUES ($1,$2,$3)", [clinicId, topic, JSON.stringify(payload)]);
}

/** Politique RLS standard d'une table métier : une ligne n'est visible que par sa clinique. */
export const rls = (table: string) => `
ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ${table}_clinic ON ${table};
CREATE POLICY ${table}_clinic ON ${table} TO cliva_app
  USING (clinic_id = current_setting('app.clinic_id', true))
  WITH CHECK (clinic_id = current_setting('app.clinic_id', true));
`;
