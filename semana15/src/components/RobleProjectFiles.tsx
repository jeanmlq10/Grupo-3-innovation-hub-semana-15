"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import type { ProjectFiles } from "@/lib/roble/project-files";

export function RobleProjectFiles({ projectId, section = "cover", refreshKey = 0, canManage = false, onRemoved }: { projectId: string; section?: "cover" | "documents"; refreshKey?: number; canManage?: boolean; onRemoved?: () => void }) {
  const [files, setFiles] = useState<ProjectFiles | null>(null);
  const [linkVersion, setLinkVersion] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [removingId, setRemovingId] = useState("");
  const [removeError, setRemoveError] = useState("");
  useEffect(() => {
    let active = true;
    fetch(`/api/projects/explore/${encodeURIComponent(projectId)}/files`, { credentials: "same-origin", cache: "no-store" })
      .then(async response => { if (!response.ok) throw new Error("No se pudieron cargar los archivos."); const body: { files: ProjectFiles } = await response.json(); if (active) { setFiles(body.files); setLoadError(false); setImageError(false); } })
      .catch(() => { if (active) setLoadError(true); });
    // Los enlaces firmados duran unos minutos; se piden de nuevo antes de caducar.
    const timer = window.setTimeout(() => setLinkVersion(value => value + 1), 4 * 60 * 1000);
    return () => { active = false; window.clearTimeout(timer); };
  }, [projectId, refreshKey, linkVersion]);

  const removeDocument = async (id: string) => {
    if (removingId || !window.confirm("¿Eliminar este documento del proyecto?")) return;
    setRemovingId(id); setRemoveError("");
    try {
      const response = await fetch(`/api/projects/mine/${encodeURIComponent(projectId)}/files/${encodeURIComponent(id)}`, { method: "DELETE", credentials: "same-origin" });
      const body: { error?: string } = await response.json();
      if (!response.ok) throw new Error(body.error || "No se pudo eliminar el documento.");
      setFiles(current => current ? { ...current, documents: current.documents.filter(item => item.id !== id) } : current);
      onRemoved?.();
    } catch (cause) { setRemoveError(cause instanceof Error ? cause.message : "No se pudo eliminar el documento."); }
    finally { setRemovingId(""); }
  };

  if (section === "documents") return loadError ? <section className="surface-panel project-documents"><h2>Documentos del proyecto</h2><p role="alert">No se pudieron consultar los archivos en Roble.</p><button type="button" className="outline-action" onClick={() => setLinkVersion(value => value + 1)}>Reintentar</button></section> : files?.documentsVisible ? <section className="surface-panel project-documents"><h2>Documentos del proyecto</h2>{!files.documentsAvailable ? <p>Los documentos no están disponibles en Roble en este momento.</p> : files.documents.length === 0 ? <p>Todavía no hay documentos adjuntos.</p> : <ul>{files.documents.map(file => <li key={file.id}><a href={file.downloadUrl} target="_blank" rel="noopener noreferrer">{file.name}</a>{file.sizeBytes != null && <small> · {(file.sizeBytes / 1024).toFixed(0)} KB</small>}{canManage && file.canRemove && <button type="button" className="profile-link" disabled={!!removingId} onClick={() => { void removeDocument(file.id); }}>{removingId === file.id ? "Eliminando…" : "Eliminar"}</button>}</li>)}</ul>}{removeError && <p role="alert" className="wizard-error">{removeError}</p>}</section> : null;

  return <div className="project-hero">{files?.imageUrl && !imageError && !loadError ? (
      // Las portadas de R2 se sirven desde una ruta local; las URL directas antiguas siguen funcionando.
      // eslint-disable-next-line @next/next/no-img-element
      <img className="project-cover-image" src={files.imageUrl} alt="Portada del proyecto" onError={() => setImageError(true)} />
    ) : <span className="project-hero-symbol"><Icon name="leaf" size={56} /></span>}{(loadError || imageError) && <button type="button" className="outline-action project-cover-retry" onClick={() => setLinkVersion(value => value + 1)}>Actualizar portada</button>}</div>;
}
