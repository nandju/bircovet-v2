/**
 * Module Paiements en ligne (Mobile Money, carte) via un intégrateur : CinetPay, PayDunya, Paystack, Wave…
 *
 * Deux circuits, un seul module :
 * - une clinique encaisse ses factures sur SON compte marchand (ses propres clés, chiffrées en base) ;
 * - l'éditeur encaisse les licences et la maintenance sur SON compte (espace « editeur »).
 * Cliva ne détient jamais l'argent d'une clinique : il crée le lien et constate le paiement.
 *
 * Isolement :
 * - aucun appel à l'intégrateur pendant une requête : création du lien et vérification passent par la file d'envois ;
 * - un disjoncteur par intégrateur ; s'il est en panne, espèces, chèque et virement fonctionnent comme avant ;
 * - un paiement n'est constaté qu'après une vérification auprès de l'intégrateur (jamais sur la foi du webhook
 *   ni de la page de retour, qui peuvent être falsifiés) ; un webhook mal signé est refusé ;
 * - la même confirmation reçue plusieurs fois n'est comptée qu'une fois ;
 * - si le module destinataire (Facturation, Plateforme) est coupé, la confirmation attend sans être perdue.
 */
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { pushOutbox, rls, type Sql } from "../core/db.ts";
import { DomainError, fail, must } from "../core/errors.ts";
import { respond, type JobCtx, type ModuleDef } from "../core/module.ts";

/* ───────────── Intégrateurs ───────────── */

export type ProviderStatus = "paye" | "en_attente" | "echoue" | "annule";

export interface ProviderAccount {
  apiKey: string;
  webhookSecret: string;
  /** Identifiant complémentaire (site_id CinetPay, clé publique…). */
  extra?: string;
}

export interface CheckoutRequest {
  reference: string;
  amount: number;
  currency: "XOF";
  description: string;
  customerPhone?: string;
  notifyUrl: string;
  returnUrl?: string;
}

export interface PaymentProvider {
  id: string;
  label: string;
  createCheckout(acc: ProviderAccount, req: CheckoutRequest): Promise<{ checkoutUrl: string; providerRef?: string }>;
  /** État réel du paiement, demandé à l'intégrateur. Seule source de vérité. */
  verify(acc: ProviderAccount, reference: string): Promise<{ status: ProviderStatus; amount: number; fee: number; providerRef?: string }>;
  /** Référence annoncée par un webhook (non fiable tant que la signature n'est pas vérifiée). */
  webhookReference(body: unknown): string | undefined;
  checkSignature(acc: ProviderAccount, headers: Record<string, string | string[] | undefined>, rawBody: string): boolean;
}

/**
 * Intégrateur simulé : démonstration et tests.
 * Les vrais branchements (CinetPay, PayDunya, Paystack, Wave) implémentent la même interface
 * à partir de la documentation et du bac à sable de l'intégrateur choisi, une fois le compte marchand ouvert.
 */
export class SimulatedProvider implements PaymentProvider {
  id = "simule";
  label = "Intégrateur simulé";
  /** Panne simulée : toute requête vers l'intégrateur échoue. */
  down = false;
  /** Frais de l'intégrateur (taux). */
  feeRate = 0.02;
  readonly checkouts = new Map<string, { amount: number; status: ProviderStatus; paid: number }>();

  private guard() {
    if (this.down) throw new Error("Intégrateur injoignable");
  }
  async createCheckout(_acc: ProviderAccount, req: CheckoutRequest) {
    this.guard();
    this.checkouts.set(req.reference, { amount: req.amount, status: "en_attente", paid: 0 });
    return { checkoutUrl: `https://paiement.simule.cliva/${req.reference}`, providerRef: `SIM-${req.reference}` };
  }
  async verify(_acc: ProviderAccount, reference: string) {
    this.guard();
    const c = this.checkouts.get(reference);
    if (!c) return { status: "echoue" as const, amount: 0, fee: 0 };
    return { status: c.status, amount: c.paid, fee: Math.round(c.paid * this.feeRate), providerRef: `SIM-${reference}` };
  }
  webhookReference(body: unknown) {
    const r = (body as { reference?: unknown } | null)?.reference;
    return typeof r === "string" ? r : undefined;
  }
  checkSignature(acc: ProviderAccount, headers: Record<string, string | string[] | undefined>, rawBody: string) {
    return safeEqual(String(headers["x-signature"] ?? ""), hmac(acc.webhookSecret, rawBody));
  }
  /** Le client paie (test, démonstration). */
  pay(reference: string, amount?: number) {
    const c = must(this.checkouts.get(reference), "Paiement simulé introuvable.");
    c.paid = amount ?? c.amount;
    c.status = "paye";
  }
  /** Webhook tel que l'intégrateur l'enverrait (signé avec le secret du compte). */
  webhook(reference: string, webhookSecret: string, claimed: ProviderStatus = "paye") {
    const raw = JSON.stringify({ reference, status: claimed });
    return { raw, headers: { "content-type": "application/json", "x-signature": hmac(webhookSecret, raw) } };
  }
}

