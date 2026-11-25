-- CreateEnum
CREATE TYPE "DocumentKind" AS ENUM ('DOSSIER_INITIAL', 'COMPTE_RENDU_EXTERNE', 'BILAN_BIOLOGIQUE', 'IMAGERIE', 'ORDONNANCE', 'AUTRE');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "MeasureType" ADD VALUE 'ECOG';
ALTER TYPE "MeasureType" ADD VALUE 'HADS_ANXIETY';
ALTER TYPE "MeasureType" ADD VALUE 'HADS_DEPRESSION';
ALTER TYPE "MeasureType" ADD VALUE 'MNA_SF';
ALTER TYPE "MeasureType" ADD VALUE 'DN4';
ALTER TYPE "MeasureType" ADD VALUE 'PSS_10';
ALTER TYPE "MeasureType" ADD VALUE 'SIX_MINUTE_WALK';
ALTER TYPE "MeasureType" ADD VALUE 'GRIP_STRENGTH';

-- AlterTable
ALTER TABLE "ConsultationNote" ADD COLUMN     "discipline" "Discipline";

-- AlterTable
ALTER TABLE "Measure" ADD COLUMN     "noteId" TEXT;

-- CreateTable
CREATE TABLE "PatientDocument" (
    "id" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "kind" "DocumentKind" NOT NULL,
    "title" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PatientDocument_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PatientDocument_patientId_createdAt_idx" ON "PatientDocument"("patientId", "createdAt");

-- CreateIndex
CREATE INDEX "Measure_noteId_idx" ON "Measure"("noteId");

-- AddForeignKey
ALTER TABLE "Measure" ADD CONSTRAINT "Measure_noteId_fkey" FOREIGN KEY ("noteId") REFERENCES "ConsultationNote"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PatientDocument" ADD CONSTRAINT "PatientDocument_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PatientDocument" ADD CONSTRAINT "PatientDocument_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Backfill: existing reports take their author's discipline.
UPDATE "ConsultationNote" n SET "discipline" = u."discipline" FROM "User" u WHERE u."id" = n."doctorId";
