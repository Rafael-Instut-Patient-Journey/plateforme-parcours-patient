import { NextResponse, type NextRequest } from "next/server";
import { noStore, withApiUser } from "@/lib/api";
import { dayRange } from "@/lib/dates";
import { toAgendaItem } from "@/modules/appointments/agenda";
import { listDayAppointments } from "@/modules/appointments/service";

export const dynamic = "force-dynamic";

/** Day agenda, polled by the reception screen. Doctors only get their own visits. */
export async function GET(request: NextRequest) {
  return withApiUser("appointments:read", async (user) => {
    const params = request.nextUrl.searchParams;
    const items = await listDayAppointments(user, dayRange(params.get("date")), {
      doctorId: params.get("doctorId") || undefined,
    });
    return NextResponse.json({ items: items.map(toAgendaItem) }, noStore);
  });
}
