/**
 * Module Plateforme : suivi des licences et de la maintenance des cabinets clients de Cliva.
 *
 * - Les données commerciales vivent dans l'espace « editeur » : l'éditeur y voit ses cabinets, ses encaissements,
 *   les échéances ; il ne voit RIEN des données des cliniques (règles RLS).
 * - Chaque clinique a, dans son propre espace, une fiche « licence_status » (couverture, lien de paiement en cours),
 *   tenue à jour par la file d'envois. Elle ne voit rien de l'espace éditeur.
 * - Paiement en ligne : la maintenance se paie par un lien (Mobile Money ou carte) sur le compte marchand de l'éditeur ;
 *   le paiement confirmé prolonge la couverture automatiquement. Les paiements reçus autrement (espèces, virement,
 *   chèque) s'enregistrent à la main.
 * - Aucun blocage : une maintenance échue n'empêche jamais une clinique d'accéder à ses données.
 */
import { randomUUID, webcrypto } from "node:crypto";
import * as licNs from "../../../src/lib/licence.ts";
import type { LicencePayload, UsageCounters } from "../../../src/lib/licence.ts";
import * as openNs from "../../../src/lib/opening.ts";
import * as trialNs from "../../../src/lib/demoAccess.ts";
import type { TrialRequest } from "../../../src/lib/demoAccess.ts";

// Le fichier de l'application est chargé en CommonJS : ses fonctions peuvent arriver sous « default ».
const { signLicence, signPayload } = ((licNs as unknown as { default?: typeof licNs }).default ?? licNs) as typeof licNs;
const { cleanPolicy, cleanFeedback } = ((openNs as unknown as { default?: typeof openNs }).default ?? openNs) as typeof openNs;
const { cleanTrialRequest, issueTrialAccess } = ((trialNs as unknown as { default?: typeof trialNs }).default ?? trialNs) as typeof trialNs;
import { pushOutbox, rls, type Sql } from "../core/db.ts";
import { fail, must } from "../core/errors.ts";
import { EDITOR_TENANT, type ModuleDef } from "../core/module.ts";
import type { PaiementsApi, PaymentTarget, Purpose } from "./paiements.ts";

export type Period = "mensuel" | "annuel";

/** Clé privée de signature des licences (JWK JSON), fournie par l'environnement du serveur de l'éditeur. */
let LICENCE_KEY: JsonWebKey | null = null;
export function configureLicences(o: { privateJwk?: string }) {
  LICENCE_KEY = o.privateJwk ? (JSON.parse(o.privateJwk) as JsonWebKey) : null;
}
const EDITOR_TEAM = ["editeur", "editeur_tech", "editeur_paiements"] as const;
export type CoverState = "a_jour" | "a_renouveler" | "en_retard" | "sans";

const DAY = 86400_000;
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Ajoute des périodes à une date de couverture ; repart d'aujourd'hui si la couverture était échue. */
export function extendCoverage(paidUntil: string | null, today: string, period: Period, periods: number) {
  const start = paidUntil && paidUntil > today ? paidUntil : today;
  const d = new Date(`${start}T00:00:00Z`);
  if (period === "annuel") d.setUTCFullYear(d.getUTCFullYear() + periods);
  else d.setUTCMonth(d.getUTCMonth() + periods);
  return iso(d);
}

export function coverState(paidUntil: string | null, today: string, graceDays: number): { state: CoverState; days: number | null } {
  if (!paidUntil) return { state: "sans", days: null };
  const days = Math.round((new Date(`${paidUntil}T00:00:00Z`).getTime() - new Date(`${today}T00:00:00Z`).getTime()) / DAY);
  if (days >= 30) return { state: "a_jour", days };
  if (days >= -graceDays) return { state: "a_renouveler", days };
  return { state: "en_retard", days };
}

interface ClinicRow {
  id: string;
  name: string;
  licence_price: number;
  maintenance_amount: number;
  period: Period;
  paid_until: string | null;
  status: string;
  contact_phone: string | null;
}
const CLINIC_COLS = "id, name, licence_price::float AS licence_price, maintenance_amount::float AS maintenance_amount, period, to_char(paid_until, 'YYYY-MM-DD') AS paid_until, status, contact_phone";

async function clinicOf(sql: Sql, id: string) {
  return (await sql.query<ClinicRow>(`SELECT ${CLINIC_COLS} FROM plat_clinics WHERE id = $1`, [id]))[0];
}
async function licencePaid(sql: Sql, id: string) {
  return (await sql.query<{ p: number }>("SELECT COALESCE(sum(amount),0)::float AS p FROM plat_payments WHERE target = $1 AND kind = 'licence'", [id]))[0]?.p ?? 0;
}

/** Recopie la couverture dans l'espace de la clinique (traité par la file, dans SON espace). */
async function mirror(sql: Sql, c: ClinicRow, extra: Record<string, unknown> = {}) {
  await pushOutbox(sql, c.id, "plateforme.maj_licence", { paidUntil: c.paid_until, maintenanceAmount: c.maintenance_amount, period: c.period, ...extra });
}

