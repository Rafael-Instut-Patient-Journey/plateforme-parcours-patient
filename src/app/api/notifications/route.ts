import { NextResponse } from "next/server";
import { noStore } from "@/lib/api";
import { getCurrentUser } from "@/modules/auth/session";
import { listNotifications } from "@/modules/notifications/service";

export const dynamic = "force-dynamic";

/** The notification bell of every space (computed, polled). */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentification requise" }, { status: 401 });
  return NextResponse.json({ items: await listNotifications(user) }, noStore);
}
