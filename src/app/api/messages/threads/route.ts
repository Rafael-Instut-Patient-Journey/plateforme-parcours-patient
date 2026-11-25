import { NextResponse } from "next/server";
import { noStore, withApiUser } from "@/lib/api";
import { listThreads } from "@/modules/messages/service";

export const dynamic = "force-dynamic";

/** The staff inbox, polled so that a patient's message shows up without reloading. */
export async function GET() {
  return withApiUser("messages:staff", async (user) =>
    NextResponse.json({ threads: await listThreads(user) }, noStore),
  );
}
