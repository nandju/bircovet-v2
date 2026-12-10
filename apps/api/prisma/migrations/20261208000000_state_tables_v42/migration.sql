-- Nouvelles tables d'état v37 → v42 du client (corbeille, accueil, campagnes, bibliothèque, comptes rendus, charges fixes).

CREATE TABLE "trash" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "kind" TEXT,
  "name" TEXT,
  "day" TIMESTAMPTZ,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "trash_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "trash_clinic_id_idx" ON "trash"("clinic_id");

CREATE INDEX "trash_clinic_id_kind_idx" ON "trash"("clinic_id","kind");

CREATE INDEX "trash_clinic_id_day_idx" ON "trash"("clinic_id","day");

ALTER TABLE "trash" ADD CONSTRAINT "trash_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "dashboard_prefs" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "day" TIMESTAMPTZ,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "dashboard_prefs_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "dashboard_prefs_clinic_id_idx" ON "dashboard_prefs"("clinic_id");

ALTER TABLE "dashboard_prefs" ADD CONSTRAINT "dashboard_prefs_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "campaigns" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "status" TEXT,
  "kind" TEXT,
  "day" TIMESTAMPTZ,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "campaigns_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "campaigns_clinic_id_idx" ON "campaigns"("clinic_id");

CREATE INDEX "campaigns_clinic_id_code_idx" ON "campaigns"("clinic_id","code");

CREATE INDEX "campaigns_clinic_id_status_idx" ON "campaigns"("clinic_id","status");

CREATE INDEX "campaigns_clinic_id_day_idx" ON "campaigns"("clinic_id","day");

ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "library_items" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "category" TEXT,
  "audience" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "library_items_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "library_items_clinic_id_idx" ON "library_items"("clinic_id");

CREATE INDEX "library_items_clinic_id_name_idx" ON "library_items"("clinic_id","name");

CREATE INDEX "library_items_clinic_id_category_idx" ON "library_items"("clinic_id","category");

ALTER TABLE "library_items" ADD CONSTRAINT "library_items_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "written_reports" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "kind" TEXT,
  "day" TIMESTAMPTZ,
  "user_id" TEXT,
  "client_id" TEXT,
  "farm_id" TEXT,
  "mission_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "written_reports_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "written_reports_clinic_id_idx" ON "written_reports"("clinic_id");

CREATE INDEX "written_reports_clinic_id_code_idx" ON "written_reports"("clinic_id","code");

CREATE INDEX "written_reports_clinic_id_day_idx" ON "written_reports"("clinic_id","day");

CREATE INDEX "written_reports_clinic_id_client_id_idx" ON "written_reports"("clinic_id","client_id");

ALTER TABLE "written_reports" ADD CONSTRAINT "written_reports_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "fixed_charges" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "category" TEXT,
  "amount" BIGINT,
  "frequency" TEXT,
  "status" BOOLEAN,
  "account_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "fixed_charges_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "fixed_charges_clinic_id_idx" ON "fixed_charges"("clinic_id");

CREATE INDEX "fixed_charges_clinic_id_status_idx" ON "fixed_charges"("clinic_id","status");

ALTER TABLE "fixed_charges" ADD CONSTRAINT "fixed_charges_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "trash" ADD CONSTRAINT "trash_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "dashboard_prefs" ADD CONSTRAINT "dashboard_prefs_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "library_items" ADD CONSTRAINT "library_items_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "written_reports" ADD CONSTRAINT "written_reports_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "written_reports" ADD CONSTRAINT "written_reports_client_id_fkey" FOREIGN KEY ("clinic_id","client_id") REFERENCES "clients"("clinic_id","id") ON DELETE SET NULL ("client_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "written_reports" ADD CONSTRAINT "written_reports_farm_id_fkey" FOREIGN KEY ("clinic_id","farm_id") REFERENCES "farms"("clinic_id","id") ON DELETE SET NULL ("farm_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "written_reports" ADD CONSTRAINT "written_reports_mission_id_fkey" FOREIGN KEY ("clinic_id","mission_id") REFERENCES "missions"("clinic_id","id") ON DELETE SET NULL ("mission_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "fixed_charges" ADD CONSTRAINT "fixed_charges_account_id_fkey" FOREIGN KEY ("clinic_id","account_id") REFERENCES "cash_accounts"("clinic_id","id") ON DELETE SET NULL ("account_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;
