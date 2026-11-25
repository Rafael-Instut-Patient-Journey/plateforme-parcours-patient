import { NextResponse } from "next/server";
import { withApiUser } from "@/lib/api";
import { NotFoundError } from "@/lib/errors";
import { contentDisposition } from "@/modules/documents/files";
import { openDocument } from "@/modules/documents/service";

export const dynamic = "force-dynamic";

/** Opens a document of the patient record (care team and coordination, audited). */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const download = new URL(request.url).searchParams.get("telecharger") === "1";
  return withApiUser("documents:read", async (user) => {
    try {
      const document = await openDocument(user, id);
      return new Response(new Uint8Array(document.data), {
        headers: {
          "Content-Type": document.mimeType,
          "Content-Disposition": contentDisposition(
            document.fileName,
            download ? "attachment" : "inline",
          ),
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch (error) {
      if (error instanceof NotFoundError) {
        return NextResponse.json({ error: "Document introuvable" }, { status: 404 });
      }
      throw error;
    }
  });
}
