-- v106-2 : forfaits d'élevage (table d'état S7) et invitations du portail de pré-inscription.

CREATE TABLE "herd_templates" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT,
  "archived" BOOLEAN,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "herd_templates_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "herd_templates_clinic_id_idx" ON "herd_templates"("clinic_id");

CREATE INDEX "herd_templates_clinic_id_name_idx" ON "herd_templates"("clinic_id","name");

ALTER TABLE "herd_templates" ADD CONSTRAINT "herd_templates_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Invitations individuelles du portail de pré-inscription (jeton haché, 24 h, usage unique).
CREATE TABLE "intake_invites" (
  "clinic_id" UUID NOT NULL,
  "digest" TEXT NOT NULL,
  "expires_at" TIMESTAMPTZ NOT NULL,
  "tries" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "intake_invites_pkey" PRIMARY KEY ("clinic_id","digest")
);

CREATE INDEX "intake_invites_expires_at_idx" ON "intake_invites"("expires_at");

ALTER TABLE "intake_invites" ADD CONSTRAINT "intake_invites_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;
