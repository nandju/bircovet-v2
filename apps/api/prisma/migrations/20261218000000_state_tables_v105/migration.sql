-- Tables d'état v105 (S7) : demandes, relevés d'aliment, pesées de cheptel, lots de reproduction.

CREATE TABLE "client_requests" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "kind" TEXT,
  "client_id" TEXT,
  "patient_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "client_requests_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "client_requests_clinic_id_idx" ON "client_requests"("clinic_id");

CREATE INDEX "client_requests_clinic_id_code_idx" ON "client_requests"("clinic_id","code");

CREATE INDEX "client_requests_clinic_id_status_idx" ON "client_requests"("clinic_id","status");

CREATE INDEX "client_requests_clinic_id_day_idx" ON "client_requests"("clinic_id","day");

ALTER TABLE "client_requests" ADD CONSTRAINT "client_requests_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "feed_logs" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "day" TIMESTAMPTZ,
  "species" TEXT,
  "lot_id" TEXT,
  "farm_id" TEXT,
  "patient_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "feed_logs_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "feed_logs_clinic_id_idx" ON "feed_logs"("clinic_id");

CREATE INDEX "feed_logs_clinic_id_day_idx" ON "feed_logs"("clinic_id","day");

CREATE INDEX "feed_logs_clinic_id_farm_id_idx" ON "feed_logs"("clinic_id","farm_id");

ALTER TABLE "feed_logs" ADD CONSTRAINT "feed_logs_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "herd_weighings" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "day" TIMESTAMPTZ,
  "species" TEXT,
  "farm_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "herd_weighings_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "herd_weighings_clinic_id_idx" ON "herd_weighings"("clinic_id");

CREATE INDEX "herd_weighings_clinic_id_day_idx" ON "herd_weighings"("clinic_id","day");

CREATE INDEX "herd_weighings_clinic_id_farm_id_idx" ON "herd_weighings"("clinic_id","farm_id");

ALTER TABLE "herd_weighings" ADD CONSTRAINT "herd_weighings_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "repro_batches" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "day" TIMESTAMPTZ,
  "species" TEXT,
  "closed" BOOLEAN,
  "farm_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "repro_batches_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "repro_batches_clinic_id_idx" ON "repro_batches"("clinic_id");

CREATE INDEX "repro_batches_clinic_id_day_idx" ON "repro_batches"("clinic_id","day");

CREATE INDEX "repro_batches_clinic_id_farm_id_idx" ON "repro_batches"("clinic_id","farm_id");

ALTER TABLE "repro_batches" ADD CONSTRAINT "repro_batches_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;
