/**
 * Module Stock (exemple de module métier) : articles, lots, mouvements.
 * Règles reprises de l'application (entrée directe : péremption obligatoire pour les médicaments,
 * lot périmé refusé, lot complété plutôt que dupliqué) ; la base refuse en plus tout stock négatif.
 */
import { randomUUID } from "node:crypto";
import { rls, type Sql } from "../core/db.ts";
import { fail, must } from "../core/errors.ts";
import type { ModuleDef, RequestCtx } from "../core/module.ts";

const EXPIRY_REQUIRED = ["medicament", "vaccin", "antiparasitaire", "aliment"];
const NO_EXPIRY = "2099-12-31";

export interface StockApi {
  /** Sort `qty` unités en commençant par le lot qui périme le plus tôt ; échoue si le stock ne suffit pas. */
  consume(sql: Sql, ctx: RequestCtx, productId: string, qty: number, ref: { kind: string; id: string }): Promise<{ lotId: string; qty: number }[]>;
  product(sql: Sql, id: string): Promise<{ id: string; name: string; sale_price: string; category: string } | undefined>;
}

const day = (d: Date) => d.toISOString().slice(0, 10);

export const stockApi: StockApi = {
  async consume(sql, ctx, productId, qty, ref) {
    if (!Number.isInteger(qty) || qty <= 0) fail("Quantité invalide.");
    const lots = await sql.query<{ id: string; qty_available: number }>(
      "SELECT id, qty_available FROM stock_lots WHERE product_id = $1 AND qty_available > 0 AND expiry >= $2 ORDER BY expiry, received_at FOR UPDATE",
      [productId, day(ctx.now)],
    );
    let need = qty;
    const out: { lotId: string; qty: number }[] = [];
    for (const l of lots) {
      if (need <= 0) break;
      const take = Math.min(l.qty_available, need);
      await sql.query("UPDATE stock_lots SET qty_available = qty_available - $2 WHERE id = $1", [l.id, take]);
      await sql.query("INSERT INTO stock_movements (clinic_id, lot_id, product_id, type, qty, ref_kind, ref_id, user_id) VALUES ($1,$2,$3,'vente',$4,$5,$6,$7)", [ctx.clinicId, l.id, productId, -take, ref.kind, ref.id, ctx.userId]);
      out.push({ lotId: l.id, qty: take });
      need -= take;
    }
    if (need > 0) fail(`Stock insuffisant : il manque ${need} unité(s).`);
    return out;
  },
  async product(sql, id) {
    return (await sql.query<{ id: string; name: string; sale_price: string; category: string }>("SELECT id, name, sale_price, category FROM stock_products WHERE id = $1", [id]))[0];
  },
};

interface EntryLine {
  productId: string;
  lotRef?: string;
  expiryDate?: string;
  qty: number;
  unitCost?: number;
}

