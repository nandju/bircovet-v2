-- Tables d'état v97 (S7) : analyses de sang et pré-inscriptions.

CREATE TABLE "lab_results" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "lab" TEXT,
  "patient_id" TEXT,
  "client_id" TEXT,
  "consultation_id" TEXT,
  "author_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "lab_results_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "lab_results_clinic_id_idx" ON "lab_results"("clinic_id");

CREATE INDEX "lab_results_clinic_id_code_idx" ON "lab_results"("clinic_id","code");

CREATE INDEX "lab_results_clinic_id_day_idx" ON "lab_results"("clinic_id","day");

CREATE INDEX "lab_results_clinic_id_patient_id_idx" ON "lab_results"("clinic_id","patient_id");

ALTER TABLE "lab_results" ADD CONSTRAINT "lab_results_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "pre_registrations" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "client_id" TEXT,
  "known_client_id" TEXT,
  "farm_id" TEXT,
  "prospect_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "pre_registrations_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "pre_registrations_clinic_id_idx" ON "pre_registrations"("clinic_id");

CREATE INDEX "pre_registrations_clinic_id_status_idx" ON "pre_registrations"("clinic_id","status");

CREATE INDEX "pre_registrations_clinic_id_day_idx" ON "pre_registrations"("clinic_id","day");

ALTER TABLE "pre_registrations" ADD CONSTRAINT "pre_registrations_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Clés étrangères entre tables d'état.
ALTER TABLE "lab_results" ADD CONSTRAINT "lab_results_patient_id_fkey" FOREIGN KEY ("clinic_id","patient_id") REFERENCES "patients"("clinic_id","id") ON DELETE SET NULL ("patient_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "lab_results" ADD CONSTRAINT "lab_results_client_id_fkey" FOREIGN KEY ("clinic_id","client_id") REFERENCES "clients"("clinic_id","id") ON DELETE SET NULL ("client_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "lab_results" ADD CONSTRAINT "lab_results_consultation_id_fkey" FOREIGN KEY ("clinic_id","consultation_id") REFERENCES "consultations"("clinic_id","id") ON DELETE SET NULL ("consultation_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "lab_results" ADD CONSTRAINT "lab_results_author_id_fkey" FOREIGN KEY ("clinic_id","author_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("author_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "pre_registrations" ADD CONSTRAINT "pre_registrations_client_id_fkey" FOREIGN KEY ("clinic_id","client_id") REFERENCES "clients"("clinic_id","id") ON DELETE SET NULL ("client_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "pre_registrations" ADD CONSTRAINT "pre_registrations_known_client_id_fkey" FOREIGN KEY ("clinic_id","known_client_id") REFERENCES "clients"("clinic_id","id") ON DELETE SET NULL ("known_client_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "pre_registrations" ADD CONSTRAINT "pre_registrations_farm_id_fkey" FOREIGN KEY ("clinic_id","farm_id") REFERENCES "farms"("clinic_id","id") ON DELETE SET NULL ("farm_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "pre_registrations" ADD CONSTRAINT "pre_registrations_prospect_id_fkey" FOREIGN KEY ("clinic_id","prospect_id") REFERENCES "prospects"("clinic_id","id") ON DELETE SET NULL ("prospect_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "pre_registrations" ADD CONSTRAINT "pre_registrations_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;
