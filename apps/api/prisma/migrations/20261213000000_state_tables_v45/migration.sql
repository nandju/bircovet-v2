-- Tables d'état v45 : portées, autopsies, rapports d'examens, journées, lexique, clôture du mois, primes, frais de déplacement.

CREATE TABLE "litters" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "patient_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "litters_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "litters_clinic_id_idx" ON "litters"("clinic_id");

CREATE INDEX "litters_clinic_id_code_idx" ON "litters"("clinic_id","code");

CREATE INDEX "litters_clinic_id_status_idx" ON "litters"("clinic_id","status");

ALTER TABLE "litters" ADD CONSTRAINT "litters_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "necropsies" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "species" TEXT,
  "establishment_id" TEXT,
  "patient_id" TEXT,
  "client_id" TEXT,
  "farm_id" TEXT,
  "user_id" TEXT,
  "author_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "necropsies_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "necropsies_clinic_id_idx" ON "necropsies"("clinic_id");

CREATE INDEX "necropsies_clinic_id_code_idx" ON "necropsies"("clinic_id","code");

CREATE INDEX "necropsies_clinic_id_day_idx" ON "necropsies"("clinic_id","day");

CREATE INDEX "necropsies_clinic_id_status_idx" ON "necropsies"("clinic_id","status");

ALTER TABLE "necropsies" ADD CONSTRAINT "necropsies_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "exam_reports" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "kind" TEXT,
  "status" TEXT,
  "patient_id" TEXT,
  "client_id" TEXT,
  "consultation_id" TEXT,
  "order_id" TEXT,
  "user_id" TEXT,
  "author_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "exam_reports_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "exam_reports_clinic_id_idx" ON "exam_reports"("clinic_id");

CREATE INDEX "exam_reports_clinic_id_code_idx" ON "exam_reports"("clinic_id","code");

CREATE INDEX "exam_reports_clinic_id_day_idx" ON "exam_reports"("clinic_id","day");

CREATE INDEX "exam_reports_clinic_id_status_idx" ON "exam_reports"("clinic_id","status");

CREATE INDEX "exam_reports_clinic_id_patient_id_idx" ON "exam_reports"("clinic_id","patient_id");

ALTER TABLE "exam_reports" ADD CONSTRAINT "exam_reports_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "clinic_days" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "kind" TEXT,
  "cat" TEXT,
  "day" TIMESTAMPTZ,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "clinic_days_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "clinic_days_clinic_id_idx" ON "clinic_days"("clinic_id");

CREATE INDEX "clinic_days_clinic_id_kind_idx" ON "clinic_days"("clinic_id","kind");

CREATE INDEX "clinic_days_clinic_id_day_idx" ON "clinic_days"("clinic_id","day");

ALTER TABLE "clinic_days" ADD CONSTRAINT "clinic_days_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "lexicon_terms" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "cat" TEXT,
  "day" TIMESTAMPTZ,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "lexicon_terms_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "lexicon_terms_clinic_id_idx" ON "lexicon_terms"("clinic_id");

CREATE INDEX "lexicon_terms_clinic_id_name_idx" ON "lexicon_terms"("clinic_id","name");

CREATE INDEX "lexicon_terms_clinic_id_cat_idx" ON "lexicon_terms"("clinic_id","cat");

ALTER TABLE "lexicon_terms" ADD CONSTRAINT "lexicon_terms_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "month_closings" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "month_closings_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "month_closings_clinic_id_idx" ON "month_closings"("clinic_id");

CREATE INDEX "month_closings_clinic_id_code_idx" ON "month_closings"("clinic_id","code");

ALTER TABLE "month_closings" ADD CONSTRAINT "month_closings_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "bonus_rules" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "weekend_pct" DOUBLE PRECISION,
  "outing_pct" DOUBLE PRECISION,
  "overall_pct" DOUBLE PRECISION,
  "threshold" BIGINT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "bonus_rules_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "bonus_rules_clinic_id_idx" ON "bonus_rules"("clinic_id");

ALTER TABLE "bonus_rules" ADD CONSTRAINT "bonus_rules_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "bonus_proposals" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "status" TEXT,
  "day" TIMESTAMPTZ,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "bonus_proposals_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "bonus_proposals_clinic_id_idx" ON "bonus_proposals"("clinic_id");

CREATE INDEX "bonus_proposals_clinic_id_code_idx" ON "bonus_proposals"("clinic_id","code");

CREATE INDEX "bonus_proposals_clinic_id_status_idx" ON "bonus_proposals"("clinic_id","status");

