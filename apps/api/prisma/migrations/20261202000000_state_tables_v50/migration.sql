-- Nouvelles tables d’état v50 (collections v30-v36 du client) — extrait de gen-tables.ts.

CREATE TABLE "act_tariffs" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "category" TEXT,
  "unit" TEXT,
  "amount" BIGINT,
  "floor" BIGINT,
  "status" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "act_tariffs_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "act_tariffs_clinic_id_idx" ON "act_tariffs"("clinic_id");

CREATE INDEX "act_tariffs_clinic_id_code_idx" ON "act_tariffs"("clinic_id","code");

CREATE INDEX "act_tariffs_clinic_id_name_idx" ON "act_tariffs"("clinic_id","name");

CREATE INDEX "act_tariffs_clinic_id_status_idx" ON "act_tariffs"("clinic_id","status");

ALTER TABLE "act_tariffs" ADD CONSTRAINT "act_tariffs_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "care_packages" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "category" TEXT,
  "validity" BIGINT,
  "status" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "care_packages_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "care_packages_clinic_id_idx" ON "care_packages"("clinic_id");

CREATE INDEX "care_packages_clinic_id_code_idx" ON "care_packages"("clinic_id","code");

CREATE INDEX "care_packages_clinic_id_name_idx" ON "care_packages"("clinic_id","name");

CREATE INDEX "care_packages_clinic_id_status_idx" ON "care_packages"("clinic_id","status");

ALTER TABLE "care_packages" ADD CONSTRAINT "care_packages_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "kits" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "kind" TEXT,
  "status" TEXT,
  "day" TIMESTAMPTZ,
  "establishment_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "kits_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "kits_clinic_id_idx" ON "kits"("clinic_id");

CREATE INDEX "kits_clinic_id_code_idx" ON "kits"("clinic_id","code");

CREATE INDEX "kits_clinic_id_name_idx" ON "kits"("clinic_id","name");

CREATE INDEX "kits_clinic_id_status_idx" ON "kits"("clinic_id","status");

CREATE INDEX "kits_clinic_id_user_id_idx" ON "kits"("clinic_id","user_id");

ALTER TABLE "kits" ADD CONSTRAINT "kits_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "advice_templates" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "category" TEXT,
  "status" BOOLEAN,
  "day" TIMESTAMPTZ,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "advice_templates_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "advice_templates_clinic_id_idx" ON "advice_templates"("clinic_id");

CREATE INDEX "advice_templates_clinic_id_name_idx" ON "advice_templates"("clinic_id","name");

CREATE INDEX "advice_templates_clinic_id_category_idx" ON "advice_templates"("clinic_id","category");

CREATE INDEX "advice_templates_clinic_id_status_idx" ON "advice_templates"("clinic_id","status");

ALTER TABLE "advice_templates" ADD CONSTRAINT "advice_templates_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "pet_foods" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "brand" TEXT,
  "species" TEXT,
  "form" TEXT,
  "amount" BIGINT,
  "status" BOOLEAN,
  "day" TIMESTAMPTZ,
  "product_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "pet_foods_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "pet_foods_clinic_id_idx" ON "pet_foods"("clinic_id");

CREATE INDEX "pet_foods_clinic_id_name_idx" ON "pet_foods"("clinic_id","name");

CREATE INDEX "pet_foods_clinic_id_status_idx" ON "pet_foods"("clinic_id","status");

ALTER TABLE "pet_foods" ADD CONSTRAINT "pet_foods_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "nutrition_plans" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "day" TIMESTAMPTZ,
  "energy" BIGINT,
  "patient_id" TEXT,
  "consultation_id" TEXT,
  "user_id" TEXT,
  "task_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "nutrition_plans_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "nutrition_plans_clinic_id_idx" ON "nutrition_plans"("clinic_id");

CREATE INDEX "nutrition_plans_clinic_id_day_idx" ON "nutrition_plans"("clinic_id","day");

CREATE INDEX "nutrition_plans_clinic_id_patient_id_idx" ON "nutrition_plans"("clinic_id","patient_id");

ALTER TABLE "nutrition_plans" ADD CONSTRAINT "nutrition_plans_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "feed_ingredients" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "grp" TEXT,
  "dm" DOUBLE PRECISION,
  "uf" DOUBLE PRECISION,
  "mad" DOUBLE PRECISION,
  "price" BIGINT,
  "status" BOOLEAN,
  "day" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "feed_ingredients_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "feed_ingredients_clinic_id_idx" ON "feed_ingredients"("clinic_id");

CREATE INDEX "feed_ingredients_clinic_id_name_idx" ON "feed_ingredients"("clinic_id","name");

CREATE INDEX "feed_ingredients_clinic_id_status_idx" ON "feed_ingredients"("clinic_id","status");

ALTER TABLE "feed_ingredients" ADD CONSTRAINT "feed_ingredients_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "farm_rations" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "kind" TEXT,
  "day" TIMESTAMPTZ,
  "farm_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "farm_rations_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "farm_rations_clinic_id_idx" ON "farm_rations"("clinic_id");

CREATE INDEX "farm_rations_clinic_id_day_idx" ON "farm_rations"("clinic_id","day");

CREATE INDEX "farm_rations_clinic_id_farm_id_idx" ON "farm_rations"("clinic_id","farm_id");

ALTER TABLE "farm_rations" ADD CONSTRAINT "farm_rations_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "kits" ADD CONSTRAINT "kits_establishment_id_fkey" FOREIGN KEY ("clinic_id","establishment_id") REFERENCES "establishments"("clinic_id","id") ON DELETE SET NULL ("establishment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "kits" ADD CONSTRAINT "kits_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "advice_templates" ADD CONSTRAINT "advice_templates_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "pet_foods" ADD CONSTRAINT "pet_foods_product_id_fkey" FOREIGN KEY ("clinic_id","product_id") REFERENCES "products"("clinic_id","id") ON DELETE SET NULL ("product_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "pet_foods" ADD CONSTRAINT "pet_foods_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "nutrition_plans" ADD CONSTRAINT "nutrition_plans_patient_id_fkey" FOREIGN KEY ("clinic_id","patient_id") REFERENCES "patients"("clinic_id","id") ON DELETE SET NULL ("patient_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "nutrition_plans" ADD CONSTRAINT "nutrition_plans_consultation_id_fkey" FOREIGN KEY ("clinic_id","consultation_id") REFERENCES "consultations"("clinic_id","id") ON DELETE SET NULL ("consultation_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "nutrition_plans" ADD CONSTRAINT "nutrition_plans_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "nutrition_plans" ADD CONSTRAINT "nutrition_plans_task_id_fkey" FOREIGN KEY ("clinic_id","task_id") REFERENCES "tasks"("clinic_id","id") ON DELETE SET NULL ("task_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "farm_rations" ADD CONSTRAINT "farm_rations_farm_id_fkey" FOREIGN KEY ("clinic_id","farm_id") REFERENCES "farms"("clinic_id","id") ON DELETE SET NULL ("farm_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "farm_rations" ADD CONSTRAINT "farm_rations_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;
