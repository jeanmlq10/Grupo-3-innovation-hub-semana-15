import { NextRequest, NextResponse } from "next/server";
import { devRobleRead } from "@/lib/roble/dev-read";
import { isRobleStorageUrl, readProjectFiles } from "@/lib/roble/project-files";

const noStore = { "Cache-Control": "private, no-store", Vary: "Cookie" };
const imageTypes = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"]);

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await devRobleRead(request, async (config, token, userId) => {
    const files = await readProjectFiles(config, token, userId, id, true);
    return files?.imageUrl && isRobleStorageUrl(files.imageUrl) ? { url: files.imageUrl } : null;
  }, "Portada no disponible.");
  if (!result.ok) return result;

  const { url } = await result.json() as { url: string };
  try {
    // La URL proviene del endpoint firmado de Roble y se restringe a su bucket R2.
    const image = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15_000) });
    const type = image.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    const size = Number(image.headers.get("content-length"));
    if (!image.ok || !type || !imageTypes.has(type) || (Number.isFinite(size) && size > 20_000_000)) {
      await image.body?.cancel();
      return NextResponse.json({ error: "Portada no disponible." }, { status: 502, headers: noStore });
    }
    return new Response(image.body, { headers: { ...noStore, "Content-Type": type, "X-Content-Type-Options": "nosniff" } });
  } catch {
    return NextResponse.json({ error: "No pudimos cargar la portada." }, { status: 503, headers: noStore });
  }
}
