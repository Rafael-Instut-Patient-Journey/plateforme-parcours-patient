import "server-only";
import { dayRange } from "@/lib/dates";
import { listVisitsForDay } from "@/modules/appointments/service";
import type { CurrentUser } from "@/modules/auth/types";
import { buildWaitingRoomView } from "./build-view";
import type { WaitingRoomView } from "./types";

/** Live waiting room for today (staff only; permission checked by the appointments module). */
export async function getWaitingRoom(
  user: CurrentUser,
  now: Date = new Date(),
): Promise<WaitingRoomView> {
  const visits = await listVisitsForDay(user, dayRange(null, now));
  return buildWaitingRoomView(visits, user, now);
}
