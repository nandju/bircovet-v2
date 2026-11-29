/**
 * Module Facturation (exemple) : vente au comptoir.
 * - Dépendance FORTE au stock : sans stock disponible, la vente est refusée proprement (503), rien n'est écrit.
 * - Dépendance FAIBLE à la FNE : la facture est enregistrée tout de suite, la transmission à la FNE
 *   part dans la file d'envois différés ; si la FNE est en panne, la vente n'est pas bloquée.
 */
import { randomUUID } from "node:crypto";
import { rls, type Sql } from "../core/db.ts";
import { fail, must } from "../core/errors.ts";
import type { ModuleDef } from "../core/module.ts";
import type { PaymentTarget } from "./paiements.ts";
import type { StockApi } from "./stock.ts";

export interface FacturationApi extends PaymentTarget {
  /** Montant dû d'une facture (pour un lien de paiement). */
  forPayment(sql: Sql, invoiceId: string): Promise<{ id: string; code: string; total: number; paid: number; clientName: string } | undefined>;
  forFne(sql: Sql, invoiceId: string): Promise<{ id: string; code: string; total: number; lines: { label: string; qty: number; unit_price: number }[] } | undefined>;
  markFne(sql: Sql, invoiceId: string, result: { ok: true; number: string } | { ok: false; error: string }): Promise<void>;
  daySummary(sql: Sql, dayIso: string): Promise<{ count: number; total: number }>;
}

async function paidOf(sql: Sql, invoiceId: string) {
  return (await sql.query<{ p: number }>("SELECT COALESCE(sum(amount),0)::float AS p FROM invoice_payments WHERE invoice_id = $1", [invoiceId]))[0]?.p ?? 0;
}

export const facturationApi: FacturationApi = {
  async forPayment(sql, invoiceId) {
    const inv = (await sql.query<{ id: string; code: string; total: number; client_name: string }>("SELECT id, code, total::float AS total, client_name FROM invoices WHERE id = $1", [invoiceId]))[0];
    if (!inv) return undefined;
    return { id: inv.id, code: inv.code, total: inv.total, paid: await paidOf(sql, invoiceId), clientName: inv.client_name };
  },
  /**
   * Paiement en ligne confirmé par l'intégrateur. Le montant ENCAISSÉ est enregistré en entier (frais compris) ;
   * les frais de l'intégrateur sont notés à part pour être passés en dépense. Rejouer la même référence ne fait rien.
   */
  async onPaymentReceived(sql, p) {
    const invoiceId = String(p.purpose.invoiceId);
    const ins = await sql.query("INSERT INTO invoice_payments (clinic_id, invoice_id, amount, method, reference, provider, fee) SELECT clinic_id, id, $2, 'mobile_money', $3, $4, $5 FROM invoices WHERE id = $1 ON CONFLICT (clinic_id, reference) DO NOTHING RETURNING id", [invoiceId, p.amount, p.reference, p.provider, p.fee]);
    if (!ins.length) return;
    await sql.query("UPDATE invoices SET status = 'payee' WHERE id = $1 AND total <= (SELECT COALESCE(sum(amount),0) FROM invoice_payments WHERE invoice_id = $1)", [invoiceId]);
  },
  async forFne(sql, invoiceId) {
    const inv = (await sql.query<{ id: string; code: string; total: string }>("SELECT id, code, total FROM invoices WHERE id = $1", [invoiceId]))[0];
    if (!inv) return undefined;
    const lines = await sql.query<{ label: string; qty: number; unit_price: number }>("SELECT label, qty, unit_price::float AS unit_price FROM invoice_lines WHERE invoice_id = $1 ORDER BY id", [invoiceId]);
    return { id: inv.id, code: inv.code, total: Number(inv.total), lines };
  },
  async markFne(sql, invoiceId, r) {
    if (r.ok) await sql.query("UPDATE invoices SET fne_status = 'certifiee', fne_number = $2, fne_error = NULL WHERE id = $1", [invoiceId, r.number]);
    else await sql.query("UPDATE invoices SET fne_status = 'echec', fne_error = $2 WHERE id = $1", [invoiceId, r.error]);
  },
  async daySummary(sql, dayIso) {
    const row = (await sql.query<{ n: number; t: number }>("SELECT count(*)::int AS n, COALESCE(sum(total),0)::float AS t FROM invoices WHERE created_at::date = $1", [dayIso]))[0];
    return { count: row?.n ?? 0, total: row?.t ?? 0 };
  },
};

