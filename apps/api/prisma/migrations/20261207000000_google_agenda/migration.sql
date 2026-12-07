-- Liaison Google Agenda : jetons OAuth chiffrés par utilisateur,
-- file d'envois avec statut, et jeton iCal révocable sur les comptes.

CREATE TABLE "google_links" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "clinic_id" UUID NOT NULL,
  "account_id" UUID NOT NULL,
  "user_id" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "calendar_id" TEXT NOT NULL DEFAULT 'primary',
  "access_token_enc" TEXT NOT NULL,
  "refresh_token_enc" TEXT NOT NULL,
  "token_expiry" TIMESTAMPTZ,
  "scope" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "google_links_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "google_links_clinic_id_user_id_key" ON "google_links"("clinic_id","user_id");
CREATE INDEX "google_links_account_id_idx" ON "google_links"("account_id");

ALTER TABLE "google_links" ADD CONSTRAINT "google_links_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "google_links" ADD CONSTRAINT "google_links_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "google_events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "clinic_id" UUID NOT NULL,
  "user_id" TEXT NOT NULL,
  "ref" TEXT NOT NULL,
  "google_id" TEXT,
  "action" TEXT NOT NULL,
  "payload" JSONB,
  "title" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "next_attempt_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "last_error" TEXT,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "google_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "google_events_clinic_id_user_id_ref_key" ON "google_events"("clinic_id","user_id","ref");
CREATE INDEX "google_events_status_next_attempt_at_idx" ON "google_events"("status","next_attempt_at");

ALTER TABLE "google_events" ADD CONSTRAINT "google_events_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "accounts" ADD COLUMN "ical_token" TEXT;
