-- v106-4 : reçus d'annulation d'encaissements (void_receipts).
-- Une ligne par encaissement annulé après validation du DG ; le paiement
-- reste dans « payments » (journal), seul ce reçu marque l'annulation.

CREATE TABLE "void_receipts" (
  "clinic_id" UUID NOT NULL,
  "id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "day" TIMESTAMPTZ,
  "amount" BIGINT,
  "author" TEXT,
  "payment_id" TEXT,
  "created_at" TIMESTAMPTZ,
  "created_by" TEXT,
  "updated_at" TIMESTAMPTZ,
  "updated_by" TEXT,
  "deleted_at" TIMESTAMPTZ,
  "data" JSONB NOT NULL,
  CONSTRAINT "void_receipts_pkey" PRIMARY KEY ("clinic_id","id")
);

CREATE INDEX "void_receipts_clinic_id_idx" ON "void_receipts"("clinic_id");

CREATE INDEX "void_receipts_clinic_id_day_idx" ON "void_receipts"("clinic_id","day");

ALTER TABLE "void_receipts" ADD CONSTRAINT "void_receipts_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "void_receipts" ADD CONSTRAINT "void_receipts_payment_id_fkey" FOREIGN KEY ("clinic_id","payment_id") REFERENCES "payments"("clinic_id","id") ON DELETE SET NULL ("payment_id") ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;
