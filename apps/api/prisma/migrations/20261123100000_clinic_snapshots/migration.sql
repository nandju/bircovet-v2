-- CreateTable
CREATE TABLE "clinic_snapshots" (
    "id" UUID NOT NULL,
    "clinic_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "data" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clinic_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "clinic_snapshots_clinic_id_idx" ON "clinic_snapshots"("clinic_id");

-- AddForeignKey
ALTER TABLE "clinic_snapshots" ADD CONSTRAINT "clinic_snapshots_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;