export const stockModule: ModuleDef = {
  id: "stock",
  label: "Pharmacie et stock",
  provides: stockApi,
  autoTrip: { errors: 20, windowMs: 60_000 },
  migrations: [
    {
      name: "001_tables",
      sql: `
CREATE TABLE stock_products (
  id text PRIMARY KEY, clinic_id text NOT NULL, code text NOT NULL, name text NOT NULL, category text NOT NULL,
  stock_unit text NOT NULL DEFAULT 'Unité', purchase_price numeric(12,2) NOT NULL DEFAULT 0 CHECK (purchase_price >= 0),
  sale_price numeric(12,2) NOT NULL DEFAULT 0 CHECK (sale_price >= 0), active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(), UNIQUE (clinic_id, code)
);
CREATE TABLE stock_lots (
  id text PRIMARY KEY, clinic_id text NOT NULL, product_id text NOT NULL REFERENCES stock_products(id), ref text NOT NULL,
  expiry date NOT NULL, qty_received int NOT NULL DEFAULT 0, qty_available int NOT NULL DEFAULT 0 CHECK (qty_available >= 0),
  unit_cost numeric(12,2) NOT NULL DEFAULT 0, received_at date NOT NULL DEFAULT current_date
);
CREATE TABLE stock_movements (
  id bigserial PRIMARY KEY, clinic_id text NOT NULL, lot_id text NOT NULL REFERENCES stock_lots(id), product_id text NOT NULL,
  type text NOT NULL, qty int NOT NULL, ref_kind text, ref_id text, note text, user_id text NOT NULL, at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX stock_lots_product ON stock_lots (clinic_id, product_id, expiry);
${rls("stock_products")}
${rls("stock_lots")}
${rls("stock_movements")}`,
    },
  ],
  routes(r) {
    r.get("/produits", async (_i, t) =>
      t.sql.query(
        `SELECT p.id, p.code, p.name, p.category, p.stock_unit, p.sale_price::float AS sale_price,
                COALESCE(SUM(l.qty_available) FILTER (WHERE l.expiry >= $1), 0)::int AS stock
           FROM stock_products p LEFT JOIN stock_lots l ON l.product_id = p.id
          WHERE p.active GROUP BY p.id ORDER BY p.name`,
        [day(t.ctx.now)],
      ),
    );

    r.post("/produits", async ({ body }, t) => {
      t.requireRole("dg", "accueil", "assistant");
      const b = body as { code?: string; name?: string; category?: string; stockUnit?: string; purchasePrice?: number; salePrice?: number };
      if (!b.name?.trim()) fail("Nom de l'article requis.");
      if (!b.code?.trim()) fail("Code de l'article requis.");
      const id = `prd_${randomUUID().slice(0, 12)}`;
      await t.sql.query("INSERT INTO stock_products (id, clinic_id, code, name, category, stock_unit, purchase_price, sale_price) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)", [id, t.ctx.clinicId, b.code.trim(), b.name.trim(), b.category ?? "medicament", b.stockUnit ?? "Unité", b.purchasePrice ?? 0, b.salePrice ?? 0]);
      await t.audit("Article créé", b.name.trim());
      return { id };
    });

    /** Entrée directe (reprise du stock existant, don…) sans commande ni réception. */
    r.post(
      "/entrees",
      async ({ body }, t) => {
        t.requireRole("dg", "accueil", "assistant");
        const b = body as { lines?: EntryLine[]; reason?: string };
        const lines = (b.lines ?? []).filter((l) => l.productId);
        if (!lines.length) fail("Ajoutez au moins une ligne.");
        let units = 0;
        for (const l of lines) {
          const p = must((await t.sql.query<{ id: string; name: string; category: string; purchase_price: string }>("SELECT id, name, category, purchase_price FROM stock_products WHERE id = $1", [l.productId]))[0], "Article introuvable.");
          if (!Number.isInteger(l.qty) || l.qty <= 0) fail(`${p.name} : quantité entière positive requise.`);
          if (!l.expiryDate && EXPIRY_REQUIRED.includes(p.category)) fail(`${p.name} : date de péremption requise.`);
          const expiry = l.expiryDate || NO_EXPIRY;
          if (expiry < day(t.ctx.now)) fail(`${p.name} : lot déjà périmé.`);
          const ref = l.lotRef?.trim() || `SANS-LOT-${day(t.ctx.now).replace(/-/g, "")}`;
          let lot = (await t.sql.query<{ id: string }>("SELECT id FROM stock_lots WHERE product_id = $1 AND lower(ref) = lower($2) AND expiry = $3 FOR UPDATE", [p.id, ref, expiry]))[0];
          if (!lot) {
            lot = { id: `lot_${randomUUID().slice(0, 12)}` };
            await t.sql.query("INSERT INTO stock_lots (id, clinic_id, product_id, ref, expiry, unit_cost) VALUES ($1,$2,$3,$4,$5,$6)", [lot.id, t.ctx.clinicId, p.id, ref, expiry, l.unitCost ?? Number(p.purchase_price)]);
          }
          await t.sql.query("UPDATE stock_lots SET qty_available = qty_available + $2, qty_received = qty_received + $2 WHERE id = $1", [lot.id, l.qty]);
          await t.sql.query("INSERT INTO stock_movements (clinic_id, lot_id, product_id, type, qty, note, user_id) VALUES ($1,$2,$3,'entree_directe',$4,$5,$6)", [t.ctx.clinicId, lot.id, p.id, l.qty, b.reason ?? "reprise", t.ctx.userId]);
          units += l.qty;
        }
        await t.audit("Entrée directe en stock", `${lines.length} ligne(s)`, { units });
        if (t.ctx.role !== "dg") await t.outbox.push("notifications.dg", { title: "Entrée directe en stock", body: `${lines.length} ligne(s), ${units} unité(s)` });
        return { lines: lines.length, units };
      },
      { idempotent: true },
    );
  },
};
