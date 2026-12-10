-- Sécurité A : journal des connexions (12 mois) et double authentification TOTP facultative.

ALTER TABLE "accounts" ADD COLUMN "totp_pending_enc" TEXT;
ALTER TABLE "accounts" ADD COLUMN "totp_enabled_at" TIMESTAMPTZ;
ALTER TABLE "accounts" ADD COLUMN "totp_last_step" INTEGER;

CREATE TABLE "login_events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "clinic_id" UUID,
  "account_id" UUID,
  "user_id" TEXT,
  "email" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "result" TEXT NOT NULL,
  "ip" TEXT,
  "user_agent" TEXT,
  "device" TEXT,
  "detail" TEXT,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "login_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "login_events_clinic_id_created_at_idx" ON "login_events"("clinic_id","created_at");
CREATE INDEX "login_events_account_id_created_at_idx" ON "login_events"("account_id","created_at");

ALTER TABLE "login_events" ADD CONSTRAINT "login_events_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;
