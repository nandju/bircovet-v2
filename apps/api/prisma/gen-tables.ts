// Générateur du schéma des TABLES D'ÉTAT (S7) : `pnpm --filter api gen:tables`.
// Source unique : src/state/table-spec.ts. Produit :
//   1. les modèles Prisma dans schema.prisma (bloc marqué, réécrit à chaque run)
//      + les contre-relations dans model Clinic ;
//   2. la migration SQL migrations/20261201000000_state_tables/migration.sql.
// Ne jamais éditer à la main ce que ce script génère.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { COLLECTIONS, KV_TABLES, SINGLETONS, type ScalarKind } from "../src/state/table-spec";

const KIND: Record<ScalarKind, { prisma: string; sql: string }> = {
  text: { prisma: "String", sql: "TEXT" },
  int: { prisma: "BigInt", sql: "BIGINT" },
  float: { prisma: "Float", sql: "DOUBLE PRECISION" },
  date: { prisma: "DateTime", sql: "TIMESTAMPTZ" },
  bool: { prisma: "Boolean", sql: "BOOLEAN" },
};

const camel = (s: string): string => s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
const tableByName = new Map(COLLECTIONS.map((c) => [c.table, c]));
const delegate = (model: string): string => model.charAt(0).toLowerCase() + model.slice(1);

// ---------- Passe 1 : accumulateurs ----------

// Contre-relations : modèle cible → lignes de champs tableau.
const backFields = new Map<string, string[]>();
const addBack = (model: string, line: string): void => {
  const list = backFields.get(model) ?? [];
  list.push(line);
  backFields.set(model, list);
};

const relBySpecFk = new Map<string, string[]>(); // modèle → lignes de relation
const addRel = (model: string, line: string): void => {
  const list = relBySpecFk.get(model) ?? [];
  list.push(line);
  relBySpecFk.set(model, list);
};

for (const spec of COLLECTIONS) {
  for (const f of spec.fks) {
    const ref = tableByName.get(f.ref);
    if (!ref) throw new Error(`table-spec : cible FK inconnue « ${f.ref} » (${spec.model}.${f.column})`);
    const relName = `rel_${spec.model}_${f.column}`;
    const field = camel(f.column.replace(/_id$/, ""));
    addRel(spec.model,
      `  ${field.padEnd(16)} ${ref.model}?            @relation("${relName}", fields: [clinicId, ${camel(f.column)}], references: [clinicId, id], onDelete: NoAction)`);
    addBack(ref.model,
      `  ${delegate(spec.model)}_${f.column} ${spec.model}[] @relation("${relName}")`);
  }
}

// ---------- Passe 2 : modèles Prisma ----------

const prismaModels: string[] = [];
const clinicBack: string[] = [];

for (const spec of COLLECTIONS) {
  const lines: string[] = [
    `model ${spec.model} {`,
    `  clinicId    String   @map("clinic_id") @db.Uuid`,
    `  id          String`,
    `  position    Int`,
  ];
  for (const s of spec.scalars) {
    lines.push(`  ${camel(s.column).padEnd(16)} ${KIND[s.kind].prisma}?       @map("${s.column}")`);
  }
  for (const f of spec.fks) {
    lines.push(`  ${camel(f.column).padEnd(16)} String?            @map("${f.column}")`);
  }
  lines.push(
    `  createdAt   DateTime? @map("created_at")`,
    `  createdBy   String?   @map("created_by")`,
    `  updatedAt   DateTime? @map("updated_at")`,
    `  updatedBy   String?   @map("updated_by")`,
    `  deletedAt   DateTime? @map("deleted_at")`,
    `  data        Json`,
    ``,
    `  clinic      Clinic   @relation(fields: [clinicId], references: [id], onDelete: Cascade)`,
    ...(relBySpecFk.get(spec.model) ?? []),
    ...(backFields.get(spec.model) ?? []),
    ``,
    `  @@id([clinicId, id])`,
    `  @@index([clinicId])`,
    ...(spec.index ?? []).map((c) => `  @@index([clinicId, ${camel(c)}])`),
    `  @@map("${spec.table}")`,
    `}`,
  );
  prismaModels.push(lines.join("\n"));
  clinicBack.push(`  ${delegate(spec.model)} ${spec.model}[]`);
}

// Singletons : une ligne par clinique (contenu intégral en jsonb).
for (const s of SINGLETONS) {
  prismaModels.push(`model ${s.model} {
  clinicId    String   @id @map("clinic_id") @db.Uuid
  data        Json
  updatedAt   DateTime @updatedAt @map("updated_at")

  clinic      Clinic   @relation(fields: [clinicId], references: [id], onDelete: Cascade)

  @@map("${s.table}")
}`);
  clinicBack.push(`  ${delegate(s.model)} ${s.model}?`);
}

// Tables clé/valeur (counters, alert_log).
for (const kv of KV_TABLES) {
  const vt = kv.value === "int" ? "BigInt" : "String";
  prismaModels.push(`model ${kv.model} {
  clinicId    String   @map("clinic_id") @db.Uuid
  key         String
  value       ${vt}

  clinic      Clinic   @relation(fields: [clinicId], references: [id], onDelete: Cascade)

  @@id([clinicId, key])
  @@map("${kv.table}")
}`);
  clinicBack.push(`  ${delegate(kv.model)} ${kv.model}[]`);
}