export const facturationModule: ModuleDef = {
  id: "facturation",
  label: "Facturation",
  provides: facturationApi,
  migrations: [
    {
      name: "001_tables",
      sql: `
CREATE TABLE invoice_counters (clinic_id text PRIMARY KEY, next int NOT NULL DEFAULT 1);
CREATE TABLE invoices (
  id text PRIMARY KEY, clinic_id text NOT NULL, code text NOT NULL, client_name text, total numeric(14,2) NOT NULL CHECK (total >= 0),
  status text NOT NULL DEFAULT 'validee', fne_status text NOT NULL DEFAULT 'a_transmettre', fne_number text, fne_error text,
  user_id text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE (clinic_id, code)
);
CREATE TABLE invoice_lines (
  id bigserial PRIMARY KEY, clinic_id text NOT NULL, invoice_id text NOT NULL REFERENCES invoices(id), product_id text,
  label text NOT NULL, qty int NOT NULL CHECK (qty > 0), unit_price numeric(12,2) NOT NULL CHECK (unit_price >= 0)
);
${rls("invoice_counters")}
${rls("invoices")}
${rls("invoice_lines")}`,
    },
    {
      name: "002_paiements",
      sql: `
CREATE TABLE invoice_payments (
  id bigserial PRIMARY KEY, clinic_id text NOT NULL, invoice_id text NOT NULL REFERENCES invoices(id),
  amount numeric(14,2) NOT NULL CHECK (amount > 0), method text NOT NULL, reference text NOT NULL,
  provider text, fee numeric(14,2) NOT NULL DEFAULT 0 CHECK (fee >= 0), created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, reference)
);
${rls("invoice_payments")}`,
    },
  ],
  routes(r) {
    r.post(
      "/ventes-comptoir",
      async ({ body }, t) => {
        t.requireRole("dg", "accueil", "assistant");
        const b = body as { clientName?: string; lines?: { productId: string; qty: number; unitPrice?: number }[] };
        if (!b.lines?.length) fail("Panier vide.");
        const stock = t.use<StockApi>("stock");
        const id = `inv_${randomUUID().slice(0, 12)}`;
        const n = (await t.sql.query<{ next: number }>("INSERT INTO invoice_counters (clinic_id) VALUES ($1) ON CONFLICT (clinic_id) DO UPDATE SET next = invoice_counters.next + 1 RETURNING next", [t.ctx.clinicId]))[0]!.next;
        const code = `FAC-${String(n).padStart(5, "0")}`;
        let total = 0;
        const rows: [string, string, number, number][] = [];
        for (const l of b.lines) {
          const p = must(await stock.product(t.sql, l.productId), "Article introuvable.");
          const price = l.unitPrice ?? Number(p.sale_price);
          if (!(price >= 0)) fail("Prix invalide.");
          await stock.consume(t.sql, t.ctx, p.id, l.qty, { kind: "facture", id });
          rows.push([p.id, p.name, l.qty, price]);
          total += l.qty * price;
        }
        await t.sql.query("INSERT INTO invoices (id, clinic_id, code, client_name, total, user_id) VALUES ($1,$2,$3,$4,$5,$6)", [id, t.ctx.clinicId, code, b.clientName ?? "Client comptoir", total, t.ctx.userId]);
        for (const [pid, label, qty, price] of rows) await t.sql.query("INSERT INTO invoice_lines (clinic_id, invoice_id, product_id, label, qty, unit_price) VALUES ($1,$2,$3,$4,$5,$6)", [t.ctx.clinicId, id, pid, label, qty, price]);
        // Transmission FNE : différée et rejouée automatiquement ; n'empêche jamais la vente.
        await t.outbox.push("fne.transmettre", { invoiceId: id });
        await t.audit("Vente au comptoir", code, { total });
        return { id, code, total, fne: "a_transmettre" };
      },
      { idempotent: true },
    );
    r.get("/factures/:id", async ({ params }, t) => {
      const inv = must((await t.sql.query("SELECT id, code, client_name, total::float AS total, status, fne_status, fne_number, fne_error, created_at FROM invoices WHERE id = $1", [params.id]))[0], "Facture introuvable.");
      const lines = await t.sql.query("SELECT label, qty, unit_price::float AS unit_price FROM invoice_lines WHERE invoice_id = $1 ORDER BY id", [params.id]);
      const payments = await t.sql.query("SELECT amount::float AS amount, method, reference, provider, fee::float AS fee, created_at FROM invoice_payments WHERE invoice_id = $1 ORDER BY id", [params.id]);
      return { ...inv, lines, payments };
    });
  },
};
