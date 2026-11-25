/**
 * Values the meeting of 19/11 left « à confirmer » (PLAN.md §14.4). They live
 * here so that the Institute's answers can be applied in one place.
 */
export const PATHWAY_CONFIG = {
  /** Follow-up with the coordinator every 2 to 3 months. */
  reviewIntervalDays: 75,
  /** The final review is expected about 6 months after the start (6 to 8). */
  finalReviewAfterMonths: 6,
  /** A review is "due" this many days before its date. */
  reviewDueSoonDays: 14,
  /** Day-hospital sessions: Monday, Wednesday and Friday mornings (0 = Sunday). */
  hdjWeekdays: [1, 3, 5] as readonly number[],
  hdjStartTime: "08:30",
  hdjCapacity: 4,
  hdjLocation: "Hôpital franco-britannique",
  /** « Perdu de vue » signals (threshold and decision-maker to confirm). */
  lostConsecutiveNoShows: 2,
  lostFailedAttempts: 3,
  lostDaysWithoutVisit: 60,
  /** Weekly multidisciplinary meeting (RCT): Thursday at lunchtime (0 = Sunday). */
  rctWeekday: 4,
  rctTime: "12:30",
  /** A meeting stays « upcoming » until this long after its start. */
  rctDurationMinutes: 90,
} as const;
