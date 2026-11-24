-- CreateEnum
CREATE TYPE "AppointmentMode" AS ENUM ('SUR_PLACE', 'TELEPHONE');

-- CreateEnum
CREATE TYPE "AbsenceResolution" AS ENUM ('TOUJOURS_SUIVI', 'A_RAPPELER');

-- CreateEnum
CREATE TYPE "RecallReason" AS ENUM ('ABSENCE', 'INJOIGNABLE', 'RDV_A_FIXER', 'AUTRE');

-- CreateEnum
CREATE TYPE "RecallStatus" AS ENUM ('OUVERT', 'RESOLU');

-- CreateEnum
CREATE TYPE "RecallChannel" AS ENUM ('APPEL', 'SMS', 'EMAIL');

-- CreateEnum
CREATE TYPE "RecallOutcome" AS ENUM ('JOINT', 'MESSAGE_LAISSE', 'INJOIGNABLE');

-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN     "mode" "AppointmentMode" NOT NULL DEFAULT 'SUR_PLACE';

-- AlterTable
ALTER TABLE "Pathway" ADD COLUMN     "followUpConfirmedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "AbsenceCheck" (
    "id" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "assigneeId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),
    "resolvedById" TEXT,
    "resolution" "AbsenceResolution",

    CONSTRAINT "AbsenceCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecallEntry" (
    "id" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "reason" "RecallReason" NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "status" "RecallStatus" NOT NULL DEFAULT 'OUVERT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" TEXT NOT NULL,
    "resolvedAt" TIMESTAMP(3),
    "resolvedById" TEXT,
    "resolution" TEXT,

    CONSTRAINT "RecallEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecallAttempt" (
    "id" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "byId" TEXT NOT NULL,
    "channel" "RecallChannel" NOT NULL,
    "outcome" "RecallOutcome" NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "RecallAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AbsenceCheck_appointmentId_key" ON "AbsenceCheck"("appointmentId");

-- CreateIndex
CREATE INDEX "AbsenceCheck_assigneeId_resolvedAt_idx" ON "AbsenceCheck"("assigneeId", "resolvedAt");

-- CreateIndex
CREATE INDEX "RecallEntry_status_createdAt_idx" ON "RecallEntry"("status", "createdAt");

-- CreateIndex
CREATE INDEX "RecallEntry_patientId_idx" ON "RecallEntry"("patientId");

-- CreateIndex
CREATE INDEX "RecallAttempt_entryId_at_idx" ON "RecallAttempt"("entryId", "at");

-- AddForeignKey
ALTER TABLE "AbsenceCheck" ADD CONSTRAINT "AbsenceCheck_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbsenceCheck" ADD CONSTRAINT "AbsenceCheck_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbsenceCheck" ADD CONSTRAINT "AbsenceCheck_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbsenceCheck" ADD CONSTRAINT "AbsenceCheck_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecallEntry" ADD CONSTRAINT "RecallEntry_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecallEntry" ADD CONSTRAINT "RecallEntry_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecallEntry" ADD CONSTRAINT "RecallEntry_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecallAttempt" ADD CONSTRAINT "RecallAttempt_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "RecallEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecallAttempt" ADD CONSTRAINT "RecallAttempt_byId_fkey" FOREIGN KEY ("byId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

