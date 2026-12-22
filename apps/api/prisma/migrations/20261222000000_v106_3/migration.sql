-- v106-3 : fiches du soir (« Rapports individuels », table d'état S7).
-- Une ligne par journée clôturée : id = jour « AAAA-MM-JJ » (idField « day »).

CREATE TABLE "staff_briefs" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "day" TIMESTAMPTZ,
  "at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "staff_briefs_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "staff_briefs_clinic_id_idx" ON "staff_briefs"("clinic_id");

CREATE INDEX "staff_briefs_clinic_id_day_idx" ON "staff_briefs"("clinic_id","day");

ALTER TABLE "staff_briefs" ADD CONSTRAINT "staff_briefs_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;
