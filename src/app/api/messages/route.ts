import { NextResponse } from "next/server";
import { noStore, withApiUser } from "@/lib/api";
import { getThread } from "@/modules/messages/service";

export const dynamic = "force-dynamic";

/** The patient's own thread, polled by the messaging screen. */
export async function GET() {
  return withApiUser("messages:patient", async (user) =>
    NextResponse.json({ messages: await getThread(user) }, noStore),
  );
}