const hmac = (secret: string, data: string) => createHmac("sha256", secret).update(data).digest("hex");
const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/* ───────────── Configuration ───────────── */

const providers = new Map<string, PaymentProvider>();
export const simulatedProvider = new SimulatedProvider();
providers.set(simulatedProvider.id, simulatedProvider);

let cfg = { key: createHash("sha256").update("dev-secret-a-changer:paiements").digest(), publicUrl: "http://localhost:4000", linkHours: 48 };

/** À appeler au démarrage : clé de chiffrement des identifiants, adresse publique (webhooks), intégrateurs réels. */
export function configurePayments(o: { secret: string; publicUrl?: string; linkHours?: number; providers?: PaymentProvider[] }) {
  cfg = { key: createHash("sha256").update(`${o.secret}:paiements`).digest(), publicUrl: o.publicUrl ?? cfg.publicUrl, linkHours: o.linkHours ?? cfg.linkHours };
  for (const p of o.providers ?? []) providers.set(p.id, p);
}
export const paymentProviders = () => [...providers.values()].map((p) => ({ id: p.id, label: p.label }));

/** Identifiants marchands chiffrés en base (AES-256-GCM) : une copie de la base ne suffit pas à les lire. */
function seal(text: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", cfg.key, iv);
  const enc = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return `${iv.toString("base64")}.${c.getAuthTag().toString("base64")}.${enc.toString("base64")}`;
}
function open(sealed: string) {
  const [iv, tag, enc] = sealed.split(".");
  const d = createDecipheriv("aes-256-gcm", cfg.key, Buffer.from(iv!, "base64"));
  d.setAuthTag(Buffer.from(tag!, "base64"));
  return Buffer.concat([d.update(Buffer.from(enc!, "base64")), d.final()]).toString("utf8");
}

/* ───────────── Interface offerte aux autres modules ───────────── */

/** Destination d'un paiement : chaque module concerné décide quoi faire d'un paiement confirmé. */
export interface PaymentTarget {
  onPaymentReceived(sql: Sql, p: { now: Date; intentId: string; reference: string; provider: string; amount: number; fee: number; purpose: Purpose }): Promise<void>;
  /** Lien prêt (facultatif) : le transmettre à qui doit payer. */
  onPaymentLink?(sql: Sql, p: { intentId: string; url: string; amount: number; purpose: Purpose }): Promise<void>;
}

/** Objet du paiement : `module` est le module qui recevra la confirmation. */
export type Purpose = { module: string; [k: string]: unknown };

export interface PaiementsApi {
  /** Crée une demande de paiement dans l'espace courant ; le lien est fabriqué ensuite par la file d'envois. */
  createIntent(sql: Sql, tenant: string, o: { purpose: Purpose; amount: number; description: string; phone?: string; provider?: string; createdBy: string }, push: (topic: string, payload: unknown) => Promise<void>): Promise<{ id: string; reference: string }>;
}

async function accountOf(sql: Sql, provider?: string) {
  const rows = await sql.query<{ provider: string; api_key_enc: string; webhook_secret_enc: string; extra: string | null }>(
    `SELECT provider, api_key_enc, webhook_secret_enc, extra FROM payment_accounts WHERE active ${provider ? "AND provider = $1" : ""} ORDER BY updated_at DESC LIMIT 1`,
    provider ? [provider] : [],
  );
  const r = rows[0];
  if (!r) return undefined;
  return { provider: r.provider, acc: { apiKey: open(r.api_key_enc), webhookSecret: open(r.webhook_secret_enc), extra: r.extra ?? undefined } satisfies ProviderAccount };
}

