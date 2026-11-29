"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import type { ProjectFiles } from "@/lib/roble/project-files";

export function RobleProjectThumbnail({ projectId, hasImage }: { projectId: string; hasImage: boolean }) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!hasImage) return;
    let active = true;
    const load = async () => {
      try {
        const response = await fetch(`/api/projects/explore/${encodeURIComponent(projectId)}/files?coverOnly=1`, {
          credentials: "same-origin", cache: "no-store",
        });
        if (!response.ok) throw new Error("No se pudo cargar la imagen.");
        const body: { files: ProjectFiles } = await response.json();
        if (active) { setImageUrl(body.files.imageUrl); setFailed(false); }
      } catch { if (active) setFailed(true); }
    };
    void load();
    // La portada local vuelve a consultar Roble cuando se renueva el enlace firmado.
    const timer = window.setInterval(() => { void load(); }, 4 * 60 * 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, [projectId, hasImage]);

  return <span className="project-icon">
    {hasImage && imageUrl && !failed ? (
      // Las URL directas antiguas y la ruta local se muestran sin el optimizador de Next.
      // eslint-disable-next-line @next/next/no-img-element
      <img className="project-icon-image" src={imageUrl} alt="" onError={() => setFailed(true)} />
    ) : <Icon name="leaf" size={23} />}
  </span>;
}
