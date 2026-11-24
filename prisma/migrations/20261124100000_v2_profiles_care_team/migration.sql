-- CreateEnum
CREATE TYPE "Discipline" AS ENUM ('ONCOLOGIE', 'MEDECINE_GENERALE', 'NUTRITION', 'PSYCHOLOGIE', 'ACTIVITE_PHYSIQUE', 'DOULEUR', 'SOPHROLOGIE');

-- AlterEnum
ALTER TYPE "Institute" ADD VALUE 'SHAPTAL';

-- AlterEnum: MEDECIN becomes SOIGNANT (existing accounts keep their role), COORDINATION is new
ALTER TYPE "Role" RENAME VALUE 'MEDECIN' TO 'SOIGNANT';
ALTER TYPE "Role" ADD VALUE 'COORDINATION' BEFORE 'SECRETARIAT';

-- DropForeignKey: the referring doctor is replaced by the referring coordinator
ALTER TABLE "Patient" DROP CONSTRAINT "Patient_primaryDoctorId_fkey";

-- AlterTable
ALTER TABLE "Patient" DROP COLUMN "primaryDoctorId",
ADD COLUMN     "coordinatorId" TEXT,
ADD COLUMN     "emergencyContactName" TEXT,
ADD COLUMN     "emergencyContactPhone" TEXT,
ADD COLUMN     "emergencyContactRelation" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "discipline" "Discipline";

-- CreateTable
CREATE TABLE "CareTeamMember" (
    "id" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "addedById" TEXT,
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CareTeamMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Charter" (
    "id" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "signedAt" TIMESTAMP(3) NOT NULL,
    "researchConsent" BOOLEAN NOT NULL,
    "sharingConsent" BOOLEAN NOT NULL,
    "softwareConsent" BOOLEAN NOT NULL,
    "recordedById" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Charter_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CareTeamMember_userId_idx" ON "CareTeamMember"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "CareTeamMember_patientId_userId_key" ON "CareTeamMember"("patientId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "Charter_patientId_key" ON "Charter"("patientId");

-- AddForeignKey
ALTER TABLE "Patient" ADD CONSTRAINT "Patient_coordinatorId_fkey" FOREIGN KEY ("coordinatorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CareTeamMember" ADD CONSTRAINT "CareTeamMember_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CareTeamMember" ADD CONSTRAINT "CareTeamMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CareTeamMember" ADD CONSTRAINT "CareTeamMember_addedById_fkey" FOREIGN KEY ("addedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Charter" ADD CONSTRAINT "Charter_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Charter" ADD CONSTRAINT "Charter_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