ALTER TABLE "bonus_proposals" ADD CONSTRAINT "bonus_proposals_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "travel_fees" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "amount" BIGINT,
  "user_id" TEXT,
  "client_id" TEXT,
  "patient_id" TEXT,
  "appointment_id" TEXT,
  "author_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "travel_fees_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "travel_fees_clinic_id_idx" ON "travel_fees"("clinic_id");

CREATE INDEX "travel_fees_clinic_id_day_idx" ON "travel_fees"("clinic_id","day");

CREATE INDEX "travel_fees_clinic_id_status_idx" ON "travel_fees"("clinic_id","status");

CREATE INDEX "travel_fees_clinic_id_user_id_idx" ON "travel_fees"("clinic_id","user_id");

ALTER TABLE "travel_fees" ADD CONSTRAINT "travel_fees_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Clés étrangères entre tables d'état.

ALTER TABLE "litters" ADD CONSTRAINT "litters_patient_id_fkey" FOREIGN KEY ("clinic_id","patient_id") REFERENCES "patients"("clinic_id","id") ON DELETE SET NULL ("patient_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "litters" ADD CONSTRAINT "litters_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "necropsies" ADD CONSTRAINT "necropsies_establishment_id_fkey" FOREIGN KEY ("clinic_id","establishment_id") REFERENCES "establishments"("clinic_id","id") ON DELETE SET NULL ("establishment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "necropsies" ADD CONSTRAINT "necropsies_patient_id_fkey" FOREIGN KEY ("clinic_id","patient_id") REFERENCES "patients"("clinic_id","id") ON DELETE SET NULL ("patient_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "necropsies" ADD CONSTRAINT "necropsies_client_id_fkey" FOREIGN KEY ("clinic_id","client_id") REFERENCES "clients"("clinic_id","id") ON DELETE SET NULL ("client_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "necropsies" ADD CONSTRAINT "necropsies_farm_id_fkey" FOREIGN KEY ("clinic_id","farm_id") REFERENCES "farms"("clinic_id","id") ON DELETE SET NULL ("farm_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "necropsies" ADD CONSTRAINT "necropsies_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "necropsies" ADD CONSTRAINT "necropsies_author_id_fkey" FOREIGN KEY ("clinic_id","author_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("author_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "exam_reports" ADD CONSTRAINT "exam_reports_patient_id_fkey" FOREIGN KEY ("clinic_id","patient_id") REFERENCES "patients"("clinic_id","id") ON DELETE SET NULL ("patient_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "exam_reports" ADD CONSTRAINT "exam_reports_client_id_fkey" FOREIGN KEY ("clinic_id","client_id") REFERENCES "clients"("clinic_id","id") ON DELETE SET NULL ("client_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "exam_reports" ADD CONSTRAINT "exam_reports_consultation_id_fkey" FOREIGN KEY ("clinic_id","consultation_id") REFERENCES "consultations"("clinic_id","id") ON DELETE SET NULL ("consultation_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "exam_reports" ADD CONSTRAINT "exam_reports_order_id_fkey" FOREIGN KEY ("clinic_id","order_id") REFERENCES "prescriptions"("clinic_id","id") ON DELETE SET NULL ("order_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "exam_reports" ADD CONSTRAINT "exam_reports_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "exam_reports" ADD CONSTRAINT "exam_reports_author_id_fkey" FOREIGN KEY ("clinic_id","author_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("author_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "clinic_days" ADD CONSTRAINT "clinic_days_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "lexicon_terms" ADD CONSTRAINT "lexicon_terms_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "month_closings" ADD CONSTRAINT "month_closings_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "bonus_proposals" ADD CONSTRAINT "bonus_proposals_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "travel_fees" ADD CONSTRAINT "travel_fees_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "travel_fees" ADD CONSTRAINT "travel_fees_client_id_fkey" FOREIGN KEY ("clinic_id","client_id") REFERENCES "clients"("clinic_id","id") ON DELETE SET NULL ("client_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "travel_fees" ADD CONSTRAINT "travel_fees_patient_id_fkey" FOREIGN KEY ("clinic_id","patient_id") REFERENCES "patients"("clinic_id","id") ON DELETE SET NULL ("patient_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "travel_fees" ADD CONSTRAINT "travel_fees_appointment_id_fkey" FOREIGN KEY ("clinic_id","appointment_id") REFERENCES "appointments"("clinic_id","id") ON DELETE SET NULL ("appointment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "travel_fees" ADD CONSTRAINT "travel_fees_author_id_fkey" FOREIGN KEY ("clinic_id","author_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("author_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;