/** Enregistre un paiement de l'éditeur (en ligne ou manuel). Rejouer la même référence ne fait rien. */
async function recordPayment(sql: Sql, today: string, p: { target: string; kind: "licence" | "maintenance"; amount: number; fee: number; method: string; reference: string; periods: number }) {
  const c = must(await clinicOf(sql, p.target), "Cabinet introuvable.");
  if (!(p.amount > 0)) fail("Montant invalide.");
  const ins = await sql.query(
    "INSERT INTO plat_payments (id, clinic_id, target, kind, amount, fee, method, reference, periods) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (clinic_id, reference) DO NOTHING RETURNING id",
    [`pp_${randomUUID().slice(0, 12)}`, EDITOR_TENANT, c.id, p.kind, p.amount, p.fee, p.method, p.reference, p.periods],
  );
  if (!ins.length) return c;
  if (p.kind === "maintenance" && p.periods > 0) {
    c.paid_until = extendCoverage(c.paid_until, today, c.period, p.periods);
    await sql.query("UPDATE plat_clinics SET paid_until = $2, link_sent_at = NULL WHERE id = $1", [c.id, c.paid_until]);
  }
  await mirror(sql, c, { pendingIntent: null, pendingUrl: null, pendingAmount: null, lastPayment: { amount: p.amount, at: today } });
  return c;
}

export const plateformeApi: PaymentTarget = {
  /** Paiement en ligne confirmé (exécuté dans l'espace éditeur). */
  async onPaymentReceived(sql, p) {
    const pu = p.purpose as Purpose & { target: string; kind: "licence" | "maintenance"; periods: number };
    await recordPayment(sql, iso(p.now), { target: pu.target, kind: pu.kind, amount: p.amount, fee: p.fee, method: `en_ligne:${p.provider}`, reference: p.reference, periods: pu.kind === "maintenance" ? pu.periods : 0 });
  },
  /** Lien prêt : affiché au DG du cabinet dans Cliva et envoyé par SMS / WhatsApp / Telegram. */
  async onPaymentLink(sql, p) {
    const pu = p.purpose as Purpose & { target: string };
    const c = await clinicOf(sql, pu.target);
    if (!c) return;
    await mirror(sql, c, { pendingIntent: p.intentId, pendingUrl: p.url, pendingAmount: p.amount });
    await pushOutbox(sql, c.id, "notifications.dg", { sujet: "Maintenance Cliva", message: `Votre lien de paiement de maintenance Cliva (${p.amount} FCFA) : ${p.url}`, telephone: c.contact_phone });
  },
};

/** Crée le lien de paiement d'un cabinet (dans l'espace éditeur). */
async function createLink(sql: Sql, use: <T>(m: string) => T, push: (topic: string, payload: unknown) => Promise<void>, by: string, b: { clinicId: string; kind?: "licence" | "maintenance"; periods?: number }) {
  const c = must(await clinicOf(sql, b.clinicId), "Cabinet introuvable.");
  const kind = b.kind ?? "maintenance";
  const periods = Math.max(1, Math.round(b.periods ?? 1));
  let amount: number;
  if (kind === "licence") {
    amount = Math.round((c.licence_price - (await licencePaid(sql, c.id))) * 100) / 100;
    if (amount <= 0) fail("La licence de ce cabinet est déjà réglée.");
  } else {
    if (!(c.maintenance_amount > 0)) fail("Ce cabinet n'a pas de maintenance.");
    amount = c.maintenance_amount * periods;
  }
  await sql.query("UPDATE plat_clinics SET link_sent_at = now() WHERE id = $1", [c.id]);
  const label = kind === "licence" ? "Licence Cliva" : `Maintenance Cliva (${periods} ${c.period === "annuel" ? "an" : "mois"})`;
  return use<PaiementsApi>("paiements").createIntent(sql, EDITOR_TENANT, { purpose: { module: "plateforme", target: c.id, kind, periods }, amount, description: `${label} — ${c.name}`, createdBy: by }, push);
}

