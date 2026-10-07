import { NextResponse } from "next/server";
import { noStore, withApiUser } from "@/lib/api";
import { getWaitingRoom } from "@/modules/waiting-room/service";

export const dynamic = "force-dynamic";

/** Polled every few seconds by the waiting-room boards (secretariat and doctors). */
export async function GET() {
  return withApiUser("waiting-room:read", async (user) =>
    NextResponse.json(await getWaitingRoom(user), noStore),
  );
}