export const paiementsApi: PaiementsApi = {
  async createIntent(sql, tenant, o, push) {
    if (!(o.amount > 0)) fail("Montant à payer invalide.");
    const a = await accountOf(sql, o.provider);
    if (!a) fail("Aucun compte de paiement en ligne n'est configuré. Encaissez en espèces, chèque ou virement, ou configurez un intégrateur.");
    if (!providers.has(a.provider)) fail(`Intégrateur « ${a.provider} » non disponible sur ce serveur.`);
    const id = `pay_${randomUUID().slice(0, 12)}`;
    const reference = `CLV${Date.now().toString(36).toUpperCase()}${randomBytes(3).toString("hex").toUpperCase()}`;
    const expires = new Date(Date.now() + cfg.linkHours * 3600_000).toISOString();
    await sql.query(
      "INSERT INTO payment_intents (id, clinic_id, reference, provider, purpose, amount, description, customer_phone, created_by, expires_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
      [id, tenant, reference, a.provider, JSON.stringify(o.purpose), o.amount, o.description, o.phone ?? null, o.createdBy, expires],
    );
    await sql.query("INSERT INTO payment_refs (reference, clinic_id, provider) VALUES ($1,$2,$3)", [reference, tenant, a.provider]);
    await push("paiements.creer_lien", { intentId: id });
    return { id, reference };
  },
};

/* ───────────── Module ───────────── */

interface IntentRow {
  id: string;
  reference: string;
  provider: string;
  purpose: Purpose;
  amount: number;
  description: string;
  customer_phone: string | null;
  status: string;
  checkout_url: string | null;
  applied_at: string | null;
  expires_at: string;
}
const INTENT_COLS = "id, reference, provider, purpose, amount::float AS amount, description, customer_phone, status, checkout_url, applied_at, expires_at";
const PUBLIC_COLS = "id, reference, provider, purpose, amount::float AS amount, description, status, checkout_url, paid_amount::float AS paid_amount, fee::float AS fee, error, created_at, paid_at, expires_at";

async function verifyIntent(jc: JobCtx, ref: { intentId?: string; reference?: string }) {
  const found = await jc.tx(async (sql) => {
    const i = (await sql.query<IntentRow>(`SELECT ${INTENT_COLS} FROM payment_intents WHERE ${ref.intentId ? "id" : "reference"} = $1`, [ref.intentId ?? ref.reference]))[0];
    return i && !i.applied_at ? { i, a: await accountOf(sql, i.provider) } : undefined;
  });
  if (!found?.a) return;
  const { i, a } = found;
  const p = providers.get(i.provider);
  if (!p) throw new Error(`Intégrateur « ${i.provider} » non branché`);
  const v = await jc.breaker(`paiement:${i.provider}`).call(() => p.verify(a.acc, i.reference));
  await jc.tx(async (sql) => {
    // Verrou : deux vérifications simultanées (webhook + rapprochement) n'appliquent le paiement qu'une fois.
    const cur = (await sql.query<{ applied_at: string | null }>("SELECT applied_at FROM payment_intents WHERE id = $1 FOR UPDATE", [i.id]))[0];
    if (!cur || cur.applied_at) return;
    if (v.status === "paye" && v.amount > 0) {
      const note = Math.abs(v.amount - i.amount) >= 1 ? `Montant reçu (${v.amount}) différent du montant demandé (${i.amount}).` : null;
      await sql.query("UPDATE payment_intents SET status = 'paye', paid_amount = $2, fee = $3, provider_ref = $4, paid_at = $5, error = $6 WHERE id = $1", [i.id, v.amount, v.fee, v.providerRef ?? null, jc.now.toISOString(), note]);
      // Module destinataire coupé → ModuleUnavailableError : la transaction est annulée et l'envoi attend.
      await jc.use<PaymentTarget>(i.purpose.module).onPaymentReceived(sql, { now: jc.now, intentId: i.id, reference: i.reference, provider: i.provider, amount: v.amount, fee: v.fee, purpose: i.purpose });
      await sql.query("UPDATE payment_intents SET applied_at = $2 WHERE id = $1", [i.id, jc.now.toISOString()]);
    } else if (v.status === "echoue" || v.status === "annule") {
      await sql.query("UPDATE payment_intents SET status = $2 WHERE id = $1 AND status IN ('creation','en_attente')", [i.id, v.status === "echoue" ? "echoue" : "annule"]);
    } else if (jc.now.toISOString() > new Date(i.expires_at).toISOString()) {
      await sql.query("UPDATE payment_intents SET status = 'expire' WHERE id = $1 AND status = 'en_attente'", [i.id]);
    }
  });
}