// ---------- Injection dans schema.prisma ----------

const SCHEMA = "prisma/schema.prisma";
const src = readFileSync(SCHEMA, "utf8");
const BEGIN = "// ==== TABLES D'ÉTAT (généré — ne pas éditer à la main) ====";
const END = "// ==== FIN TABLES D'ÉTAT ====";
const CBEGIN = "  // ==== RELATIONS TABLES D'ÉTAT (généré) ====";
const CEND = "  // ==== FIN RELATIONS TABLES D'ÉTAT ====";

const b1 = src.indexOf(BEGIN);
const e1 = src.indexOf(END);
let out = b1 >= 0 && e1 > b1
  ? src.slice(0, b1) + BEGIN + "\n" + prismaModels.join("\n\n") + "\n" + src.slice(e1)
  : src.trimEnd() + `\n\n${BEGIN}\n${prismaModels.join("\n\n")}\n${END}\n`;

const cb = out.indexOf(CBEGIN);
const ce = out.indexOf(CEND);
if (cb >= 0 && ce > cb) {
  out = out.slice(0, cb) + CBEGIN + "\n" + clinicBack.join("\n") + "\n" + out.slice(ce);
} else {
  // Injecte avant le @@map("clinics") de model Clinic.
  out = out.replace(/(model Clinic \{[\s\S]*?)(\n\s*@@map\("clinics"\))/, (_m, a: string, b: string) =>
    `${a}\n${CBEGIN}\n${clinicBack.join("\n")}\n${CEND}${b}`);
}
writeFileSync(SCHEMA, out);

// ---------- migration.sql ----------

const sql: string[] = ["-- Tables d'état par collection (S7) — généré par prisma/gen-tables.ts."];

for (const spec of COLLECTIONS) {
  const colDef = [
    `"clinic_id" UUID NOT NULL`,
    `"id" TEXT NOT NULL`,
    `"position" INTEGER NOT NULL`,
    ...spec.scalars.map((s) => `"${s.column}" ${KIND[s.kind].sql}`),
    ...spec.fks.map((f) => `"${f.column}" TEXT`),
    `"created_at" TIMESTAMPTZ`,
    `"created_by" TEXT`,
    `"updated_at" TIMESTAMPTZ`,
    `"updated_by" TEXT`,
    `"deleted_at" TIMESTAMPTZ`,
    `"data" JSONB NOT NULL`,
  ];
  sql.push(`CREATE TABLE "${spec.table}" (\n  ${colDef.join(",\n  ")},\n  CONSTRAINT "${spec.table}_pkey" PRIMARY KEY ("clinic_id","id")\n);`);
  sql.push(`CREATE INDEX "${spec.table}_clinic_id_idx" ON "${spec.table}"("clinic_id");`);
  for (const c of spec.index ?? []) sql.push(`CREATE INDEX "${spec.table}_clinic_id_${c}_idx" ON "${spec.table}"("clinic_id","${c}");`);
  sql.push(`ALTER TABLE "${spec.table}" ADD CONSTRAINT "${spec.table}_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;`);
}

// FK entité→entité après toutes les créations (ordre des tables indifférent ;
// contraintes différées → vérifiées au commit de la transaction d'écriture).
sql.push("-- Clés étrangères entre tables d'état.");
for (const spec of COLLECTIONS) {
  for (const f of spec.fks) {
    sql.push(
      `ALTER TABLE "${spec.table}" ADD CONSTRAINT "${spec.table}_${f.column}_fkey" ` +
      `FOREIGN KEY ("clinic_id","${f.column}") REFERENCES "${f.ref}"("clinic_id","id") ` +
      `ON DELETE SET NULL ("${f.column}") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;`,
    );
  }
}

for (const s of SINGLETONS) {
  sql.push(`CREATE TABLE "${s.table}" (\n  "clinic_id" UUID NOT NULL,\n  "data" JSONB NOT NULL,\n  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),\n  CONSTRAINT "${s.table}_pkey" PRIMARY KEY ("clinic_id")\n);`);
  sql.push(`ALTER TABLE "${s.table}" ADD CONSTRAINT "${s.table}_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;`);
}

for (const kv of KV_TABLES) {
  const vs = kv.value === "int" ? "BIGINT" : "TEXT";
  sql.push(`CREATE TABLE "${kv.table}" (\n  "clinic_id" UUID NOT NULL,\n  "key" TEXT NOT NULL,\n  "value" ${vs} NOT NULL,\n  CONSTRAINT "${kv.table}_pkey" PRIMARY KEY ("clinic_id","key")\n);`);
  sql.push(`ALTER TABLE "${kv.table}" ADD CONSTRAINT "${kv.table}_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;`);
}

// Drapeau « l'état de cette clinique vit dans les tables » (clinic_states.data
// devient inerte — colonne conservée jusqu'à suppression ultérieure).
sql.push(`ALTER TABLE "clinic_states" ADD COLUMN "tables_migrated" BOOLEAN NOT NULL DEFAULT false;`);

mkdirSync("prisma/migrations/20261201000000_state_tables", { recursive: true });
writeFileSync("prisma/migrations/20261201000000_state_tables/migration.sql", sql.join("\n\n") + "\n");
console.log(`Généré : ${COLLECTIONS.length} collections + ${SINGLETONS.length} singletons + ${KV_TABLES.length} tables clé/valeur.`);
