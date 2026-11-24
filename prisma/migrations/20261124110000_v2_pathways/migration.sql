-- CreateEnum
CREATE TYPE "ReferralChannel" AS ENUM ('FONDATEUR', 'MEDECIN_PARTENAIRE', 'SITE_WEB');

-- CreateEnum
CREATE TYPE "ReferralNeed" AS ENUM ('ANXIETE', 'TABAC', 'DOULEUR', 'DENUTRITION', 'PERTE_MUSCULAIRE', 'FATIGUE', 'AUTRE');

-- CreateEnum
CREATE TYPE "ReferralStatus" AS ENUM ('A_TRAITER', 'EN_COMMISSION', 'ACCEPTEE', 'REFUSEE');

-- CreateEnum
CREATE TYPE "PathwayStatus" AS ENUM ('HDJ_A_PLANIFIER', 'EN_COURS', 'TERMINE', 'PERDU_DE_VUE', 'INTERROMPU');

-- CreateEnum
CREATE TYPE "ObjectiveStatus" AS ENUM ('EN_COURS', 'ATTEINT', 'ABANDONNE');

-- CreateEnum
CREATE TYPE "CareStatus" AS ENUM ('PROPOSE', 'EN_COURS', 'TERMINE', 'ARRETE');

-- CreateEnum
CREATE TYPE "ReviewKind" AS ENUM ('INITIAL', 'SUIVI', 'FINAL');

-- CreateEnum
CREATE TYPE "QuestionnaireCategory" AS ENUM ('SATISFACTION', 'QUALITE_DE_VIE', 'PSYCHOLOGIQUE');

-- AlterTable
ALTER TABLE "Questionnaire" ADD COLUMN     "category" "QuestionnaireCategory" NOT NULL DEFAULT 'SATISFACTION';

-- AlterTable
ALTER TABLE "QuestionnaireAssignment" ADD COLUMN     "reviewId" TEXT;

-- CreateTable
CREATE TABLE "Referral" (
    "id" TEXT NOT NULL,
    "channel" "ReferralChannel" NOT NULL,
    "referrerName" TEXT NOT NULL,
    "referrerOrganisation" TEXT,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "birthDate" DATE NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "institute" "Institute" NOT NULL,
    "needs" "ReferralNeed"[],
    "urgent" BOOLEAN NOT NULL DEFAULT false,
    "comment" TEXT NOT NULL DEFAULT '',
    "status" "ReferralStatus" NOT NULL,
    "decidedAt" TIMESTAMP(3),
    "decidedById" TEXT,
    "decisionComment" TEXT,
    "patientId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Referral_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pathway" (
    "id" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "referralId" TEXT,
    "coordinatorId" TEXT,
    "status" "PathwayStatus" NOT NULL,
    "hdjAt" TIMESTAMP(3),
    "hdjConvokedAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "nextReviewDueAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "endReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Pathway_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PathwayObjective" (
    "id" TEXT NOT NULL,
    "pathwayId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "status" "ObjectiveStatus" NOT NULL DEFAULT 'EN_COURS',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PathwayObjective_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PathwayCare" (
    "id" TEXT NOT NULL,
    "pathwayId" TEXT NOT NULL,
    "discipline" "Discipline" NOT NULL,
    "practitionerId" TEXT,
    "status" "CareStatus" NOT NULL DEFAULT 'PROPOSE',
    "comment" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PathwayCare_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Review" (
    "id" TEXT NOT NULL,
    "pathwayId" TEXT NOT NULL,
    "kind" "ReviewKind" NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "authorId" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "patientFeedback" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Referral_patientId_key" ON "Referral"("patientId");

-- CreateIndex
CREATE INDEX "Referral_status_createdAt_idx" ON "Referral"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Pathway_referralId_key" ON "Pathway"("referralId");

-- CreateIndex
CREATE INDEX "Pathway_status_idx" ON "Pathway"("status");

-- CreateIndex
CREATE INDEX "Pathway_patientId_idx" ON "Pathway"("patientId");

-- CreateIndex
CREATE INDEX "Pathway_hdjAt_idx" ON "Pathway"("hdjAt");

-- CreateIndex
CREATE UNIQUE INDEX "PathwayCare_pathwayId_discipline_key" ON "PathwayCare"("pathwayId", "discipline");

-- CreateIndex
CREATE INDEX "Review_pathwayId_date_idx" ON "Review"("pathwayId", "date");

-- AddForeignKey
ALTER TABLE "Referral" ADD CONSTRAINT "Referral_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Referral" ADD CONSTRAINT "Referral_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Referral" ADD CONSTRAINT "Referral_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pathway" ADD CONSTRAINT "Pathway_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pathway" ADD CONSTRAINT "Pathway_referralId_fkey" FOREIGN KEY ("referralId") REFERENCES "Referral"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pathway" ADD CONSTRAINT "Pathway_coordinatorId_fkey" FOREIGN KEY ("coordinatorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PathwayObjective" ADD CONSTRAINT "PathwayObjective_pathwayId_fkey" FOREIGN KEY ("pathwayId") REFERENCES "Pathway"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PathwayCare" ADD CONSTRAINT "PathwayCare_pathwayId_fkey" FOREIGN KEY ("pathwayId") REFERENCES "Pathway"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PathwayCare" ADD CONSTRAINT "PathwayCare_practitionerId_fkey" FOREIGN KEY ("practitionerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_pathwayId_fkey" FOREIGN KEY ("pathwayId") REFERENCES "Pathway"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestionnaireAssignment" ADD CONSTRAINT "QuestionnaireAssignment_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "Review"("id") ON DELETE SET NULL ON UPDATE CASCADE;