export const plateformeModule: ModuleDef = {
  id: "plateforme",
  label: "Licences Cliva",
  provides: plateformeApi,
  autoTrip: { errors: 10, windowMs: 60_000 },
  migrations: [
    {
      name: "001_tables",
      sql: `
CREATE TABLE plat_clinics (
  clinic_id text NOT NULL, id text NOT NULL, name text NOT NULL,
  licence_price numeric(14,2) NOT NULL DEFAULT 0 CHECK (licence_price >= 0),
  maintenance_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (maintenance_amount >= 0),
  period text NOT NULL DEFAULT 'mensuel' CHECK (period IN ('mensuel','annuel')),
  paid_until date, status text NOT NULL DEFAULT 'actif' CHECK (status IN ('prospect','actif','suspendu','resilie')),
  contact_phone text, link_sent_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (clinic_id, id)
);
CREATE TABLE plat_payments (
  id text PRIMARY KEY, clinic_id text NOT NULL, target text NOT NULL, kind text NOT NULL CHECK (kind IN ('licence','maintenance')),
  amount numeric(14,2) NOT NULL CHECK (amount > 0), fee numeric(14,2) NOT NULL DEFAULT 0 CHECK (fee >= 0),
  method text NOT NULL, reference text NOT NULL, periods int NOT NULL DEFAULT 0 CHECK (periods >= 0),
  paid_at timestamptz NOT NULL DEFAULT now(), UNIQUE (clinic_id, reference)
);
CREATE TABLE licence_status (
  clinic_id text PRIMARY KEY, paid_until date, maintenance_amount numeric(14,2), period text,
  pending_intent text, pending_url text, pending_amount numeric(14,2), last_payment jsonb, updated_at timestamptz NOT NULL DEFAULT now()
);
${rls("plat_clinics")}
${rls("plat_payments")}
${rls("licence_status")}`,
    },
    {
      name: "002_licences_usage",
      sql: `
CREATE TABLE plat_licences (
  clinic_id text NOT NULL, id text NOT NULL, target text NOT NULL, payload jsonb NOT NULL, key text NOT NULL,
  issued_by text NOT NULL, issued_at timestamptz NOT NULL DEFAULT now(), revoked_at timestamptz, revoke_reason text, PRIMARY KEY (clinic_id, id)
);
CREATE TABLE plat_usage (
  clinic_id text NOT NULL, target text NOT NULL, month text NOT NULL, counters jsonb NOT NULL, received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (clinic_id, target, month)
);
ALTER TABLE licence_status ADD COLUMN revoked_keys text[] NOT NULL DEFAULT '{}';
${rls("plat_licences")}
${rls("plat_usage")}`,
    },
    {
      name: "003_publicites",
      sql: `
CREATE TABLE plat_ads (
  clinic_id text NOT NULL, id text NOT NULL, ad jsonb NOT NULL, targets text[] NOT NULL DEFAULT '{}', active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (clinic_id, id)
);
CREATE TABLE clinic_ads (
  clinic_id text NOT NULL, id text NOT NULL, ad jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (clinic_id, id)
);
${rls("plat_ads")}
${rls("clinic_ads")}`,
    },
    {
      name: "004_essais",
      sql: `
CREATE TABLE plat_trials (
  clinic_id text NOT NULL, id text NOT NULL, request jsonb NOT NULL,
  status text NOT NULL DEFAULT 'en_attente' CHECK (status IN ('en_attente','valide','refuse')),
  received_at timestamptz NOT NULL DEFAULT now(), decided_at timestamptz, decided_by text, until date, last_key text, note text,
  PRIMARY KEY (clinic_id, id)
);
${rls("plat_trials")}`,
    },
    {
      name: "005_ouverture",
      sql: `
CREATE TABLE plat_openings (
  clinic_id text NOT NULL, target text NOT NULL, policy jsonb NOT NULL, key text NOT NULL, issued_by text NOT NULL, issued_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (clinic_id, target)
);
CREATE TABLE clinic_opening (
  clinic_id text PRIMARY KEY, key text NOT NULL, issued_at timestamptz NOT NULL, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE plat_feedback (
  clinic_id text NOT NULL, id text NOT NULL, target text NOT NULL, feedback jsonb NOT NULL,
  status text NOT NULL DEFAULT 'nouveau' CHECK (status IN ('nouveau','en_cours','traite')), received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (clinic_id, id)
);
${rls("plat_openings")}
${rls("clinic_opening")}
${rls("plat_feedback")}`,
    },
  ],
  routes(r) {
    /* ───── Éditeur ───── */
    r.post("/cliniques", async ({ body }, t) => {
      t.requireRole("editeur");
      const b = body as { id?: string; name?: string; licencePrice?: number; maintenanceAmount?: number; period?: Period; paidUntil?: string | null; status?: string; contactPhone?: string };
      if (!b.id?.trim() || !b.name?.trim()) fail("Identifiant et nom du cabinet obligatoires.");
      const rows = await t.sql.query<ClinicRow>(
        `INSERT INTO plat_clinics (clinic_id, id, name, licence_price, maintenance_amount, period, paid_until, status, contact_phone) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (clinic_id, id) DO UPDATE SET name = $3, licence_price = $4, maintenance_amount = $5, period = $6, paid_until = COALESCE($7, plat_clinics.paid_until), status = $8, contact_phone = $9
         RETURNING ${CLINIC_COLS}`,
        [EDITOR_TENANT, b.id.trim(), b.name.trim(), b.licencePrice ?? 0, b.maintenanceAmount ?? 0, b.period ?? "mensuel", b.paidUntil ?? null, b.status ?? "actif", b.contactPhone ?? null],
      );
      await mirror(t.sql, rows[0]!);
      await t.audit("Cabinet client enregistré", b.id);
      return rows[0];
    });
    r.get("/cliniques", async ({ query }, t) => {
      t.requireRole("editeur");
      const today = iso(t.ctx.now);
      const grace = Number(query.tolerance ?? 15);
      const rows = await t.sql.query<ClinicRow & { licence_paid: number; pending: number }>(
        `SELECT ${CLINIC_COLS},
          (SELECT COALESCE(sum(amount),0)::float FROM plat_payments p WHERE p.target = c.id AND p.kind = 'licence') AS licence_paid
         FROM plat_clinics c ORDER BY name`,
      );
      return rows.map((c) => ({ ...c, licenceDue: Math.max(0, c.licence_price - c.licence_paid), ...coverState(c.paid_until, today, grace) }));
    });
    r.get("/cliniques/:id/paiements", async ({ params }, t) => {
      t.requireRole("editeur");
      return t.sql.query("SELECT id, kind, amount::float AS amount, fee::float AS fee, method, reference, periods, paid_at FROM plat_payments WHERE target = $1 ORDER BY paid_at DESC", [params.id]);
    });
    /** Paiement reçu hors ligne (espèces, virement, chèque, Mobile Money direct). */
    r.post(
      "/paiements",
      async ({ body }, t) => {
        t.requireRole("editeur");
        const b = body as { clinicId?: string; kind?: "licence" | "maintenance"; amount?: number; periods?: number; method?: string; reference?: string };
        if (!b.clinicId || (b.kind !== "licence" && b.kind !== "maintenance")) fail("Cabinet et type de paiement obligatoires.");
        if (!["especes", "virement", "cheque", "mobile_money"].includes(b.method ?? "")) fail("Mode de paiement inconnu.");
        const c = await recordPayment(t.sql, iso(t.ctx.now), { target: b.clinicId, kind: b.kind, amount: Number(b.amount), fee: 0, method: b.method!, reference: b.reference?.trim() || `manuel-${t.ctx.requestId}`, periods: b.kind === "maintenance" ? Math.max(0, Math.round(b.periods ?? 1)) : 0 });
        await t.audit("Paiement de licence enregistré", c.id, { kind: b.kind, amount: b.amount });
        return { clinicId: c.id, paidUntil: c.paid_until };
      },
      { idempotent: true },
    );
    r.post(
      "/liens",
      async ({ body }, t) => {
        t.requireRole("editeur");
        return createLink(t.sql, t.use, (topic, payload) => t.outbox.push(topic, payload), t.ctx.userId, body as { clinicId: string; kind?: "licence" | "maintenance"; periods?: number });
      },
      { idempotent: true },
    );
    /** Rappels : un lien de paiement pour chaque cabinet dont la maintenance échoit bientôt (à lancer chaque jour). */
    r.post("/rappels", async ({ body }, t) => {
      t.requireRole("editeur");
      const days = Number((body as { jours?: number }).jours ?? 15);
      const limit = iso(new Date(t.ctx.now.getTime() + days * DAY));
      const due = await t.sql.query<{ id: string }>(
        `SELECT id FROM plat_clinics WHERE status = 'actif' AND maintenance_amount > 0 AND paid_until IS NOT NULL AND paid_until <= $1
         AND (link_sent_at IS NULL OR link_sent_at < $2)`,
        [limit, new Date(t.ctx.now.getTime() - 7 * DAY).toISOString()],
      );
      for (const c of due) await createLink(t.sql, t.use, (topic, payload) => t.outbox.push(topic, payload), t.ctx.userId, { clinicId: c.id });
      return { liens: due.length };
    });
    /** Signe une clé de licence avec la clé privée de l'éditeur (jamais exposée à la console ni aux cliniques). */
    r.post(
      "/licences",
      async ({ body }, t) => {
        t.requireRole("editeur", "editeur_tech", "editeur_paiements");
        if (!LICENCE_KEY) fail("Signature des licences non configurée (LICENCE_PRIVATE_KEY).");
        const p = body as LicencePayload;
        if (p?.v !== 1 || !p.id || !p.clinicId || !/^\d{4}-\d{2}-\d{2}$/.test(p.expiresAt ?? "") || !Array.isArray(p.features) || (p.lifetime !== undefined && !Array.isArray(p.lifetime)) || (p.maintenanceUntil !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(p.maintenanceUntil))) fail("Contenu de licence invalide.");
        must(await clinicOf(t.sql, p.clinicId), "Cabinet introuvable.");
        const payload: LicencePayload = { ...p, issuedAt: t.ctx.now.toISOString() };
        const key = await signLicence(payload, LICENCE_KEY, webcrypto.subtle as unknown as SubtleCrypto);
        await t.sql.query("INSERT INTO plat_licences (clinic_id, id, target, payload, key, issued_by) VALUES ($1,$2,$3,$4,$5,$6)", [EDITOR_TENANT, payload.id, payload.clinicId, JSON.stringify(payload), key, t.ctx.userId]);
        await t.audit("Clé de licence délivrée", payload.clinicId, { id: payload.id, plan: payload.plan, expiresAt: payload.expiresAt });
        return { key, payload };
      },
      { idempotent: true },
    );
    r.get("/licences", async ({ query }, t) => {
      t.requireRole(...EDITOR_TEAM);
      return t.sql.query("SELECT id, target, payload, key, issued_by, issued_at, revoked_at, revoke_reason FROM plat_licences WHERE ($1::text IS NULL OR target = $1) ORDER BY issued_at DESC", [query.clinique ?? null]);
    });
    r.post("/licences/:id/revoquer", async ({ params, body }, t) => {
      t.requireRole("editeur");
      const reason = String((body as { motif?: string })?.motif ?? "").trim();
      if (!reason) fail("Motif requis.");
      const rows = await t.sql.query<{ target: string }>("UPDATE plat_licences SET revoked_at = now(), revoke_reason = $2 WHERE id = $1 AND revoked_at IS NULL RETURNING target", [params.id, reason]);
      const row = must(rows[0], "Clé introuvable ou déjà révoquée.");
      const c = await clinicOf(t.sql, row.target);
      if (c) await mirrorRevocation(t.sql, c.id, params.id!);
      await t.audit("Clé de licence révoquée", row.target, { id: params.id, reason });
      return { ok: true };
    });
    r.get("/usage", async ({ query }, t) => {
      t.requireRole(...EDITOR_TEAM);
      return t.sql.query("SELECT target, month, counters, received_at FROM plat_usage WHERE ($1::text IS NULL OR month = $1) ORDER BY month DESC, target", [query.mois ?? null]);
    });
    r.get("/synthese", async (_i, t) => {
      t.requireRole("editeur");
      const today = iso(t.ctx.now);
      const in30 = iso(new Date(t.ctx.now.getTime() + 30 * DAY));
      const q = async (s: string, p: unknown[] = []) => (await t.sql.query<{ v: number }>(s, p))[0]?.v ?? 0;
      return {
        licences: await q("SELECT COALESCE(sum(amount),0)::float AS v FROM plat_payments WHERE kind = 'licence'"),
        maintenance: await q("SELECT COALESCE(sum(amount),0)::float AS v FROM plat_payments WHERE kind = 'maintenance'"),
        fraisIntegrateur: await q("SELECT COALESCE(sum(fee),0)::float AS v FROM plat_payments"),
        resteLicences: await q("SELECT COALESCE(sum(GREATEST(0, c.licence_price - (SELECT COALESCE(sum(amount),0) FROM plat_payments p WHERE p.target = c.id AND p.kind = 'licence'))),0)::float AS v FROM plat_clinics c WHERE c.status <> 'prospect'"),
        echeances30j: await q("SELECT COALESCE(sum(maintenance_amount),0)::float AS v FROM plat_clinics WHERE status = 'actif' AND paid_until IS NOT NULL AND paid_until <= $1", [in30]),
        enRetard: await q("SELECT count(*)::float AS v FROM plat_clinics WHERE status = 'actif' AND paid_until < $1", [today]),
      };
    });

    /* ───── Démo publique : demandes d'essai (sans connexion), validées par l'éditeur pour une durée ───── */
    r.post(
      "/essai",
      async ({ body }, t) => {
        const req = cleanTrialRequest((body ?? {}) as Partial<TrialRequest>, t.ctx.now.toISOString());
        if (typeof req === "string") fail(req);
        const r0 = req as TrialRequest;
        const pending = (await t.sql.query<{ n: number }>("SELECT count(*)::int AS n FROM plat_trials WHERE clinic_id = $1 AND status = 'en_attente'", [EDITOR_TENANT]))[0]?.n ?? 0;
        if (pending >= 500) fail("Trop de demandes en attente : réessayez plus tard.");
        const recent = (await t.sql.query<{ n: number }>("SELECT count(*)::int AS n FROM plat_trials WHERE clinic_id = $1 AND request->>'phone' = $2 AND received_at > now() - interval '1 day'", [EDITOR_TENANT, r0.phone]))[0]?.n ?? 0;
        if (recent >= 3) fail("Votre demande est déjà enregistrée : l'équipe Cliva vous recontacte.");
        await t.sql.query("INSERT INTO plat_trials (clinic_id, id, request) VALUES ($1,$2,$3) ON CONFLICT (clinic_id, id) DO NOTHING", [EDITOR_TENANT, r0.id, JSON.stringify(r0)]);
        return { statut: "recue", id: r0.id };
      },
      { public: true },
    );
    r.get("/essais", async (_i, t) => {
      t.requireRole(...EDITOR_TEAM);
      return t.sql.query("SELECT id, request, status, received_at, decided_at, decided_by, to_char(until, 'YYYY-MM-DD') AS until, note FROM plat_trials ORDER BY received_at DESC LIMIT 500");
    });
    r.post(
      "/essais/:id/valider",
      async ({ params, body }, t) => {
        t.requireRole(...EDITOR_TEAM);
        if (!LICENCE_KEY) fail("Signature des accès non configurée (LICENCE_PRIVATE_KEY).");
        const b = (body ?? {}) as { days?: number; request?: Partial<TrialRequest>; note?: string };
        const days = Math.round(Number(b.days));
        if (!(days >= 1 && days <= 365)) fail("Durée d'essai : de 1 à 365 jours.");
        let row = (await t.sql.query<{ request: TrialRequest }>("SELECT request FROM plat_trials WHERE id = $1", [params.id]))[0];
        if (!row && b.request) {
          // Demande reçue par WhatsApp ou e-mail et collée dans la console.
          const req = cleanTrialRequest({ ...b.request, id: params.id }, t.ctx.now.toISOString());
          if (typeof req === "string") fail(req);
          await t.sql.query("INSERT INTO plat_trials (clinic_id, id, request) VALUES ($1,$2,$3)", [EDITOR_TENANT, params.id, JSON.stringify(req)]);
          row = { request: req as TrialRequest };
        }
        const req = must(row, "Demande d'essai introuvable.").request;
        const { key, access } = await issueTrialAccess(req, days, iso(t.ctx.now), LICENCE_KEY, t.ctx.now.toISOString());
        await t.sql.query("UPDATE plat_trials SET status = 'valide', decided_at = now(), decided_by = $2, until = $3, last_key = $4, note = COALESCE($5, note) WHERE id = $1", [params.id, t.ctx.userId, access.until, key, b.note?.trim() || null]);
        await t.audit("Essai validé", params.id, { org: req.org, days, until: access.until });
        return { key, until: access.until };
      },
      { idempotent: true },
    );
    r.post("/essais/:id/refuser", async ({ params, body }, t) => {
      t.requireRole(...EDITOR_TEAM);
      const note = String((body as { note?: string })?.note ?? "").slice(0, 300) || null;
      const rows = await t.sql.query("UPDATE plat_trials SET status = 'refuse', decided_at = now(), decided_by = $2, note = $3 WHERE id = $1 RETURNING id", [params.id, t.ctx.userId, note]);
      must(rows[0], "Demande d'essai introuvable.");
      await t.audit("Demande d'essai refusée", params.id);
      return { statut: "refusee" };
    });

    /* ───── Éditeur : publicités poussées dans les applications des cliniques (les cliniques n'en créent pas) ───── */
    r.post(
      "/publicites",
      async ({ body }, t) => {
        t.requireRole("editeur", "editeur_tech");
        const ad = cleanAd(body);
        const targets = Array.isArray((body as { targets?: unknown }).targets) ? ((body as { targets: unknown[] }).targets.filter((x) => typeof x === "string") as string[]).slice(0, 500) : [];
        const active = (body as { active?: boolean }).active !== false;
        await t.sql.query(
          `INSERT INTO plat_ads (clinic_id, id, ad, targets, active, updated_at) VALUES ($1,$2,$3,$4,$5, now())
           ON CONFLICT (clinic_id, id) DO UPDATE SET ad = $3, targets = $4, active = $5, updated_at = now()`,
          [EDITOR_TENANT, ad.id, JSON.stringify(ad), targets, active],
        );
        // Chaque clinique reçoit la publicité (ou son retrait) dans SON espace, par la file d'envois.
        const clinics = await t.sql.query<{ id: string }>("SELECT id FROM plat_clinics WHERE status IN ('actif','suspendu')");
        for (const c of clinics) await pushOutbox(t.sql, c.id, "plateforme.publicite", { ad, show: active && (!targets.length || targets.includes(c.id)) });
        await t.audit(active ? "Publicité diffusée" : "Publicité retirée", ad.id, { cliniques: targets.length || "toutes" });
        return { id: ad.id, cliniques: targets.length ? targets.length : clinics.length };
      },
      { idempotent: true },
    );
    r.get("/publicites", async (_i, t) => {
      t.requireRole(...EDITOR_TEAM);
      return t.sql.query("SELECT id, ad, targets, active, updated_at FROM plat_ads ORDER BY updated_at DESC");
    });
    /** Cabinet : publicités reçues de l'éditeur (lecture seule, dans son espace). */
    r.get("/publicites-recues", async (_i, t) => t.sql.query("SELECT id, ad FROM clinic_ads ORDER BY updated_at DESC"));

    /* ───── Ouverture : pages et fonctions ouvertes, fermées ou à l'essai, par clinique ───── */
    r.post("/ouvertures", async ({ body }, t) => {
      t.requireRole("editeur", "editeur_tech");
      if (!LICENCE_KEY) fail("Signature non configurée (LICENCE_PRIVATE_KEY).");
      const p = cleanPolicy({ ...(body as object), issuedAt: t.ctx.now.toISOString() });
      if (!p) return fail("Réglage invalide.");
      const c = must(await clinicOf(t.sql, p.clinicId), "Cabinet introuvable.");
      const key = await signPayload(p, LICENCE_KEY, webcrypto.subtle as unknown as SubtleCrypto);
      await t.sql.query(
        `INSERT INTO plat_openings (clinic_id, target, policy, key, issued_by, issued_at) VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (clinic_id, target) DO UPDATE SET policy = $3, key = $4, issued_by = $5, issued_at = $6`,
        [EDITOR_TENANT, c.id, JSON.stringify(p), key, t.ctx.userId, p.issuedAt],
      );
      await pushOutbox(t.sql, c.id, "plateforme.ouverture", { key, issuedAt: p.issuedAt });
      await t.audit("Réglage d'ouverture envoyé", c.id, { fermes: p.closed.length, essais: p.pilots.length, pages: p.pages.length });
      return { key, issuedAt: p.issuedAt };
    });
    r.get("/ouvertures", async (_i, t) => {
      t.requireRole(...EDITOR_TEAM);
      return t.sql.query("SELECT target, policy, issued_at FROM plat_openings ORDER BY target");
    });
    r.get("/retours", async (_i, t) => {
      t.requireRole(...EDITOR_TEAM);
      return t.sql.query("SELECT id, target, feedback, status, received_at FROM plat_feedback ORDER BY received_at DESC LIMIT 500");
    });
    r.post("/retours/:id/etat", async ({ params, body }, t) => {
      t.requireRole("editeur", "editeur_tech");
      const status = String((body as { status?: string })?.status ?? "");
      if (!["nouveau", "en_cours", "traite"].includes(status)) fail("État inconnu.");
      must((await t.sql.query("UPDATE plat_feedback SET status = $2 WHERE id = $1 RETURNING id", [params.id, status]))[0], "Avis introuvable.");
      return { ok: true };
    });
    /** Cabinet : son réglage, signé (l'application vérifie la signature). */
    r.get("/mon-ouverture", async (_i, t) => ({ key: (await t.sql.query<{ key: string }>("SELECT key FROM clinic_opening"))[0]?.key ?? null }));
    /** Cabinet : avis sur une fonction à l'essai, déposé dans l'espace éditeur. L'identité de la clinique vient de sa session. */
    r.post("/retours", async ({ body }, t) => {
      const f = cleanFeedback(body);
      if (!f) return fail("Avis illisible.");
      await t.outbox.push("plateforme.retour", { clinicId: t.ctx.clinicId, feedback: { ...f, clinicId: t.ctx.clinicId } }, { clinicId: EDITOR_TENANT });
      return { statut: "envoye" };
    });

    /* ───── Cabinet : compteurs d'usage (nombres seulement) déposés dans l'espace éditeur ───── */
    r.post(
      "/usage",
      async ({ body }, t) => {
        t.requireRole("dg", "gerant", "associe");
        const u = body as UsageCounters;
        if (!/^\d{4}-\d{2}$/.test(u?.month ?? "")) fail("Mois invalide.");
        // Seuls des nombres passent : tout autre champ est retiré avant de quitter l'espace de la clinique.
        const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? Math.round(x) : 0);
        const species = Object.fromEntries(Object.entries(u.species ?? {}).slice(0, 30).map(([k, v]) => [String(k).slice(0, 30), num(v)]));
        // Maladies (si la clinique l'accepte) : un libellé court et deux nombres, rien d'autre.
        const pathologies = u.pathologies && typeof u.pathologies === "object" ? Object.fromEntries(Object.entries(u.pathologies).slice(0, 30).map(([k, v]) => [String(k).replace(/[\u0000-\u001f<>]/g, "").slice(0, 60), { d: num((v as { d?: unknown })?.d), s: num((v as { s?: unknown })?.s) }])) : undefined;
        const ads = u.ads && typeof u.ads === "object" ? Object.fromEntries(Object.entries(u.ads).slice(0, 50).filter(([k]) => /^[\w-]{3,40}$/.test(k)).map(([k, v]) => [k, { v: num((v as { v?: unknown })?.v), c: num((v as { c?: unknown })?.c) }])) : undefined;
        // Comptes par libellé (molécules, maladies, couples) : un libellé court et un nombre, rien d'autre.
        const key = (k: string, n = 120) => String(k).replace(/[\u0000-\u001f<>]/g, "").slice(0, n);
        const counts = (o: unknown, max: number) => (o && typeof o === "object" ? Object.fromEntries(Object.entries(o).slice(0, max).map(([k, v]) => [key(k), num(v)])) : undefined);
        const pairsDS = (o: unknown, max: number) => (o && typeof o === "object" ? Object.fromEntries(Object.entries(o).slice(0, max).map(([k, v]) => [key(k, 60), { d: num((v as { d?: unknown })?.d), s: num((v as { s?: unknown })?.s) }])) : undefined);
        const campaigns = u.campaigns && typeof u.campaigns === "object" ? Object.fromEntries(Object.entries(u.campaigns).slice(0, 20).map(([k, v]) => [key(k, 60), { kind: key(String((v as { kind?: unknown })?.kind ?? ""), 20), acts: num((v as { acts?: unknown })?.acts) }])) : undefined;
        const pages = u.pages && typeof u.pages === "object" ? Object.fromEntries(Object.entries(u.pages).filter(([k]) => /^\/[a-z0-9/-]{0,60}$/.test(k)).slice(0, 200).map(([k, v]) => { const x = (v ?? {}) as Record<string, unknown>; return [k, { n: num(x.n), u: num(x.u), s: num(x.s), e: num(x.e) }]; })) : undefined;
        const clean = { pages, month: u.month, animalsTotal: num(u.animalsTotal), animalsSeen: num(u.animalsSeen), newAnimals: num(u.newAnimals), consultations: num(u.consultations), vaccinations: num(u.vaccinations), hospitalisations: num(u.hospitalisations), necropsies: num(u.necropsies), prescriptions: num(u.prescriptions), activeUsers: num(u.activeUsers), sites: num(u.sites), species, appVersion: String(u.appVersion ?? "").slice(0, 20), missions: num(u.missions), farmVaccinated: num(u.farmVaccinated), pharmacySales: num(u.pharmacySales), diagnosed: num(u.diagnosed), suspected: num(u.suspected), pathologies, ads, campaigns, vaccinesByDisease: counts(u.vaccinesByDisease, 30), mdo: pairsDS(u.mdo, 20), molecules: counts(u.molecules, 40), pairs: counts(u.pairs, 60) };
        await t.outbox.push("plateforme.usage", { clinicId: t.ctx.clinicId, counters: clean }, { clinicId: EDITOR_TENANT });
        return { statut: "envoye" };
      },
    );

    /* ───── Cabinet (DG) : sa propre couverture ───── */
    r.get("/ma-licence", async ({ query }, t) => {
      t.requireRole("dg");
      const s = (await t.sql.query<{ paid_until: string | null; maintenance_amount: number | null; period: Period | null; pending_url: string | null; pending_amount: number | null; last_payment: unknown; revoked_keys: string[] }>(
        "SELECT to_char(paid_until, 'YYYY-MM-DD') AS paid_until, maintenance_amount::float AS maintenance_amount, period, pending_url, pending_amount::float AS pending_amount, last_payment, revoked_keys FROM licence_status",
      ))[0];
      if (!s) return { state: "sans", days: null };
      return { ...s, ...coverState(s.paid_until, iso(t.ctx.now), Number(query.tolerance ?? 15)) };
    });
    r.post(
      "/payer",
      async ({ body }, t) => {
        t.requireRole("dg");
        const periods = Math.max(1, Math.round((body as { periods?: number }).periods ?? 1));
        // La clinique ne lit pas l'espace éditeur : elle y dépose une demande, traitée par la file.
        await t.outbox.push("plateforme.demande_lien", { clinicId: t.ctx.clinicId, periods, by: t.ctx.userId }, { clinicId: EDITOR_TENANT });
        await t.audit("Lien de paiement de maintenance demandé", undefined, { periods });
        return { statut: "en_preparation" };
      },
      { idempotent: true },
    );
  },
  jobs: {
    /** Réglage d'ouverture rangé dans l'espace de la clinique ; un envoi en retard n'écrase pas un plus récent. */
    async "plateforme.ouverture"(payload, jc) {
      const p = payload as { key: string; issuedAt: string };
      await jc.tx(async (sql) => {
        await sql.query(
          `INSERT INTO clinic_opening (clinic_id, key, issued_at) VALUES ($1,$2,$3)
           ON CONFLICT (clinic_id) DO UPDATE SET key = $2, issued_at = $3, updated_at = now() WHERE clinic_opening.issued_at <= $3`,
          [jc.clinicId, p.key, p.issuedAt],
        );
      });
    },
    async "plateforme.retour"(payload, jc) {
      const p = payload as { clinicId: string; feedback: { id: string } };
      await jc.tx(async (sql) => {
        await sql.query("INSERT INTO plat_feedback (clinic_id, id, target, feedback) VALUES ($1,$2,$3,$4) ON CONFLICT (clinic_id, id) DO NOTHING", [EDITOR_TENANT, `${p.clinicId}:${p.feedback.id}`, p.clinicId, JSON.stringify(p.feedback)]);
      });
    },
    /** Compteurs d'usage d'une clinique, rangés dans l'espace éditeur (un enregistrement par mois). */
    async "plateforme.usage"(payload, jc) {
      const b = payload as { clinicId: string; counters: UsageCounters };
      await jc.tx(async (sql) => {
        await sql.query(
          `INSERT INTO plat_usage (clinic_id, target, month, counters) VALUES ($1,$2,$3,$4)
           ON CONFLICT (clinic_id, target, month) DO UPDATE SET counters = $4, received_at = now()`,
          [EDITOR_TENANT, b.clinicId, b.counters.month, JSON.stringify(b.counters)],
        );
      });
    },
    /** Publicité de l'éditeur rangée (ou retirée) dans l'espace de la clinique. */
    async "plateforme.publicite"(payload, jc) {
      const p = payload as { ad: { id: string }; show: boolean };
      await jc.tx(async (sql) => {
        if (p.show) await sql.query("INSERT INTO clinic_ads (clinic_id, id, ad, updated_at) VALUES ($1,$2,$3, now()) ON CONFLICT (clinic_id, id) DO UPDATE SET ad = $3, updated_at = now()", [jc.clinicId, p.ad.id, JSON.stringify(p.ad)]);
        else await sql.query("DELETE FROM clinic_ads WHERE id = $1", [p.ad.id]);
      });
    },
    /** Traité dans l'espace éditeur. */
    async "plateforme.demande_lien"(payload, jc) {
      const b = payload as { clinicId: string; periods: number; by: string };
      await jc.tx(async (sql) => {
        if (!(await clinicOf(sql, b.clinicId))) return; // cabinet inconnu de l'éditeur : rien à faire
        await createLink(sql, jc.use, (topic, p) => pushOutbox(sql, EDITOR_TENANT, topic, p), b.by, { clinicId: b.clinicId, periods: b.periods });
      });
    },
    /** Traité dans l'espace de la clinique. */
    async "plateforme.maj_licence"(payload, jc) {
      const p = payload as { paidUntil: string | null; maintenanceAmount: number; period: Period; pendingIntent?: string | null; pendingUrl?: string | null; pendingAmount?: number | null; lastPayment?: unknown };
      await jc.tx(async (sql) => {
        await sql.query(
          `INSERT INTO licence_status (clinic_id, paid_until, maintenance_amount, period, pending_intent, pending_url, pending_amount, last_payment, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8, now())
           ON CONFLICT (clinic_id) DO UPDATE SET paid_until = $2, maintenance_amount = $3, period = $4,
             pending_intent = CASE WHEN $9 THEN $5 ELSE licence_status.pending_intent END,
             pending_url = CASE WHEN $9 THEN $6 ELSE licence_status.pending_url END,
             pending_amount = CASE WHEN $9 THEN $7 ELSE licence_status.pending_amount END,
             last_payment = COALESCE($8, licence_status.last_payment), updated_at = now()`,
          [jc.clinicId, p.paidUntil, p.maintenanceAmount, p.period, p.pendingIntent ?? null, p.pendingUrl ?? null, p.pendingAmount ?? null, p.lastPayment ? JSON.stringify(p.lastPayment) : null, "pendingUrl" in p],
        );
      });
    },
    /** Traité dans l'espace de la clinique : la clé révoquée est notée, Cliva revient au cœur à la prochaine lecture. */
    async "plateforme.revocation"(payload, jc) {
      const p = payload as { keyId: string };
      await jc.tx(async (sql) => {
        await sql.query(
          `INSERT INTO licence_status (clinic_id, revoked_keys, updated_at) VALUES ($1, ARRAY[$2]::text[], now())
           ON CONFLICT (clinic_id) DO UPDATE SET revoked_keys = array_append(array_remove(licence_status.revoked_keys, $2), $2), updated_at = now()`,
          [jc.clinicId, p.keyId],
        );
      });
    },
  },
};

