-- v126 : dossiers de reproduction et validations des repères du guide.
-- repro_cases : une ligne par dossier (la fiche complète vit dans `data`) ;
-- repro_validation : objet unique par clinique (« current », comme bonus_rules) —
-- le dictionnaire par espèce est dans `data`.

CREATE TABLE "repro_cases" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "code" TEXT,
  "day" TIMESTAMPTZ,
  "status" TEXT,
  "planned_on" TIMESTAMPTZ,
  "day_zero" TIMESTAMPTZ,
  "patient_id" TEXT,
  "male_id" TEXT,
  "litter_id" TEXT,
  "user_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "repro_cases_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "repro_cases_clinic_id_idx" ON "repro_cases"("clinic_id");
CREATE INDEX "repro_cases_clinic_id_code_idx" ON "repro_cases"("clinic_id","code");
CREATE INDEX "repro_cases_clinic_id_patient_id_idx" ON "repro_cases"("clinic_id","patient_id");
CREATE INDEX "repro_cases_clinic_id_day_idx" ON "repro_cases"("clinic_id","day");

ALTER TABLE "repro_cases" ADD CONSTRAINT "repro_cases_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "repro_cases" ADD CONSTRAINT "repro_cases_patient_id_fkey" FOREIGN KEY ("clinic_id","patient_id") REFERENCES "patients"("clinic_id","id") ON DELETE SET NULL ("patient_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE "repro_cases" ADD CONSTRAINT "repro_cases_male_id_fkey" FOREIGN KEY ("clinic_id","male_id") REFERENCES "patients"("clinic_id","id") ON DELETE SET NULL ("male_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE "repro_cases" ADD CONSTRAINT "repro_cases_litter_id_fkey" FOREIGN KEY ("clinic_id","litter_id") REFERENCES "litters"("clinic_id","id") ON DELETE SET NULL ("litter_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE "repro_cases" ADD CONSTRAINT "repro_cases_user_id_fkey" FOREIGN KEY ("clinic_id","user_id") REFERENCES "users"("clinic_id","id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

CREATE TABLE "repro_validation" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "repro_validation_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "repro_validation_clinic_id_idx" ON "repro_validation"("clinic_id");

ALTER TABLE "repro_validation" ADD CONSTRAINT "repro_validation_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;
