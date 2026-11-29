import { NextRequest, NextResponse } from "next/server";
import { RobleAuthFailure } from "@/lib/roble/auth";
import { verifiedSession } from "@/lib/roble/dev-write";
import { uploadOwnedProjectFile } from "@/lib/roble/project-file-upload";
import { ProjectWriteFailure } from "@/lib/roble/project-write";

const headers = { "Cache-Control": "no-store", Vary: "Cookie" };
const error = (message: string, status: number) => NextResponse.json({ error: message }, { status, headers });

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (process.env.NODE_ENV !== "development") return error("La subida está disponible solo en desarrollo.", 503);
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return error("Solicitud no permitida.", 403);
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data")) return error("Selecciona un archivo válido.", 400);
  if (Number(request.headers.get("content-length")) > 11 * 1024 * 1024) return error("El archivo supera el tamaño permitido.", 413);
  try {
    const { id } = await params;
    const session = await verifiedSession(request);
    const form = await request.formData();
    const file = form.get("file"), kind = form.get("kind");
    if (!(file instanceof File) || (kind !== "image" && kind !== "document")) return error("Selecciona un archivo válido.", 400);
    const result = await uploadOwnedProjectFile(session.config, session.token, session.identity, id, file, kind);
    return NextResponse.json(result, { status: 201, headers });
  } catch (cause) {
    if (cause instanceof ProjectWriteFailure) return error(cause.message, cause.status);
    if (cause instanceof RobleAuthFailure && cause.status === 401) return error("Tu sesión terminó. Inicia sesión de nuevo.", 401);
    return error("No pudimos subir el archivo. Revisa el proyecto antes de reintentar.", 503);
  }
}
