import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { ReferralFormDialog } from "@/components/pathways/referral-form-dialog";
import { ReferralsBoard } from "@/components/pathways/referrals-board";
import type { ReferralStatus } from "@/generated/prisma/enums";
import { listCoordinators } from "@/modules/auth/service";
import { requireRole } from "@/modules/auth/session";
import { listReferrals, referralCounts } from "@/modules/pathways/service";

export const metadata: Metadata = { title: "Demandes d'entrée" };

const STATUSES: ReferralStatus[] = ["A_TRAITER", "EN_COMMISSION", "ACCEPTEE", "REFUSEE"];

export default async function CoordinationReferralsPage({
  searchParams,
}: PageProps<"/coordination/demandes">) {
  const user = await requireRole("COORDINATION");
  const { statut } = await searchParams;
  const status = STATUSES.find((s) => s === statut) ?? "A_TRAITER";
  const [referrals, counts, coordinators] = await Promise.all([
    listReferrals(user, status),
    referralCounts(user),
    listCoordinators(user),
  ]);

  return (
    <>
      <PageHeader
        title="Demandes d'entrée"
        description="Demandes des fondateurs, des médecins partenaires et du site web (commission d'éligibilité)."
        actions={<ReferralFormDialog />}
      />
      <ReferralsBoard
        basePath="/coordination"
        status={status}
        counts={counts}
        referrals={referrals}
        coordinators={coordinators}
      />
    </>
  );
}