export const paiementsModule: ModuleDef = {
  id: "paiements",
  label: "Paiements en ligne",
  provides: paiementsApi,
  autoTrip: { errors: 10, windowMs: 60_000 },
  migrations: [
    {
      name: "001_tables",
      sql: `
CREATE TABLE payment_accounts (
  clinic_id text NOT NULL, provider text NOT NULL, label text, api_key_enc text NOT NULL, webhook_secret_enc text NOT NULL,
  extra text, key_hint text, active boolean NOT NULL DEFAULT true, updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (clinic_id, provider)
);
CREATE TABLE payment_intents (
  id text PRIMARY KEY, clinic_id text NOT NULL, reference text NOT NULL UNIQUE, provider text NOT NULL, purpose jsonb NOT NULL,
  amount numeric(14,2) NOT NULL CHECK (amount > 0), currency text NOT NULL DEFAULT 'XOF', description text, customer_phone text,
  status text NOT NULL DEFAULT 'creation' CHECK (status IN ('creation','en_attente','paye','echoue','annule','expire','echec')),
  checkout_url text, provider_ref text, paid_amount numeric(14,2), fee numeric(14,2) CHECK (fee >= 0), error text,
  created_by text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), paid_at timestamptz, applied_at timestamptz, expires_at timestamptz NOT NULL
);
CREATE INDEX payment_intents_status ON payment_intents (clinic_id, status);
${rls("payment_accounts")}
${rls("payment_intents")}
-- Aiguillage des webhooks (référence → espace) et journal brut : écrits par le système, jamais lus par l'application.
CREATE TABLE payment_refs (reference text PRIMARY KEY, clinic_id text NOT NULL, provider text NOT NULL);
CREATE TABLE payment_events (
  id bigserial PRIMARY KEY, provider text NOT NULL, reference text, clinic_id text, signature_ok boolean NOT NULL,
  body text, received_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON payment_refs, payment_events FROM cliva_app;
GRANT INSERT ON payment_refs TO cliva_app`,
    },
  ],
  routes(r) {
    /* Compte marchand de l'espace (la clinique, ou l'éditeur pour les licences). */
    r.post("/comptes", async ({ body }, t) => {
      t.requireRole("dg", "editeur");
      const b = body as { provider?: string; apiKey?: string; webhookSecret?: string; extra?: string; label?: string; active?: boolean };
      if (!b.provider || !providers.has(b.provider)) fail("Intégrateur inconnu.");
      if (!b.apiKey?.trim() || !b.webhookSecret?.trim()) fail("Clé d'accès et secret de notification obligatoires.");
      await t.sql.query(
        `INSERT INTO payment_accounts (clinic_id, provider, label, api_key_enc, webhook_secret_enc, extra, key_hint, active) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (clinic_id, provider) DO UPDATE SET label = $3, api_key_enc = $4, webhook_secret_enc = $5, extra = $6, key_hint = $7, active = $8, updated_at = now()`,
        [t.ctx.clinicId, b.provider, b.label ?? null, seal(b.apiKey.trim()), seal(b.webhookSecret.trim()), b.extra ?? null, `••••${b.apiKey.trim().slice(-4)}`, b.active ?? true],
      );
      await t.audit("Compte de paiement en ligne enregistré", b.provider);
      return { provider: b.provider, active: b.active ?? true };
    });
    r.get("/comptes", async (_i, t) => {
      t.requireRole("dg", "editeur", "comptable");
      return { integrateurs: paymentProviders(), comptes: await t.sql.query("SELECT provider, label, key_hint, active, updated_at FROM payment_accounts ORDER BY provider") };
    });

    /* Lien de paiement d'une facture de la clinique (le client paie par Mobile Money ou carte). */
    r.post(
      "/liens",
      async ({ body }, t) => {
        t.requireRole("dg", "accueil", "comptable", "assistant");
        const b = body as { invoiceId?: string; amount?: number; phone?: string; provider?: string };
        const fact = t.use<{ forPayment(sql: Sql, id: string): Promise<{ id: string; code: string; total: number; paid: number; clientName: string } | undefined> }>("facturation");
        const inv = must(await fact.forPayment(t.sql, b.invoiceId ?? ""), "Facture introuvable.");
        const due = Math.round((inv.total - inv.paid) * 100) / 100;
        if (due <= 0) fail("Cette facture est déjà réglée.");
        const amount = b.amount ?? due;
        if (!(amount > 0) || amount > due) fail(`Montant invalide : reste à payer ${due}.`);
        const out = await paiementsApi.createIntent(t.sql, t.ctx.clinicId, { purpose: { module: "facturation", invoiceId: inv.id }, amount, description: `Facture ${inv.code}`, phone: b.phone, provider: b.provider, createdBy: t.ctx.userId }, (topic, payload) => t.outbox.push(topic, payload));
        await t.audit("Lien de paiement créé", inv.code, { amount });
        return { ...out, status: "creation", amount };
      },
      { idempotent: true },
    );
    r.get("/demandes", async ({ query }, t) => {
      t.requireRole("dg", "accueil", "comptable", "assistant", "editeur");
      return t.sql.query(`SELECT ${PUBLIC_COLS} FROM payment_intents ${query.statut ? "WHERE status = $1" : ""} ORDER BY created_at DESC LIMIT 200`, query.statut ? [query.statut] : []);
    });
    r.get("/demandes/:id", async ({ params }, t) => must((await t.sql.query(`SELECT ${PUBLIC_COLS} FROM payment_intents WHERE id = $1`, [params.id]))[0], "Demande de paiement introuvable."));
    r.post("/demandes/:id/verifier", async ({ params }, t) => {
      must((await t.sql.query("SELECT 1 FROM payment_intents WHERE id = $1", [params.id]))[0], "Demande de paiement introuvable.");
      await t.outbox.push("paiements.verifier", { intentId: params.id });
      return { verification: "programmee" };
    });
    r.post("/demandes/:id/annuler", async ({ params }, t) => {
      t.requireRole("dg", "accueil", "comptable", "editeur");
      const rows = await t.sql.query("UPDATE payment_intents SET status = 'annule' WHERE id = $1 AND status IN ('creation','en_attente') RETURNING id", [params.id]);
      if (!rows.length) fail("Cette demande ne peut plus être annulée.");
      // Si le client a payé juste avant l'annulation, la vérification suivante constatera quand même le paiement.
      await t.outbox.push("paiements.verifier", { intentId: params.id });
      await t.audit("Lien de paiement annulé", params.id);
      return { status: "annule" };
    });
    /* Rapprochement : redemande l'état de tous les paiements en attente (à lancer chaque jour, ou à la main). */
    r.post("/rapprochement", async (_i, t) => {
      t.requireRole("dg", "comptable", "editeur");
      const rows = await t.sql.query<{ id: string }>("SELECT id FROM payment_intents WHERE applied_at IS NULL AND status IN ('en_attente','annule','expire') AND created_at > now() - interval '30 days'");
      for (const x of rows) await t.outbox.push("paiements.verifier", { intentId: x.id });
      return { verifications: rows.length };
    });
    r.get("/synthese", async ({ query }, t) => {
      t.requireRole("dg", "comptable", "editeur");
      const since = query.depuis ?? new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10);
      const rows = await t.sql.query<{ status: string; n: number; montant: number; recu: number; frais: number }>(
        "SELECT status, count(*)::int AS n, COALESCE(sum(amount),0)::float AS montant, COALESCE(sum(paid_amount),0)::float AS recu, COALESCE(sum(fee),0)::float AS frais FROM payment_intents WHERE created_at::date >= $1 GROUP BY status",
        [since],
      );
      const paye = rows.find((x) => x.status === "paye");
      return { depuis: since, parStatut: rows, encaisse: paye?.recu ?? 0, frais: paye?.frais ?? 0, net: (paye?.recu ?? 0) - (paye?.frais ?? 0) };
    });

    /* Webhook de l'intégrateur : sans connexion, authentifié par la signature du compte destinataire. */
    r.post(
      "/webhook/:provider",
      async ({ params, body, rawBody, headers }, t) => {
        const p = providers.get(params.provider ?? "");
        if (!p) throw new DomainError("Intégrateur inconnu.", "INTEGRATEUR_INCONNU");
        const reference = p.webhookReference(body);
        const route = reference ? (await t.sql.query<{ clinic_id: string; provider: string }>("SELECT clinic_id, provider FROM payment_refs WHERE reference = $1", [reference]))[0] : undefined;
        let ok = false;
        if (route && route.provider === p.id) {
          const accRow = (await t.sql.query<{ webhook_secret_enc: string; api_key_enc: string; extra: string | null }>("SELECT webhook_secret_enc, api_key_enc, extra FROM payment_accounts WHERE clinic_id = $1 AND provider = $2", [route.clinic_id, p.id]))[0];
          ok = !!accRow && p.checkSignature({ apiKey: open(accRow.api_key_enc), webhookSecret: open(accRow.webhook_secret_enc), extra: accRow.extra ?? undefined }, headers, rawBody);
        }
        await t.sql.query("INSERT INTO payment_events (provider, reference, clinic_id, signature_ok, body) VALUES ($1,$2,$3,$4,$5)", [p.id, reference ?? null, route?.clinic_id ?? null, ok, rawBody.slice(0, 4000)]);
        // Refus journalisé (la transaction n'est pas annulée) ; rien n'est appliqué.
        if (!ok) return respond(401, { error: "Notification refusée (signature ou référence invalide).", code: "WEBHOOK_REFUSE" });
        // On ne croit pas le contenu du webhook : on programme une vérification auprès de l'intégrateur.
        await t.outbox.push("paiements.verifier", { reference }, { clinicId: route!.clinic_id });
        return { recu: true };
      },
      { public: true },
    );
  },
  jobs: {
    async "paiements.creer_lien"(payload, jc) {
      const { intentId } = payload as { intentId: string };
      const found = await jc.tx(async (sql) => {
        const i = (await sql.query<IntentRow>(`SELECT ${INTENT_COLS} FROM payment_intents WHERE id = $1`, [intentId]))[0];
        if (!i || i.status !== "creation") return undefined;
        const a = await accountOf(sql, i.provider);
        if (!a) await sql.query("UPDATE payment_intents SET status = 'echec', error = 'Compte de paiement désactivé ou supprimé.' WHERE id = $1", [i.id]);
        return a ? { i, a } : undefined;
      });
      if (!found) return;
      const { i, a } = found;
      const p = providers.get(i.provider);
      if (!p) throw new Error(`Intégrateur « ${i.provider} » non branché`);
      const res = await jc.breaker(`paiement:${i.provider}`).call(() =>
        p.createCheckout(a.acc, { reference: i.reference, amount: i.amount, currency: "XOF", description: i.description, customerPhone: i.customer_phone ?? undefined, notifyUrl: `${cfg.publicUrl}/api/paiements/webhook/${i.provider}` }),
      );
      await jc.tx(async (sql) => {
        const u = await sql.query("UPDATE payment_intents SET status = 'en_attente', checkout_url = $2, provider_ref = $3 WHERE id = $1 AND status = 'creation' RETURNING id", [i.id, res.checkoutUrl, res.providerRef ?? null]);
        // Prévenir le destinataire est un envoi à part : s'il est coupé, le lien reste valable et l'avis attend.
        if (u.length) await pushOutbox(sql, jc.clinicId, "paiements.lien_pret", { intentId: i.id });
      });
    },
    async "paiements.lien_pret"(payload, jc) {
      const { intentId } = payload as { intentId: string };
      await jc.tx(async (sql) => {
        const i = (await sql.query<IntentRow>(`SELECT ${INTENT_COLS} FROM payment_intents WHERE id = $1`, [intentId]))[0];
        if (!i?.checkout_url || i.status !== "en_attente") return;
        await jc.use<PaymentTarget>(i.purpose.module).onPaymentLink?.(sql, { intentId: i.id, url: i.checkout_url, amount: i.amount, purpose: i.purpose });
      });
    },
    async "paiements.verifier"(payload, jc) {
      await verifyIntent(jc, payload as { intentId?: string; reference?: string });
    },
  },
};
