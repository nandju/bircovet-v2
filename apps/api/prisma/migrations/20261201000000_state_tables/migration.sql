-- Tables d'état par collection (S7) — généré par prisma/gen-tables.ts.

CREATE TABLE "establishments" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "status" BOOLEAN,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "establishments_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "establishments_clinic_id_idx" ON "establishments"("clinic_id");

CREATE INDEX "establishments_clinic_id_name_idx" ON "establishments"("clinic_id","name");

ALTER TABLE "establishments" ADD CONSTRAINT "establishments_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "users" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "email" TEXT,
  "phone" TEXT,
  "role_id" TEXT,
  "status" BOOLEAN,
  "establishment_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "users_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "users_clinic_id_idx" ON "users"("clinic_id");

CREATE INDEX "users_clinic_id_name_idx" ON "users"("clinic_id","name");

CREATE INDEX "users_clinic_id_role_id_idx" ON "users"("clinic_id","role_id");

ALTER TABLE "users" ADD CONSTRAINT "users_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "clients" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "phone" TEXT,
  "status" TEXT,
  "establishment_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "clients_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "clients_clinic_id_idx" ON "clients"("clinic_id");

CREATE INDEX "clients_clinic_id_code_idx" ON "clients"("clinic_id","code");

CREATE INDEX "clients_clinic_id_name_idx" ON "clients"("clinic_id","name");

CREATE INDEX "clients_clinic_id_phone_idx" ON "clients"("clinic_id","phone");

ALTER TABLE "clients" ADD CONSTRAINT "clients_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "prospects" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "phone" TEXT,
  "status" TEXT,
  "establishment_id" TEXT,
  "client_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "prospects_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "prospects_clinic_id_idx" ON "prospects"("clinic_id");

CREATE INDEX "prospects_clinic_id_code_idx" ON "prospects"("clinic_id","code");

CREATE INDEX "prospects_clinic_id_name_idx" ON "prospects"("clinic_id","name");

ALTER TABLE "prospects" ADD CONSTRAINT "prospects_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "patients" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "status" TEXT,
  "client_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "patients_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "patients_clinic_id_idx" ON "patients"("clinic_id");

CREATE INDEX "patients_clinic_id_code_idx" ON "patients"("clinic_id","code");

CREATE INDEX "patients_clinic_id_name_idx" ON "patients"("clinic_id","name");

CREATE INDEX "patients_clinic_id_client_id_idx" ON "patients"("clinic_id","client_id");

ALTER TABLE "patients" ADD CONSTRAINT "patients_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "farms" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "status" TEXT,
  "client_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "farms_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "farms_clinic_id_idx" ON "farms"("clinic_id");

CREATE INDEX "farms_clinic_id_code_idx" ON "farms"("clinic_id","code");

CREATE INDEX "farms_clinic_id_name_idx" ON "farms"("clinic_id","name");

CREATE INDEX "farms_clinic_id_client_id_idx" ON "farms"("clinic_id","client_id");

ALTER TABLE "farms" ADD CONSTRAINT "farms_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "suppliers" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "phone" TEXT,
  "status" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "suppliers_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "suppliers_clinic_id_idx" ON "suppliers"("clinic_id");

CREATE INDEX "suppliers_clinic_id_code_idx" ON "suppliers"("clinic_id","code");

CREATE INDEX "suppliers_clinic_id_name_idx" ON "suppliers"("clinic_id","name");

