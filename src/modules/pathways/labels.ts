import type {
  CareStatus,
  ObjectiveStatus,
  PathwayStatus,
  ReferralChannel,
  ReferralNeed,
  ReferralStatus,
  ReviewKind,
} from "@/generated/prisma/enums";

export const REFERRAL_CHANNEL_LABELS: Record<ReferralChannel, string> = {
  FONDATEUR: "Médecin fondateur de l'Institut",
  MEDECIN_PARTENAIRE: "Médecin partenaire",
  SITE_WEB: "Demande via le site web",
};

export const REFERRAL_NEED_LABELS: Record<ReferralNeed, string> = {
  ANXIETE: "Anxiété",
  TABAC: "Arrêt du tabac",
  DOULEUR: "Douleur",
  DENUTRITION: "Dénutrition",
  PERTE_MUSCULAIRE: "Perte de masse musculaire",
  FATIGUE: "Fatigue",
  AUTRE: "Autre",
};

export const REFERRAL_NEEDS = Object.keys(REFERRAL_NEED_LABELS) as ReferralNeed[];
export const REFERRAL_CHANNELS = Object.keys(REFERRAL_CHANNEL_LABELS) as ReferralChannel[];

export const REFERRAL_STATUS_LABELS: Record<ReferralStatus, string> = {
  A_TRAITER: "À traiter",
  EN_COMMISSION: "En commission",
  ACCEPTEE: "Acceptée",
  REFUSEE: "Refusée",
};

export const PATHWAY_STATUS_LABELS: Record<PathwayStatus, string> = {
  HDJ_A_PLANIFIER: "Hôpital de jour à planifier",
  EN_COURS: "En cours",
  TERMINE: "Terminé",
  PERDU_DE_VUE: "Perdu de vue",
  INTERROMPU: "Interrompu",
};

export const OBJECTIVE_STATUS_LABELS: Record<ObjectiveStatus, string> = {
  EN_COURS: "En cours",
  ATTEINT: "Atteint",
  ABANDONNE: "Abandonné",
};

export const CARE_STATUS_LABELS: Record<CareStatus, string> = {
  PROPOSE: "Proposé",
  EN_COURS: "En cours",
  TERMINE: "Terminé",
  ARRETE: "Arrêté",
};

export const REVIEW_KIND_LABELS: Record<ReviewKind, string> = {
  INITIAL: "Bilan initial (hôpital de jour)",
  SUIVI: "Bilan de suivi",
  FINAL: "Bilan final",
};

export const REVIEW_KIND_SHORT: Record<ReviewKind, string> = {
  INITIAL: "Initial",
  SUIVI: "Suivi",
  FINAL: "Final",
};
