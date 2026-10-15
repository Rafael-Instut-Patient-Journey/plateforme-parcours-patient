const OPEN_STATUSES = new Set(["SCHEDULED", "ARRIVED", "IN_CONSULTATION"]);

function startOfToday(now: Date) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Upcoming visits (still open, from today on, soonest first) and the rest
 * (history, in the order given).
 */
export function splitAppointments<T extends { status: string; startsAt: Date }>(
  appointments: T[],
  now = new Date(),
) {
  const upcoming = appointments
    .filter((a) => OPEN_STATUSES.has(a.status) && a.startsAt >= startOfToday(now))
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const past = appointments.filter((a) => !upcoming.includes(a));
  return { upcoming, past };
}
