import { NextRequest } from "next/server";
import { devRobleRead } from "@/lib/roble/dev-read";
import { isRobleStorageUrl, readProjectFiles } from "@/lib/roble/project-files";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return devRobleRead(request, async (config, token, userId) => {
    const files = await readProjectFiles(config, token, userId, id, request.nextUrl.searchParams.get("coverOnly") === "1");
    // El navegador carga las portadas de R2 desde nuestro origen para evitar
    // bloqueos del enlace firmado y no exponerlo en el HTML.
    return files ? { files: { ...files, imageUrl: files.imageUrl && isRobleStorageUrl(files.imageUrl)
      ? `/api/projects/explore/${encodeURIComponent(id)}/cover` : files.imageUrl } } : null;
  }, "Proyecto no disponible.");
}
