import type { Role } from "@/modules/auth/roles";
import { ROLE_HOME } from "@/modules/auth/roles";

export type NotificationKey =
  | "messages"
  | "absences"
  | "rct"
  | "reviews"
  | "referrals"
  | "lost"
  | "hdj"
  | "recalls"
  | "questionnaires";

export type NotificationItem = {
  key: NotificationKey;
  label: string;
  count: number;
  href: string;
  urgent: boolean;
};

const s = (n: number) => (n > 1 ? "s" : "");

const LABELS: Record<NotificationKey, (n: number) => string> = {
  messages: (n) => `${n} message${s(n)} non lu${s(n)}`,
  absences: (n) => `${n} absence${s(n)} à confirmer`,
  rct: (n) => `${n} patient${s(n)} à l'ordre du jour de la concertation`,
  reviews: (n) => `${n} bilan${s(n)} à prévoir`,
  referrals: (n) => `${n} demande${s(n)} d'entrée à traiter`,
  lost: (n) => `${n} alerte${s(n)} « perdu de vue »`,
  hdj: (n) => `${n} hôpita${n > 1 ? "ux" : "l"} de jour à planifier`,
  recalls: (n) => `${n} patient${s(n)} à rappeler en priorité haute`,
  questionnaires: (n) => `${n} questionnaire${s(n)} à remplir`,
};

/** Where each notification leads, relative to the space's home. */
const PATHS: Record<NotificationKey, string> = {
  messages: "/messages",
  absences: "",
  rct: "/concertation",
  reviews: "/parcours?vue=bilans",
  referrals: "/demandes",
  lost: "",
  hdj: "/hdj",
  recalls: "/rappels",
  questionnaires: "/questionnaires",
};

/** Display order: what needs an answer from the user first. */
const ORDER: NotificationKey[] = [
  "lost",
  "messages",
  "absences",
  "questionnaires",
  "recalls",
  "referrals",
  "hdj",
  "reviews",
  "rct",
];

const URGENT = new Set<NotificationKey>(["lost", "recalls", "absences"]);

/**
 * Computed notifications (nothing is stored): one line per non-zero counter,
 * in a fixed order, each leading to the screen where it is handled.
 */
export function buildNotifications(
  role: Role,
  counts: Partial<Record<NotificationKey, number>>,
): NotificationItem[] {
  return ORDER.flatMap((key) => {
    const count = counts[key] ?? 0;
    if (count <= 0) return [];
    return [
      {
        key,
        label: LABELS[key](count),
        count,
        href: `${ROLE_HOME[role]}${PATHS[key]}`,
        urgent: URGENT.has(key),
      },
    ];
  });
}
