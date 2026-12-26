-- v119 : alertes d'agenda et validations des posologies d'antidotes.
-- agenda_alert_log : clé/valeur (identifiant fixe d'alerte → jour d'envoi),
-- comme alert_log — c'est ce qui rend systeme.alertes-agenda idempotente.
-- tox_validation / tox_farm_validation : objets uniques par clinique
-- (compagnie / élevage), une ligne chacun, comme bonus_rules.

CREATE TABLE "agenda_alert_log" (
  "clinic_id" UUID NOT NULL,
  "key" TEXT NOT NULL,
  "value" TEXT NOT NULL,
  CONSTRAINT "agenda_alert_log_pkey" PRIMARY KEY ("clinic_id","key")
);

ALTER TABLE "agenda_alert_log" ADD CONSTRAINT "agenda_alert_log_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "tox_validation" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "hash" TEXT,
  "at" TIMESTAMPTZ,
  "by_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "tox_validation_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "tox_validation_clinic_id_idx" ON "tox_validation"("clinic_id");

ALTER TABLE "tox_validation" ADD CONSTRAINT "tox_validation_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "tox_farm_validation" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "hash" TEXT,
  "at" TIMESTAMPTZ,
  "by_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "tox_farm_validation_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "tox_farm_validation_clinic_id_idx" ON "tox_farm_validation"("clinic_id");

ALTER TABLE "tox_farm_validation" ADD CONSTRAINT "tox_farm_validation_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;
