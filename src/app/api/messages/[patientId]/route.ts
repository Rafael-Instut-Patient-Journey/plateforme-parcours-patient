import { NextResponse } from "next/server";
import { noStore, withApiUser } from "@/lib/api";
import { NotFoundError } from "@/lib/errors";
import { getThread } from "@/modules/messages/service";

export const dynamic = "force-dynamic";

/** A patient's thread for the care team and the coordination (polled). */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ patientId: string }> },
) {
  const { patientId } = await params;
  return withApiUser("messages:staff", async (user) => {
    try {
      return NextResponse.json({ messages: await getThread(user, patientId) }, noStore);
    } catch (error) {
      if (error instanceof NotFoundError) {
        return NextResponse.json({ error: "Patient introuvable" }, { status: 404 });
      }
      throw error;
    }
  });
}