/** Fait savoir à la clinique qu'une de ses clés est révoquée (elle le lit dans sa propre fiche licence_status). */
/** Publicité reçue de la console : seuls les champs attendus, tailles bornées, liens https uniquement. */
function cleanAd(b: unknown) {
  const a = (b ?? {}) as Record<string, unknown>;
  const str = (x: unknown, n: number) => (typeof x === "string" ? x.trim().slice(0, n) : "");
  const id = str(a.id, 40);
  if (!/^[\w-]{3,40}$/.test(id)) fail("Identifiant de publicité invalide.");
  const title = str(a.title, 120);
  const image = typeof a.image === "string" && /^data:image\/(png|jpeg|webp|gif);base64,/.test(a.image) && a.image.length <= 1_500_000 ? a.image : undefined;
  if (!title && !image) fail("Titre ou image requis.");
  const link = typeof a.link === "string" && /^https:\/\//.test(a.link) ? a.link.slice(0, 300) : undefined;
  const placements = Array.isArray(a.placements) ? a.placements.filter((p) => p === "dashboard" || p === "connexion" || p === "pharmacie") : [];
  const day = (x: unknown) => (typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : undefined);
  return { id, title, sponsor: str(a.sponsor, 80), text: str(a.text, 400), image, link, placements: placements.length ? placements : ["dashboard"], from: day(a.from), to: day(a.to) };
}

async function mirrorRevocation(sql: Sql, clinicId: string, keyId: string) {
  await pushOutbox(sql, clinicId, "plateforme.revocation", { keyId });
}
