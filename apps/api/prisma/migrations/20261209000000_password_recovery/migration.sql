-- Mot de passe oublié : codes à usage unique (DG, 30 min) et codes de secours personnels, hachés ; blocage après 5 échecs.

ALTER TABLE "accounts" ADD COLUMN "reset_failures" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "accounts" ADD COLUMN "reset_locked_until" TIMESTAMPTZ;
ALTER TABLE "accounts" ADD COLUMN "last_forgot_at" TIMESTAMPTZ;

CREATE TABLE "password_reset_codes" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "account_id" UUID NOT NULL,
  "kind" TEXT NOT NULL,
  "code_hash" TEXT NOT NULL,
  "expires_at" TIMESTAMPTZ,
  "used_at" TIMESTAMPTZ,
  "created_by_id" TEXT,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "password_reset_codes_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "password_reset_codes_account_id_kind_idx" ON "password_reset_codes"("account_id","kind");

ALTER TABLE "password_reset_codes" ADD CONSTRAINT "password_reset_codes_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