CREATE INDEX "suppliers_clinic_id_phone_idx" ON "suppliers"("clinic_id","phone");

ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "unavailabilities" (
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
  CONSTRAINT "unavailabilities_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "unavailabilities_clinic_id_idx" ON "unavailabilities"("clinic_id");

CREATE INDEX "unavailabilities_clinic_id_user_id_idx" ON "unavailabilities"("clinic_id","user_id");

ALTER TABLE "unavailabilities" ADD CONSTRAINT "unavailabilities_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "appointments" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "establishment_id" TEXT,
  "client_id" TEXT,
  "patient_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "appointments_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "appointments_clinic_id_idx" ON "appointments"("clinic_id");

CREATE INDEX "appointments_clinic_id_day_idx" ON "appointments"("clinic_id","day");

CREATE INDEX "appointments_clinic_id_status_idx" ON "appointments"("clinic_id","status");

CREATE INDEX "appointments_clinic_id_client_id_idx" ON "appointments"("clinic_id","client_id");

CREATE INDEX "appointments_clinic_id_patient_id_idx" ON "appointments"("clinic_id","patient_id");

ALTER TABLE "appointments" ADD CONSTRAINT "appointments_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "agenda_events" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "day" TIMESTAMPTZ,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "agenda_events_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "agenda_events_clinic_id_idx" ON "agenda_events"("clinic_id");

CREATE INDEX "agenda_events_clinic_id_day_idx" ON "agenda_events"("clinic_id","day");

CREATE INDEX "agenda_events_clinic_id_user_id_idx" ON "agenda_events"("clinic_id","user_id");

ALTER TABLE "agenda_events" ADD CONSTRAINT "agenda_events_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "consultations" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "establishment_id" TEXT,
  "client_id" TEXT,
  "patient_id" TEXT,
  "user_id" TEXT,
  "appointment_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "consultations_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "consultations_clinic_id_idx" ON "consultations"("clinic_id");

CREATE INDEX "consultations_clinic_id_code_idx" ON "consultations"("clinic_id","code");

CREATE INDEX "consultations_clinic_id_day_idx" ON "consultations"("clinic_id","day");

CREATE INDEX "consultations_clinic_id_client_id_idx" ON "consultations"("clinic_id","client_id");

CREATE INDEX "consultations_clinic_id_patient_id_idx" ON "consultations"("clinic_id","patient_id");

ALTER TABLE "consultations" ADD CONSTRAINT "consultations_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "prescriptions" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "quantity" DOUBLE PRECISION,
  "client_id" TEXT,
  "patient_id" TEXT,
  "consultation_id" TEXT,
  "product_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "prescriptions_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "prescriptions_clinic_id_idx" ON "prescriptions"("clinic_id");

CREATE INDEX "prescriptions_clinic_id_code_idx" ON "prescriptions"("clinic_id","code");

CREATE INDEX "prescriptions_clinic_id_day_idx" ON "prescriptions"("clinic_id","day");

CREATE INDEX "prescriptions_clinic_id_patient_id_idx" ON "prescriptions"("clinic_id","patient_id");

CREATE INDEX "prescriptions_clinic_id_consultation_id_idx" ON "prescriptions"("clinic_id","consultation_id");

ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "hospitalizations" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "amount" BIGINT,
  "establishment_id" TEXT,
  "client_id" TEXT,
  "patient_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "hospitalizations_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "hospitalizations_clinic_id_idx" ON "hospitalizations"("clinic_id");

CREATE INDEX "hospitalizations_clinic_id_code_idx" ON "hospitalizations"("clinic_id","code");

CREATE INDEX "hospitalizations_clinic_id_patient_id_idx" ON "hospitalizations"("clinic_id","patient_id");

CREATE INDEX "hospitalizations_clinic_id_status_idx" ON "hospitalizations"("clinic_id","status");

ALTER TABLE "hospitalizations" ADD CONSTRAINT "hospitalizations_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "missions" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "establishment_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "missions_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "missions_clinic_id_idx" ON "missions"("clinic_id");

CREATE INDEX "missions_clinic_id_code_idx" ON "missions"("clinic_id","code");

CREATE INDEX "missions_clinic_id_day_idx" ON "missions"("clinic_id","day");

CREATE INDEX "missions_clinic_id_status_idx" ON "missions"("clinic_id","status");

ALTER TABLE "missions" ADD CONSTRAINT "missions_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "treatment_courses" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "client_id" TEXT,
  "patient_id" TEXT,
  "product_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "treatment_courses_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "treatment_courses_clinic_id_idx" ON "treatment_courses"("clinic_id");

CREATE INDEX "treatment_courses_clinic_id_code_idx" ON "treatment_courses"("clinic_id","code");

CREATE INDEX "treatment_courses_clinic_id_patient_id_idx" ON "treatment_courses"("clinic_id","patient_id");

CREATE INDEX "treatment_courses_clinic_id_status_idx" ON "treatment_courses"("clinic_id","status");

ALTER TABLE "treatment_courses" ADD CONSTRAINT "treatment_courses_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "care_cases" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "farm_id" TEXT,
  "lot_id" TEXT,
  "patient_id" TEXT,
  "mission_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "care_cases_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "care_cases_clinic_id_idx" ON "care_cases"("clinic_id");

CREATE INDEX "care_cases_clinic_id_code_idx" ON "care_cases"("clinic_id","code");

CREATE INDEX "care_cases_clinic_id_farm_id_idx" ON "care_cases"("clinic_id","farm_id");

CREATE INDEX "care_cases_clinic_id_status_idx" ON "care_cases"("clinic_id","status");

ALTER TABLE "care_cases" ADD CONSTRAINT "care_cases_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "products" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "status" TEXT,
  "amount" BIGINT,
  "supplier_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "products_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "products_clinic_id_idx" ON "products"("clinic_id");

CREATE INDEX "products_clinic_id_code_idx" ON "products"("clinic_id","code");

CREATE INDEX "products_clinic_id_name_idx" ON "products"("clinic_id","name");

ALTER TABLE "products" ADD CONSTRAINT "products_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "stock_lots" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "quantity" DOUBLE PRECISION,
  "establishment_id" TEXT,
  "product_id" TEXT,
  "supplier_id" TEXT,
  "reception_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "stock_lots_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "stock_lots_clinic_id_idx" ON "stock_lots"("clinic_id");

CREATE INDEX "stock_lots_clinic_id_code_idx" ON "stock_lots"("clinic_id","code");

CREATE INDEX "stock_lots_clinic_id_product_id_idx" ON "stock_lots"("clinic_id","product_id");

CREATE INDEX "stock_lots_clinic_id_status_idx" ON "stock_lots"("clinic_id","status");

ALTER TABLE "stock_lots" ADD CONSTRAINT "stock_lots_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "stock_movements" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "day" TIMESTAMPTZ,
  "quantity" DOUBLE PRECISION,
  "establishment_id" TEXT,
  "product_id" TEXT,
  "lot_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "stock_movements_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "stock_movements_clinic_id_idx" ON "stock_movements"("clinic_id");

CREATE INDEX "stock_movements_clinic_id_day_idx" ON "stock_movements"("clinic_id","day");

CREATE INDEX "stock_movements_clinic_id_product_id_idx" ON "stock_movements"("clinic_id","product_id");

CREATE INDEX "stock_movements_clinic_id_lot_id_idx" ON "stock_movements"("clinic_id","lot_id");

ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "stock_corrections" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "quantity" DOUBLE PRECISION,
  "product_id" TEXT,
  "lot_id" TEXT,
  "inventory_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "stock_corrections_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "stock_corrections_clinic_id_idx" ON "stock_corrections"("clinic_id");

CREATE INDEX "stock_corrections_clinic_id_day_idx" ON "stock_corrections"("clinic_id","day");

CREATE INDEX "stock_corrections_clinic_id_lot_id_idx" ON "stock_corrections"("clinic_id","lot_id");

CREATE INDEX "stock_corrections_clinic_id_status_idx" ON "stock_corrections"("clinic_id","status");

ALTER TABLE "stock_corrections" ADD CONSTRAINT "stock_corrections_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "inventories" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "establishment_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "inventories_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "inventories_clinic_id_idx" ON "inventories"("clinic_id");

CREATE INDEX "inventories_clinic_id_code_idx" ON "inventories"("clinic_id","code");

CREATE INDEX "inventories_clinic_id_day_idx" ON "inventories"("clinic_id","day");

CREATE INDEX "inventories_clinic_id_status_idx" ON "inventories"("clinic_id","status");

ALTER TABLE "inventories" ADD CONSTRAINT "inventories_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "stock_transfers" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "quantity" DOUBLE PRECISION,
  "lot_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "stock_transfers_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "stock_transfers_clinic_id_idx" ON "stock_transfers"("clinic_id");

CREATE INDEX "stock_transfers_clinic_id_code_idx" ON "stock_transfers"("clinic_id","code");

CREATE INDEX "stock_transfers_clinic_id_day_idx" ON "stock_transfers"("clinic_id","day");

CREATE INDEX "stock_transfers_clinic_id_status_idx" ON "stock_transfers"("clinic_id","status");

ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "open_containers" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "day" TIMESTAMPTZ,
  "quantity" DOUBLE PRECISION,
  "establishment_id" TEXT,
  "product_id" TEXT,
  "lot_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "open_containers_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "open_containers_clinic_id_idx" ON "open_containers"("clinic_id");

CREATE INDEX "open_containers_clinic_id_product_id_idx" ON "open_containers"("clinic_id","product_id");

CREATE INDEX "open_containers_clinic_id_lot_id_idx" ON "open_containers"("clinic_id","lot_id");

ALTER TABLE "open_containers" ADD CONSTRAINT "open_containers_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "repackagings" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "establishment_id" TEXT,
  "product_id" TEXT,
  "lot_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "repackagings_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "repackagings_clinic_id_idx" ON "repackagings"("clinic_id");

CREATE INDEX "repackagings_clinic_id_code_idx" ON "repackagings"("clinic_id","code");

CREATE INDEX "repackagings_clinic_id_day_idx" ON "repackagings"("clinic_id","day");

ALTER TABLE "repackagings" ADD CONSTRAINT "repackagings_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "purchase_orders" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "establishment_id" TEXT,
  "supplier_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "purchase_orders_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "purchase_orders_clinic_id_idx" ON "purchase_orders"("clinic_id");

CREATE INDEX "purchase_orders_clinic_id_code_idx" ON "purchase_orders"("clinic_id","code");

CREATE INDEX "purchase_orders_clinic_id_day_idx" ON "purchase_orders"("clinic_id","day");

CREATE INDEX "purchase_orders_clinic_id_status_idx" ON "purchase_orders"("clinic_id","status");

CREATE INDEX "purchase_orders_clinic_id_supplier_id_idx" ON "purchase_orders"("clinic_id","supplier_id");

ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "receptions" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "establishment_id" TEXT,
  "supplier_id" TEXT,
  "purchase_order_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "receptions_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "receptions_clinic_id_idx" ON "receptions"("clinic_id");

CREATE INDEX "receptions_clinic_id_code_idx" ON "receptions"("clinic_id","code");

CREATE INDEX "receptions_clinic_id_day_idx" ON "receptions"("clinic_id","day");

CREATE INDEX "receptions_clinic_id_status_idx" ON "receptions"("clinic_id","status");

CREATE INDEX "receptions_clinic_id_supplier_id_idx" ON "receptions"("clinic_id","supplier_id");

ALTER TABLE "receptions" ADD CONSTRAINT "receptions_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "supplier_bills" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "amount" BIGINT,
  "supplier_id" TEXT,
  "reception_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "supplier_bills_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "supplier_bills_clinic_id_idx" ON "supplier_bills"("clinic_id");

CREATE INDEX "supplier_bills_clinic_id_code_idx" ON "supplier_bills"("clinic_id","code");

CREATE INDEX "supplier_bills_clinic_id_day_idx" ON "supplier_bills"("clinic_id","day");

CREATE INDEX "supplier_bills_clinic_id_status_idx" ON "supplier_bills"("clinic_id","status");

CREATE INDEX "supplier_bills_clinic_id_supplier_id_idx" ON "supplier_bills"("clinic_id","supplier_id");

ALTER TABLE "supplier_bills" ADD CONSTRAINT "supplier_bills_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "order_reviews" (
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
  CONSTRAINT "order_reviews_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "order_reviews_clinic_id_idx" ON "order_reviews"("clinic_id");

CREATE INDEX "order_reviews_clinic_id_day_idx" ON "order_reviews"("clinic_id","day");

ALTER TABLE "order_reviews" ADD CONSTRAINT "order_reviews_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "quotes" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "establishment_id" TEXT,
  "client_id" TEXT,
  "patient_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "quotes_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "quotes_clinic_id_idx" ON "quotes"("clinic_id");

CREATE INDEX "quotes_clinic_id_code_idx" ON "quotes"("clinic_id","code");

CREATE INDEX "quotes_clinic_id_day_idx" ON "quotes"("clinic_id","day");

CREATE INDEX "quotes_clinic_id_status_idx" ON "quotes"("clinic_id","status");

CREATE INDEX "quotes_clinic_id_client_id_idx" ON "quotes"("clinic_id","client_id");

ALTER TABLE "quotes" ADD CONSTRAINT "quotes_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "invoices" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "establishment_id" TEXT,
  "client_id" TEXT,
  "user_id" TEXT,
  "quote_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "invoices_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "invoices_clinic_id_idx" ON "invoices"("clinic_id");

CREATE INDEX "invoices_clinic_id_code_idx" ON "invoices"("clinic_id","code");

CREATE INDEX "invoices_clinic_id_day_idx" ON "invoices"("clinic_id","day");

CREATE INDEX "invoices_clinic_id_status_idx" ON "invoices"("clinic_id","status");

CREATE INDEX "invoices_clinic_id_client_id_idx" ON "invoices"("clinic_id","client_id");

ALTER TABLE "invoices" ADD CONSTRAINT "invoices_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "cash_accounts" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "amount" BIGINT,
  "establishment_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "cash_accounts_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "cash_accounts_clinic_id_idx" ON "cash_accounts"("clinic_id");

CREATE INDEX "cash_accounts_clinic_id_name_idx" ON "cash_accounts"("clinic_id","name");

ALTER TABLE "cash_accounts" ADD CONSTRAINT "cash_accounts_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "payments" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "amount" BIGINT,
  "client_id" TEXT,
  "invoice_id" TEXT,
  "account_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "payments_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "payments_clinic_id_idx" ON "payments"("clinic_id");

CREATE INDEX "payments_clinic_id_code_idx" ON "payments"("clinic_id","code");

CREATE INDEX "payments_clinic_id_day_idx" ON "payments"("clinic_id","day");

CREATE INDEX "payments_clinic_id_client_id_idx" ON "payments"("clinic_id","client_id");

CREATE INDEX "payments_clinic_id_invoice_id_idx" ON "payments"("clinic_id","invoice_id");

ALTER TABLE "payments" ADD CONSTRAINT "payments_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "expenses" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "amount" BIGINT,
  "account_id" TEXT,
  "project_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "expenses_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "expenses_clinic_id_idx" ON "expenses"("clinic_id");

CREATE INDEX "expenses_clinic_id_code_idx" ON "expenses"("clinic_id","code");

CREATE INDEX "expenses_clinic_id_day_idx" ON "expenses"("clinic_id","day");

CREATE INDEX "expenses_clinic_id_status_idx" ON "expenses"("clinic_id","status");

CREATE INDEX "expenses_clinic_id_account_id_idx" ON "expenses"("clinic_id","account_id");

ALTER TABLE "expenses" ADD CONSTRAINT "expenses_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "account_transfers" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "amount" BIGINT,
  "from_account_id" TEXT,
  "to_account_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "account_transfers_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "account_transfers_clinic_id_idx" ON "account_transfers"("clinic_id");

CREATE INDEX "account_transfers_clinic_id_code_idx" ON "account_transfers"("clinic_id","code");

CREATE INDEX "account_transfers_clinic_id_day_idx" ON "account_transfers"("clinic_id","day");

ALTER TABLE "account_transfers" ADD CONSTRAINT "account_transfers_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "fundings" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "amount" BIGINT,
  "account_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "fundings_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "fundings_clinic_id_idx" ON "fundings"("clinic_id");

CREATE INDEX "fundings_clinic_id_code_idx" ON "fundings"("clinic_id","code");

CREATE INDEX "fundings_clinic_id_day_idx" ON "fundings"("clinic_id","day");

CREATE INDEX "fundings_clinic_id_status_idx" ON "fundings"("clinic_id","status");

ALTER TABLE "fundings" ADD CONSTRAINT "fundings_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "cash_closings" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "day" TIMESTAMPTZ,
  "amount" BIGINT,
  "account_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "cash_closings_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "cash_closings_clinic_id_idx" ON "cash_closings"("clinic_id");

CREATE INDEX "cash_closings_clinic_id_day_idx" ON "cash_closings"("clinic_id","day");

CREATE INDEX "cash_closings_clinic_id_account_id_idx" ON "cash_closings"("clinic_id","account_id");

ALTER TABLE "cash_closings" ADD CONSTRAINT "cash_closings_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "credit_requests" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "amount" BIGINT,
  "client_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "credit_requests_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "credit_requests_clinic_id_idx" ON "credit_requests"("clinic_id");

CREATE INDEX "credit_requests_clinic_id_code_idx" ON "credit_requests"("clinic_id","code");

CREATE INDEX "credit_requests_clinic_id_day_idx" ON "credit_requests"("clinic_id","day");

CREATE INDEX "credit_requests_clinic_id_status_idx" ON "credit_requests"("clinic_id","status");

CREATE INDEX "credit_requests_clinic_id_client_id_idx" ON "credit_requests"("clinic_id","client_id");

ALTER TABLE "credit_requests" ADD CONSTRAINT "credit_requests_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "opening_receivables" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "day" TIMESTAMPTZ,
  "amount" BIGINT,
  "client_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "opening_receivables_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "opening_receivables_clinic_id_idx" ON "opening_receivables"("clinic_id");

CREATE INDEX "opening_receivables_clinic_id_code_idx" ON "opening_receivables"("clinic_id","code");

CREATE INDEX "opening_receivables_clinic_id_client_id_idx" ON "opening_receivables"("clinic_id","client_id");

ALTER TABLE "opening_receivables" ADD CONSTRAINT "opening_receivables_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "cash_boxes" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "status" BOOLEAN,
  "account_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "cash_boxes_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "cash_boxes_clinic_id_idx" ON "cash_boxes"("clinic_id");

CREATE INDEX "cash_boxes_clinic_id_code_idx" ON "cash_boxes"("clinic_id","code");

CREATE INDEX "cash_boxes_clinic_id_name_idx" ON "cash_boxes"("clinic_id","name");

ALTER TABLE "cash_boxes" ADD CONSTRAINT "cash_boxes_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "salaries" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "amount" BIGINT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "salaries_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "salaries_clinic_id_idx" ON "salaries"("clinic_id");

CREATE INDEX "salaries_clinic_id_user_id_idx" ON "salaries"("clinic_id","user_id");

ALTER TABLE "salaries" ADD CONSTRAINT "salaries_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "consignments" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "quantity" DOUBLE PRECISION,
  "client_id" TEXT,
  "product_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "consignments_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "consignments_clinic_id_idx" ON "consignments"("clinic_id");

CREATE INDEX "consignments_clinic_id_code_idx" ON "consignments"("clinic_id","code");

CREATE INDEX "consignments_clinic_id_day_idx" ON "consignments"("clinic_id","day");

CREATE INDEX "consignments_clinic_id_status_idx" ON "consignments"("clinic_id","status");

CREATE INDEX "consignments_clinic_id_client_id_idx" ON "consignments"("clinic_id","client_id");

ALTER TABLE "consignments" ADD CONSTRAINT "consignments_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "licences" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "status" TEXT,
  "amount" BIGINT,
  "day" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "licences_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "licences_clinic_id_idx" ON "licences"("clinic_id");

CREATE INDEX "licences_clinic_id_status_idx" ON "licences"("clinic_id","status");

ALTER TABLE "licences" ADD CONSTRAINT "licences_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "tasks" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "user_id" TEXT,
  "client_id" TEXT,
  "patient_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "tasks_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "tasks_clinic_id_idx" ON "tasks"("clinic_id");

CREATE INDEX "tasks_clinic_id_day_idx" ON "tasks"("clinic_id","day");

CREATE INDEX "tasks_clinic_id_status_idx" ON "tasks"("clinic_id","status");

CREATE INDEX "tasks_clinic_id_user_id_idx" ON "tasks"("clinic_id","user_id");

ALTER TABLE "tasks" ADD CONSTRAINT "tasks_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "staff_posts" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "day" TIMESTAMPTZ,
  "user_id" TEXT,
  "mission_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "staff_posts_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "staff_posts_clinic_id_idx" ON "staff_posts"("clinic_id");

CREATE INDEX "staff_posts_clinic_id_day_idx" ON "staff_posts"("clinic_id","day");

ALTER TABLE "staff_posts" ADD CONSTRAINT "staff_posts_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "meetings" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "day" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "meetings_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "meetings_clinic_id_idx" ON "meetings"("clinic_id");

CREATE INDEX "meetings_clinic_id_code_idx" ON "meetings"("clinic_id","code");

CREATE INDEX "meetings_clinic_id_day_idx" ON "meetings"("clinic_id","day");

ALTER TABLE "meetings" ADD CONSTRAINT "meetings_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "leave_requests" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "leave_requests_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "leave_requests_clinic_id_idx" ON "leave_requests"("clinic_id");

CREATE INDEX "leave_requests_clinic_id_user_id_idx" ON "leave_requests"("clinic_id","user_id");

CREATE INDEX "leave_requests_clinic_id_status_idx" ON "leave_requests"("clinic_id","status");

ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "org_positions" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "parent_id" TEXT,
  "backup_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "org_positions_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "org_positions_clinic_id_idx" ON "org_positions"("clinic_id");

CREATE INDEX "org_positions_clinic_id_name_idx" ON "org_positions"("clinic_id","name");

ALTER TABLE "org_positions" ADD CONSTRAINT "org_positions_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "process_sheets" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "status" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "process_sheets_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "process_sheets_clinic_id_idx" ON "process_sheets"("clinic_id");

CREATE INDEX "process_sheets_clinic_id_code_idx" ON "process_sheets"("clinic_id","code");

CREATE INDEX "process_sheets_clinic_id_status_idx" ON "process_sheets"("clinic_id","status");

ALTER TABLE "process_sheets" ADD CONSTRAINT "process_sheets_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "staff_objectives" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "staff_objectives_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "staff_objectives_clinic_id_idx" ON "staff_objectives"("clinic_id");

CREATE INDEX "staff_objectives_clinic_id_user_id_idx" ON "staff_objectives"("clinic_id","user_id");

CREATE INDEX "staff_objectives_clinic_id_status_idx" ON "staff_objectives"("clinic_id","status");

ALTER TABLE "staff_objectives" ADD CONSTRAINT "staff_objectives_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "staff_evaluations" (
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
  CONSTRAINT "staff_evaluations_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "staff_evaluations_clinic_id_idx" ON "staff_evaluations"("clinic_id");

CREATE INDEX "staff_evaluations_clinic_id_user_id_idx" ON "staff_evaluations"("clinic_id","user_id");

CREATE INDEX "staff_evaluations_clinic_id_day_idx" ON "staff_evaluations"("clinic_id","day");

ALTER TABLE "staff_evaluations" ADD CONSTRAINT "staff_evaluations_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "budgets" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "status" TEXT,
  "establishment_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "budgets_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "budgets_clinic_id_idx" ON "budgets"("clinic_id");

CREATE INDEX "budgets_clinic_id_code_idx" ON "budgets"("clinic_id","code");

CREATE INDEX "budgets_clinic_id_status_idx" ON "budgets"("clinic_id","status");

ALTER TABLE "budgets" ADD CONSTRAINT "budgets_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "projects" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "status" TEXT,
  "establishment_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "projects_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "projects_clinic_id_idx" ON "projects"("clinic_id");

CREATE INDEX "projects_clinic_id_code_idx" ON "projects"("clinic_id","code");

CREATE INDEX "projects_clinic_id_name_idx" ON "projects"("clinic_id","name");

CREATE INDEX "projects_clinic_id_status_idx" ON "projects"("clinic_id","status");

ALTER TABLE "projects" ADD CONSTRAINT "projects_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "equipment" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "status" TEXT,
  "quantity" DOUBLE PRECISION,
  "establishment_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "equipment_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "equipment_clinic_id_idx" ON "equipment"("clinic_id");

CREATE INDEX "equipment_clinic_id_code_idx" ON "equipment"("clinic_id","code");

CREATE INDEX "equipment_clinic_id_name_idx" ON "equipment"("clinic_id","name");

ALTER TABLE "equipment" ADD CONSTRAINT "equipment_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "admin_files" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "admin_files_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "admin_files_clinic_id_idx" ON "admin_files"("clinic_id");

CREATE INDEX "admin_files_clinic_id_code_idx" ON "admin_files"("clinic_id","code");

CREATE INDEX "admin_files_clinic_id_name_idx" ON "admin_files"("clinic_id","name");

CREATE INDEX "admin_files_clinic_id_status_idx" ON "admin_files"("clinic_id","status");

ALTER TABLE "admin_files" ADD CONSTRAINT "admin_files_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "admin_directory_entries" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "admin_directory_entries_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "admin_directory_entries_clinic_id_idx" ON "admin_directory_entries"("clinic_id");

CREATE INDEX "admin_directory_entries_clinic_id_name_idx" ON "admin_directory_entries"("clinic_id","name");

ALTER TABLE "admin_directory_entries" ADD CONSTRAINT "admin_directory_entries_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "admin_obligations" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "admin_obligations_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "admin_obligations_clinic_id_idx" ON "admin_obligations"("clinic_id");

CREATE INDEX "admin_obligations_clinic_id_name_idx" ON "admin_obligations"("clinic_id","name");

ALTER TABLE "admin_obligations" ADD CONSTRAINT "admin_obligations_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "message_templates" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "message_templates_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "message_templates_clinic_id_idx" ON "message_templates"("clinic_id");

CREATE INDEX "message_templates_clinic_id_name_idx" ON "message_templates"("clinic_id","name");

ALTER TABLE "message_templates" ADD CONSTRAINT "message_templates_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "interactions" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "day" TIMESTAMPTZ,
  "client_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "interactions_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "interactions_clinic_id_idx" ON "interactions"("clinic_id");

CREATE INDEX "interactions_clinic_id_day_idx" ON "interactions"("clinic_id","day");

CREATE INDEX "interactions_clinic_id_client_id_idx" ON "interactions"("clinic_id","client_id");

ALTER TABLE "interactions" ADD CONSTRAINT "interactions_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "follow_up_plans" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "establishment_id" TEXT,
  "client_id" TEXT,
  "patient_id" TEXT,
  "farm_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "follow_up_plans_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "follow_up_plans_clinic_id_idx" ON "follow_up_plans"("clinic_id");

CREATE INDEX "follow_up_plans_clinic_id_client_id_idx" ON "follow_up_plans"("clinic_id","client_id");

CREATE INDEX "follow_up_plans_clinic_id_status_idx" ON "follow_up_plans"("clinic_id","status");

ALTER TABLE "follow_up_plans" ADD CONSTRAINT "follow_up_plans_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "announcements" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "status" BOOLEAN,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "announcements_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "announcements_clinic_id_idx" ON "announcements"("clinic_id");

CREATE INDEX "announcements_clinic_id_name_idx" ON "announcements"("clinic_id","name");

ALTER TABLE "announcements" ADD CONSTRAINT "announcements_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "news_items" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "day" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "news_items_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "news_items_clinic_id_idx" ON "news_items"("clinic_id");

CREATE INDEX "news_items_clinic_id_day_idx" ON "news_items"("clinic_id","day");

ALTER TABLE "news_items" ADD CONSTRAINT "news_items_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "trainings" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "trainings_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "trainings_clinic_id_idx" ON "trainings"("clinic_id");

CREATE INDEX "trainings_clinic_id_code_idx" ON "trainings"("clinic_id","code");

CREATE INDEX "trainings_clinic_id_name_idx" ON "trainings"("clinic_id","name");

ALTER TABLE "trainings" ADD CONSTRAINT "trainings_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "training_sessions" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "training_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "training_sessions_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "training_sessions_clinic_id_idx" ON "training_sessions"("clinic_id");

CREATE INDEX "training_sessions_clinic_id_code_idx" ON "training_sessions"("clinic_id","code");

CREATE INDEX "training_sessions_clinic_id_status_idx" ON "training_sessions"("clinic_id","status");

ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "tutorials" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "tutorials_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "tutorials_clinic_id_idx" ON "tutorials"("clinic_id");

CREATE INDEX "tutorials_clinic_id_name_idx" ON "tutorials"("clinic_id","name");

ALTER TABLE "tutorials" ADD CONSTRAINT "tutorials_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "documents" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "documents_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "documents_clinic_id_idx" ON "documents"("clinic_id");

CREATE INDEX "documents_clinic_id_name_idx" ON "documents"("clinic_id","name");

CREATE INDEX "documents_clinic_id_day_idx" ON "documents"("clinic_id","day");

CREATE INDEX "documents_clinic_id_status_idx" ON "documents"("clinic_id","status");

ALTER TABLE "documents" ADD CONSTRAINT "documents_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "external_links" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "external_links_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "external_links_clinic_id_idx" ON "external_links"("clinic_id");

ALTER TABLE "external_links" ADD CONSTRAINT "external_links_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "protocols" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "status" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "protocols_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "protocols_clinic_id_idx" ON "protocols"("clinic_id");

CREATE INDEX "protocols_clinic_id_code_idx" ON "protocols"("clinic_id","code");

CREATE INDEX "protocols_clinic_id_status_idx" ON "protocols"("clinic_id","status");

ALTER TABLE "protocols" ADD CONSTRAINT "protocols_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "prophylaxis_programs" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "status" BOOLEAN,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "prophylaxis_programs_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "prophylaxis_programs_clinic_id_idx" ON "prophylaxis_programs"("clinic_id");

CREATE INDEX "prophylaxis_programs_clinic_id_code_idx" ON "prophylaxis_programs"("clinic_id","code");

CREATE INDEX "prophylaxis_programs_clinic_id_name_idx" ON "prophylaxis_programs"("clinic_id","name");

ALTER TABLE "prophylaxis_programs" ADD CONSTRAINT "prophylaxis_programs_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "prophylaxis_plans" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "patient_id" TEXT,
  "farm_id" TEXT,
  "lot_id" TEXT,
  "program_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "prophylaxis_plans_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "prophylaxis_plans_clinic_id_idx" ON "prophylaxis_plans"("clinic_id");

CREATE INDEX "prophylaxis_plans_clinic_id_code_idx" ON "prophylaxis_plans"("clinic_id","code");

CREATE INDEX "prophylaxis_plans_clinic_id_status_idx" ON "prophylaxis_plans"("clinic_id","status");

CREATE INDEX "prophylaxis_plans_clinic_id_patient_id_idx" ON "prophylaxis_plans"("clinic_id","patient_id");

CREATE INDEX "prophylaxis_plans_clinic_id_farm_id_idx" ON "prophylaxis_plans"("clinic_id","farm_id");

ALTER TABLE "prophylaxis_plans" ADD CONSTRAINT "prophylaxis_plans_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "approval_requests" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "name" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "amount" BIGINT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "approval_requests_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "approval_requests_clinic_id_idx" ON "approval_requests"("clinic_id");

CREATE INDEX "approval_requests_clinic_id_code_idx" ON "approval_requests"("clinic_id","code");

CREATE INDEX "approval_requests_clinic_id_status_idx" ON "approval_requests"("clinic_id","status");

CREATE INDEX "approval_requests_clinic_id_user_id_idx" ON "approval_requests"("clinic_id","user_id");

ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ai_conversations" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "day" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "ai_conversations_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "ai_conversations_clinic_id_idx" ON "ai_conversations"("clinic_id");

CREATE INDEX "ai_conversations_clinic_id_day_idx" ON "ai_conversations"("clinic_id","day");

ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "audit_log" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "day" TIMESTAMPTZ,
  "code" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "audit_log_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "audit_log_clinic_id_idx" ON "audit_log"("clinic_id");

CREATE INDEX "audit_log_clinic_id_day_idx" ON "audit_log"("clinic_id","day");

CREATE INDEX "audit_log_clinic_id_user_id_idx" ON "audit_log"("clinic_id","user_id");

ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "notifications" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "day" TIMESTAMPTZ,
  "status" BOOLEAN,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "notifications_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "notifications_clinic_id_idx" ON "notifications"("clinic_id");

CREATE INDEX "notifications_clinic_id_day_idx" ON "notifications"("clinic_id","day");

ALTER TABLE "notifications" ADD CONSTRAINT "notifications_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "sync_queue" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "sync_queue_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "sync_queue_clinic_id_idx" ON "sync_queue"("clinic_id");

CREATE INDEX "sync_queue_clinic_id_day_idx" ON "sync_queue"("clinic_id","day");

CREATE INDEX "sync_queue_clinic_id_status_idx" ON "sync_queue"("clinic_id","status");

ALTER TABLE "sync_queue" ADD CONSTRAINT "sync_queue_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Clés étrangères entre tables d'état.

ALTER TABLE "users" ADD CONSTRAINT "users_establishment_id_fkey" FOREIGN KEY ("clinic_id","establishment_id") REFERENCES "establishments"("clinic_id","id") ON DELETE SET NULL ("establishment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "clients" ADD CONSTRAINT "clients_establishment_id_fkey" FOREIGN KEY ("clinic_id","establishment_id") REFERENCES "establishments"("clinic_id","id") ON DELETE SET NULL ("establishment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "prospects" ADD CONSTRAINT "prospects_establishment_id_fkey" FOREIGN KEY ("clinic_id","establishment_id") REFERENCES "establishments"("clinic_id","id") ON DELETE SET NULL ("establishment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "prospects" ADD CONSTRAINT "prospects_client_id_fkey" FOREIGN KEY ("clinic_id","client_id") REFERENCES "clients"("clinic_id","id") ON DELETE SET NULL ("client_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "patients" ADD CONSTRAINT "patients_client_id_fkey" FOREIGN KEY ("clinic_id","client_id") REFERENCES "clients"("clinic_id","id") ON DELETE SET NULL ("client_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "farms" ADD CONSTRAINT "farms_client_id_fkey" FOREIGN KEY ("clinic_id","client_id") REFERENCES "clients"("clinic_id","id") ON DELETE SET NULL ("client_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "unavailabilities" ADD CONSTRAINT "unavailabilities_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "appointments" ADD CONSTRAINT "appointments_establishment_id_fkey" FOREIGN KEY ("clinic_id","establishment_id") REFERENCES "establishments"("clinic_id","id") ON DELETE SET NULL ("establishment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "appointments" ADD CONSTRAINT "appointments_client_id_fkey" FOREIGN KEY ("clinic_id","client_id") REFERENCES "clients"("clinic_id","id") ON DELETE SET NULL ("client_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "appointments" ADD CONSTRAINT "appointments_patient_id_fkey" FOREIGN KEY ("clinic_id","patient_id") REFERENCES "patients"("clinic_id","id") ON DELETE SET NULL ("patient_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "appointments" ADD CONSTRAINT "appointments_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "agenda_events" ADD CONSTRAINT "agenda_events_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "consultations" ADD CONSTRAINT "consultations_establishment_id_fkey" FOREIGN KEY ("clinic_id","establishment_id") REFERENCES "establishments"("clinic_id","id") ON DELETE SET NULL ("establishment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "consultations" ADD CONSTRAINT "consultations_client_id_fkey" FOREIGN KEY ("clinic_id","client_id") REFERENCES "clients"("clinic_id","id") ON DELETE SET NULL ("client_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "consultations" ADD CONSTRAINT "consultations_patient_id_fkey" FOREIGN KEY ("clinic_id","patient_id") REFERENCES "patients"("clinic_id","id") ON DELETE SET NULL ("patient_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "consultations" ADD CONSTRAINT "consultations_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "consultations" ADD CONSTRAINT "consultations_appointment_id_fkey" FOREIGN KEY ("clinic_id","appointment_id") REFERENCES "appointments"("clinic_id","id") ON DELETE SET NULL ("appointment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_client_id_fkey" FOREIGN KEY ("clinic_id","client_id") REFERENCES "clients"("clinic_id","id") ON DELETE SET NULL ("client_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_patient_id_fkey" FOREIGN KEY ("clinic_id","patient_id") REFERENCES "patients"("clinic_id","id") ON DELETE SET NULL ("patient_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_consultation_id_fkey" FOREIGN KEY ("clinic_id","consultation_id") REFERENCES "consultations"("clinic_id","id") ON DELETE SET NULL ("consultation_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_product_id_fkey" FOREIGN KEY ("clinic_id","product_id") REFERENCES "products"("clinic_id","id") ON DELETE SET NULL ("product_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "hospitalizations" ADD CONSTRAINT "hospitalizations_establishment_id_fkey" FOREIGN KEY ("clinic_id","establishment_id") REFERENCES "establishments"("clinic_id","id") ON DELETE SET NULL ("establishment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "hospitalizations" ADD CONSTRAINT "hospitalizations_client_id_fkey" FOREIGN KEY ("clinic_id","client_id") REFERENCES "clients"("clinic_id","id") ON DELETE SET NULL ("client_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "hospitalizations" ADD CONSTRAINT "hospitalizations_patient_id_fkey" FOREIGN KEY ("clinic_id","patient_id") REFERENCES "patients"("clinic_id","id") ON DELETE SET NULL ("patient_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "hospitalizations" ADD CONSTRAINT "hospitalizations_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "missions" ADD CONSTRAINT "missions_establishment_id_fkey" FOREIGN KEY ("clinic_id","establishment_id") REFERENCES "establishments"("clinic_id","id") ON DELETE SET NULL ("establishment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "missions" ADD CONSTRAINT "missions_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "treatment_courses" ADD CONSTRAINT "treatment_courses_client_id_fkey" FOREIGN KEY ("clinic_id","client_id") REFERENCES "clients"("clinic_id","id") ON DELETE SET NULL ("client_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "treatment_courses" ADD CONSTRAINT "treatment_courses_patient_id_fkey" FOREIGN KEY ("clinic_id","patient_id") REFERENCES "patients"("clinic_id","id") ON DELETE SET NULL ("patient_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "treatment_courses" ADD CONSTRAINT "treatment_courses_product_id_fkey" FOREIGN KEY ("clinic_id","product_id") REFERENCES "products"("clinic_id","id") ON DELETE SET NULL ("product_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "treatment_courses" ADD CONSTRAINT "treatment_courses_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "care_cases" ADD CONSTRAINT "care_cases_farm_id_fkey" FOREIGN KEY ("clinic_id","farm_id") REFERENCES "farms"("clinic_id","id") ON DELETE SET NULL ("farm_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "care_cases" ADD CONSTRAINT "care_cases_lot_id_fkey" FOREIGN KEY ("clinic_id","lot_id") REFERENCES "stock_lots"("clinic_id","id") ON DELETE SET NULL ("lot_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "care_cases" ADD CONSTRAINT "care_cases_patient_id_fkey" FOREIGN KEY ("clinic_id","patient_id") REFERENCES "patients"("clinic_id","id") ON DELETE SET NULL ("patient_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "care_cases" ADD CONSTRAINT "care_cases_mission_id_fkey" FOREIGN KEY ("clinic_id","mission_id") REFERENCES "missions"("clinic_id","id") ON DELETE SET NULL ("mission_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "care_cases" ADD CONSTRAINT "care_cases_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "products" ADD CONSTRAINT "products_supplier_id_fkey" FOREIGN KEY ("clinic_id","supplier_id") REFERENCES "suppliers"("clinic_id","id") ON DELETE SET NULL ("supplier_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "stock_lots" ADD CONSTRAINT "stock_lots_establishment_id_fkey" FOREIGN KEY ("clinic_id","establishment_id") REFERENCES "establishments"("clinic_id","id") ON DELETE SET NULL ("establishment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "stock_lots" ADD CONSTRAINT "stock_lots_product_id_fkey" FOREIGN KEY ("clinic_id","product_id") REFERENCES "products"("clinic_id","id") ON DELETE SET NULL ("product_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "stock_lots" ADD CONSTRAINT "stock_lots_supplier_id_fkey" FOREIGN KEY ("clinic_id","supplier_id") REFERENCES "suppliers"("clinic_id","id") ON DELETE SET NULL ("supplier_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "stock_lots" ADD CONSTRAINT "stock_lots_reception_id_fkey" FOREIGN KEY ("clinic_id","reception_id") REFERENCES "receptions"("clinic_id","id") ON DELETE SET NULL ("reception_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_establishment_id_fkey" FOREIGN KEY ("clinic_id","establishment_id") REFERENCES "establishments"("clinic_id","id") ON DELETE SET NULL ("establishment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_product_id_fkey" FOREIGN KEY ("clinic_id","product_id") REFERENCES "products"("clinic_id","id") ON DELETE SET NULL ("product_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_lot_id_fkey" FOREIGN KEY ("clinic_id","lot_id") REFERENCES "stock_lots"("clinic_id","id") ON DELETE SET NULL ("lot_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "stock_corrections" ADD CONSTRAINT "stock_corrections_product_id_fkey" FOREIGN KEY ("clinic_id","product_id") REFERENCES "products"("clinic_id","id") ON DELETE SET NULL ("product_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "stock_corrections" ADD CONSTRAINT "stock_corrections_lot_id_fkey" FOREIGN KEY ("clinic_id","lot_id") REFERENCES "stock_lots"("clinic_id","id") ON DELETE SET NULL ("lot_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "stock_corrections" ADD CONSTRAINT "stock_corrections_inventory_id_fkey" FOREIGN KEY ("clinic_id","inventory_id") REFERENCES "inventories"("clinic_id","id") ON DELETE SET NULL ("inventory_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "stock_corrections" ADD CONSTRAINT "stock_corrections_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "inventories" ADD CONSTRAINT "inventories_establishment_id_fkey" FOREIGN KEY ("clinic_id","establishment_id") REFERENCES "establishments"("clinic_id","id") ON DELETE SET NULL ("establishment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "inventories" ADD CONSTRAINT "inventories_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_lot_id_fkey" FOREIGN KEY ("clinic_id","lot_id") REFERENCES "stock_lots"("clinic_id","id") ON DELETE SET NULL ("lot_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "open_containers" ADD CONSTRAINT "open_containers_establishment_id_fkey" FOREIGN KEY ("clinic_id","establishment_id") REFERENCES "establishments"("clinic_id","id") ON DELETE SET NULL ("establishment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "open_containers" ADD CONSTRAINT "open_containers_product_id_fkey" FOREIGN KEY ("clinic_id","product_id") REFERENCES "products"("clinic_id","id") ON DELETE SET NULL ("product_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "open_containers" ADD CONSTRAINT "open_containers_lot_id_fkey" FOREIGN KEY ("clinic_id","lot_id") REFERENCES "stock_lots"("clinic_id","id") ON DELETE SET NULL ("lot_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "open_containers" ADD CONSTRAINT "open_containers_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "repackagings" ADD CONSTRAINT "repackagings_establishment_id_fkey" FOREIGN KEY ("clinic_id","establishment_id") REFERENCES "establishments"("clinic_id","id") ON DELETE SET NULL ("establishment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "repackagings" ADD CONSTRAINT "repackagings_product_id_fkey" FOREIGN KEY ("clinic_id","product_id") REFERENCES "products"("clinic_id","id") ON DELETE SET NULL ("product_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "repackagings" ADD CONSTRAINT "repackagings_lot_id_fkey" FOREIGN KEY ("clinic_id","lot_id") REFERENCES "stock_lots"("clinic_id","id") ON DELETE SET NULL ("lot_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "repackagings" ADD CONSTRAINT "repackagings_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_establishment_id_fkey" FOREIGN KEY ("clinic_id","establishment_id") REFERENCES "establishments"("clinic_id","id") ON DELETE SET NULL ("establishment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_supplier_id_fkey" FOREIGN KEY ("clinic_id","supplier_id") REFERENCES "suppliers"("clinic_id","id") ON DELETE SET NULL ("supplier_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "receptions" ADD CONSTRAINT "receptions_establishment_id_fkey" FOREIGN KEY ("clinic_id","establishment_id") REFERENCES "establishments"("clinic_id","id") ON DELETE SET NULL ("establishment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "receptions" ADD CONSTRAINT "receptions_supplier_id_fkey" FOREIGN KEY ("clinic_id","supplier_id") REFERENCES "suppliers"("clinic_id","id") ON DELETE SET NULL ("supplier_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "receptions" ADD CONSTRAINT "receptions_purchase_order_id_fkey" FOREIGN KEY ("clinic_id","purchase_order_id") REFERENCES "purchase_orders"("clinic_id","id") ON DELETE SET NULL ("purchase_order_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "receptions" ADD CONSTRAINT "receptions_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "supplier_bills" ADD CONSTRAINT "supplier_bills_supplier_id_fkey" FOREIGN KEY ("clinic_id","supplier_id") REFERENCES "suppliers"("clinic_id","id") ON DELETE SET NULL ("supplier_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "supplier_bills" ADD CONSTRAINT "supplier_bills_reception_id_fkey" FOREIGN KEY ("clinic_id","reception_id") REFERENCES "receptions"("clinic_id","id") ON DELETE SET NULL ("reception_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "supplier_bills" ADD CONSTRAINT "supplier_bills_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "order_reviews" ADD CONSTRAINT "order_reviews_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "quotes" ADD CONSTRAINT "quotes_establishment_id_fkey" FOREIGN KEY ("clinic_id","establishment_id") REFERENCES "establishments"("clinic_id","id") ON DELETE SET NULL ("establishment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "quotes" ADD CONSTRAINT "quotes_client_id_fkey" FOREIGN KEY ("clinic_id","client_id") REFERENCES "clients"("clinic_id","id") ON DELETE SET NULL ("client_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "quotes" ADD CONSTRAINT "quotes_patient_id_fkey" FOREIGN KEY ("clinic_id","patient_id") REFERENCES "patients"("clinic_id","id") ON DELETE SET NULL ("patient_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "quotes" ADD CONSTRAINT "quotes_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "invoices" ADD CONSTRAINT "invoices_establishment_id_fkey" FOREIGN KEY ("clinic_id","establishment_id") REFERENCES "establishments"("clinic_id","id") ON DELETE SET NULL ("establishment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "invoices" ADD CONSTRAINT "invoices_client_id_fkey" FOREIGN KEY ("clinic_id","client_id") REFERENCES "clients"("clinic_id","id") ON DELETE SET NULL ("client_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "invoices" ADD CONSTRAINT "invoices_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "invoices" ADD CONSTRAINT "invoices_quote_id_fkey" FOREIGN KEY ("clinic_id","quote_id") REFERENCES "quotes"("clinic_id","id") ON DELETE SET NULL ("quote_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "cash_accounts" ADD CONSTRAINT "cash_accounts_establishment_id_fkey" FOREIGN KEY ("clinic_id","establishment_id") REFERENCES "establishments"("clinic_id","id") ON DELETE SET NULL ("establishment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "cash_accounts" ADD CONSTRAINT "cash_accounts_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "payments" ADD CONSTRAINT "payments_client_id_fkey" FOREIGN KEY ("clinic_id","client_id") REFERENCES "clients"("clinic_id","id") ON DELETE SET NULL ("client_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "payments" ADD CONSTRAINT "payments_invoice_id_fkey" FOREIGN KEY ("clinic_id","invoice_id") REFERENCES "invoices"("clinic_id","id") ON DELETE SET NULL ("invoice_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "payments" ADD CONSTRAINT "payments_account_id_fkey" FOREIGN KEY ("clinic_id","account_id") REFERENCES "cash_accounts"("clinic_id","id") ON DELETE SET NULL ("account_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "payments" ADD CONSTRAINT "payments_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "expenses" ADD CONSTRAINT "expenses_account_id_fkey" FOREIGN KEY ("clinic_id","account_id") REFERENCES "cash_accounts"("clinic_id","id") ON DELETE SET NULL ("account_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "expenses" ADD CONSTRAINT "expenses_project_id_fkey" FOREIGN KEY ("clinic_id","project_id") REFERENCES "projects"("clinic_id","id") ON DELETE SET NULL ("project_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "expenses" ADD CONSTRAINT "expenses_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "account_transfers" ADD CONSTRAINT "account_transfers_from_account_id_fkey" FOREIGN KEY ("clinic_id","from_account_id") REFERENCES "cash_accounts"("clinic_id","id") ON DELETE SET NULL ("from_account_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "account_transfers" ADD CONSTRAINT "account_transfers_to_account_id_fkey" FOREIGN KEY ("clinic_id","to_account_id") REFERENCES "cash_accounts"("clinic_id","id") ON DELETE SET NULL ("to_account_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "account_transfers" ADD CONSTRAINT "account_transfers_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "fundings" ADD CONSTRAINT "fundings_account_id_fkey" FOREIGN KEY ("clinic_id","account_id") REFERENCES "cash_accounts"("clinic_id","id") ON DELETE SET NULL ("account_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "fundings" ADD CONSTRAINT "fundings_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "cash_closings" ADD CONSTRAINT "cash_closings_account_id_fkey" FOREIGN KEY ("clinic_id","account_id") REFERENCES "cash_accounts"("clinic_id","id") ON DELETE SET NULL ("account_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "cash_closings" ADD CONSTRAINT "cash_closings_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "credit_requests" ADD CONSTRAINT "credit_requests_client_id_fkey" FOREIGN KEY ("clinic_id","client_id") REFERENCES "clients"("clinic_id","id") ON DELETE SET NULL ("client_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "credit_requests" ADD CONSTRAINT "credit_requests_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "opening_receivables" ADD CONSTRAINT "opening_receivables_client_id_fkey" FOREIGN KEY ("clinic_id","client_id") REFERENCES "clients"("clinic_id","id") ON DELETE SET NULL ("client_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "cash_boxes" ADD CONSTRAINT "cash_boxes_account_id_fkey" FOREIGN KEY ("clinic_id","account_id") REFERENCES "cash_accounts"("clinic_id","id") ON DELETE SET NULL ("account_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "salaries" ADD CONSTRAINT "salaries_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "consignments" ADD CONSTRAINT "consignments_client_id_fkey" FOREIGN KEY ("clinic_id","client_id") REFERENCES "clients"("clinic_id","id") ON DELETE SET NULL ("client_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "consignments" ADD CONSTRAINT "consignments_product_id_fkey" FOREIGN KEY ("clinic_id","product_id") REFERENCES "products"("clinic_id","id") ON DELETE SET NULL ("product_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "tasks" ADD CONSTRAINT "tasks_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "tasks" ADD CONSTRAINT "tasks_client_id_fkey" FOREIGN KEY ("clinic_id","client_id") REFERENCES "clients"("clinic_id","id") ON DELETE SET NULL ("client_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "tasks" ADD CONSTRAINT "tasks_patient_id_fkey" FOREIGN KEY ("clinic_id","patient_id") REFERENCES "patients"("clinic_id","id") ON DELETE SET NULL ("patient_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "staff_posts" ADD CONSTRAINT "staff_posts_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "staff_posts" ADD CONSTRAINT "staff_posts_mission_id_fkey" FOREIGN KEY ("clinic_id","mission_id") REFERENCES "missions"("clinic_id","id") ON DELETE SET NULL ("mission_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "org_positions" ADD CONSTRAINT "org_positions_parent_id_fkey" FOREIGN KEY ("clinic_id","parent_id") REFERENCES "org_positions"("clinic_id","id") ON DELETE SET NULL ("parent_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "org_positions" ADD CONSTRAINT "org_positions_backup_id_fkey" FOREIGN KEY ("clinic_id","backup_id") REFERENCES "org_positions"("clinic_id","id") ON DELETE SET NULL ("backup_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "process_sheets" ADD CONSTRAINT "process_sheets_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "staff_objectives" ADD CONSTRAINT "staff_objectives_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "staff_evaluations" ADD CONSTRAINT "staff_evaluations_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "budgets" ADD CONSTRAINT "budgets_establishment_id_fkey" FOREIGN KEY ("clinic_id","establishment_id") REFERENCES "establishments"("clinic_id","id") ON DELETE SET NULL ("establishment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "budgets" ADD CONSTRAINT "budgets_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "projects" ADD CONSTRAINT "projects_establishment_id_fkey" FOREIGN KEY ("clinic_id","establishment_id") REFERENCES "establishments"("clinic_id","id") ON DELETE SET NULL ("establishment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "projects" ADD CONSTRAINT "projects_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "equipment" ADD CONSTRAINT "equipment_establishment_id_fkey" FOREIGN KEY ("clinic_id","establishment_id") REFERENCES "establishments"("clinic_id","id") ON DELETE SET NULL ("establishment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "interactions" ADD CONSTRAINT "interactions_client_id_fkey" FOREIGN KEY ("clinic_id","client_id") REFERENCES "clients"("clinic_id","id") ON DELETE SET NULL ("client_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "interactions" ADD CONSTRAINT "interactions_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "follow_up_plans" ADD CONSTRAINT "follow_up_plans_establishment_id_fkey" FOREIGN KEY ("clinic_id","establishment_id") REFERENCES "establishments"("clinic_id","id") ON DELETE SET NULL ("establishment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "follow_up_plans" ADD CONSTRAINT "follow_up_plans_client_id_fkey" FOREIGN KEY ("clinic_id","client_id") REFERENCES "clients"("clinic_id","id") ON DELETE SET NULL ("client_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "follow_up_plans" ADD CONSTRAINT "follow_up_plans_patient_id_fkey" FOREIGN KEY ("clinic_id","patient_id") REFERENCES "patients"("clinic_id","id") ON DELETE SET NULL ("patient_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "follow_up_plans" ADD CONSTRAINT "follow_up_plans_farm_id_fkey" FOREIGN KEY ("clinic_id","farm_id") REFERENCES "farms"("clinic_id","id") ON DELETE SET NULL ("farm_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "follow_up_plans" ADD CONSTRAINT "follow_up_plans_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_training_id_fkey" FOREIGN KEY ("clinic_id","training_id") REFERENCES "trainings"("clinic_id","id") ON DELETE SET NULL ("training_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "documents" ADD CONSTRAINT "documents_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "external_links" ADD CONSTRAINT "external_links_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "protocols" ADD CONSTRAINT "protocols_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "prophylaxis_plans" ADD CONSTRAINT "prophylaxis_plans_patient_id_fkey" FOREIGN KEY ("clinic_id","patient_id") REFERENCES "patients"("clinic_id","id") ON DELETE SET NULL ("patient_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "prophylaxis_plans" ADD CONSTRAINT "prophylaxis_plans_farm_id_fkey" FOREIGN KEY ("clinic_id","farm_id") REFERENCES "farms"("clinic_id","id") ON DELETE SET NULL ("farm_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "prophylaxis_plans" ADD CONSTRAINT "prophylaxis_plans_lot_id_fkey" FOREIGN KEY ("clinic_id","lot_id") REFERENCES "stock_lots"("clinic_id","id") ON DELETE SET NULL ("lot_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "prophylaxis_plans" ADD CONSTRAINT "prophylaxis_plans_program_id_fkey" FOREIGN KEY ("clinic_id","program_id") REFERENCES "prophylaxis_programs"("clinic_id","id") ON DELETE SET NULL ("program_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "prophylaxis_plans" ADD CONSTRAINT "prophylaxis_plans_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "sync_queue" ADD CONSTRAINT "sync_queue_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

CREATE TABLE "clinic_settings" (
  "clinic_id" UUID NOT NULL,
  "data" JSONB NOT NULL,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT "clinic_settings_pkey" PRIMARY KEY ("clinic_id")
);

ALTER TABLE "clinic_settings" ADD CONSTRAINT "clinic_settings_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "pharma_state" (
  "clinic_id" UUID NOT NULL,
  "data" JSONB NOT NULL,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT "pharma_state_pkey" PRIMARY KEY ("clinic_id")
);

ALTER TABLE "pharma_state" ADD CONSTRAINT "pharma_state_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "gcal_state" (
  "clinic_id" UUID NOT NULL,
  "data" JSONB NOT NULL,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT "gcal_state_pkey" PRIMARY KEY ("clinic_id")
);

ALTER TABLE "gcal_state" ADD CONSTRAINT "gcal_state_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "drug_index_state" (
  "clinic_id" UUID NOT NULL,
  "data" JSONB NOT NULL,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT "drug_index_state_pkey" PRIMARY KEY ("clinic_id")
);

ALTER TABLE "drug_index_state" ADD CONSTRAINT "drug_index_state_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "platform_state" (
  "clinic_id" UUID NOT NULL,
  "data" JSONB NOT NULL,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT "platform_state_pkey" PRIMARY KEY ("clinic_id")
);

ALTER TABLE "platform_state" ADD CONSTRAINT "platform_state_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "counters" (
  "clinic_id" UUID NOT NULL,
  "key" TEXT NOT NULL,
  "value" BIGINT NOT NULL,
  CONSTRAINT "counters_pkey" PRIMARY KEY ("clinic_id","key")
);

ALTER TABLE "counters" ADD CONSTRAINT "counters_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "alert_log" (
  "clinic_id" UUID NOT NULL,
  "key" TEXT NOT NULL,
  "value" TEXT NOT NULL,
  CONSTRAINT "alert_log_pkey" PRIMARY KEY ("clinic_id","key")
);

ALTER TABLE "alert_log" ADD CONSTRAINT "alert_log_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "clinic_states" ADD COLUMN "tables_migrated" BOOLEAN NOT NULL DEFAULT false;
