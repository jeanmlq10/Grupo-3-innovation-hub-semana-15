import { NextRequest, NextResponse } from "next/server";
import { RobleAuthFailure } from "@/lib/roble/auth";
import { verifiedSession } from "@/lib/roble/dev-write";
import { removeOwnedProjectDocument } from "@/lib/roble/project-file-upload";
import { ProjectWriteFailure } from "@/lib/roble/project-write";

const headers = { "Cache-Control": "no-store", Vary: "Cookie" };
const error = (message: string, status: number) => NextResponse.json({ error: message }, { status, headers });

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string; attachmentId: string }> }) {
  if (process.env.NODE_ENV !== "development") return error("La eliminación está disponible solo en desarrollo.", 503);
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return error("Solicitud no permitida.", 403);
  try {
    const { id, attachmentId } = await params;
    const session = await verifiedSession(request);
    await removeOwnedProjectDocument(session.config, session.token, session.identity, id, attachmentId);
    return NextResponse.json({ deleted: true }, { headers });
  } catch (cause) {
    if (cause instanceof ProjectWriteFailure) return error(cause.message, cause.status);
    if (cause instanceof RobleAuthFailure && cause.status === 401) return error("Tu sesión terminó. Inicia sesión de nuevo.", 401);
    return error("No pudimos eliminar el documento. Revisa el proyecto antes de reintentar.", 503);
  }
}
