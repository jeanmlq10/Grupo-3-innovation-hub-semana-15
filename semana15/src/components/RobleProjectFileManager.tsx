"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/Icon";

export function RobleProjectFileManager({ projectId, onUploaded }: { projectId: string; onUploaded: () => void }) {
  const imageInput = useRef<HTMLInputElement>(null);
  const documentInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"image" | "document" | "">("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const upload = async (file: File | undefined, kind: "image" | "document") => {
    if (!file || busy) return;
    setBusy(kind); setError(""); setMessage("");
    try {
      const form = new FormData();
      form.set("kind", kind); form.set("file", file);
      const response = await fetch(`/api/projects/mine/${encodeURIComponent(projectId)}/files`, {
        method: "POST", credentials: "same-origin", body: form,
      });
      const result: { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error || "No se pudo subir el archivo.");
      setMessage(kind === "image" ? "Portada guardada en Roble." : "Documento guardado en Roble.");
      onUploaded();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo subir el archivo."); }
    finally { setBusy(""); if (imageInput.current) imageInput.current.value = ""; if (documentInput.current) documentInput.current.value = ""; }
  };

  return <section className="surface-panel project-file-manager"><h2>Archivos del proyecto</h2>
    <p>La portada puede pesar hasta 5 MB. Puedes adjuntar hasta 3 documentos de 10 MB cada uno.</p>
    <div className="project-file-actions">
      <label className="outline-action"><Icon name="plus" size={16} />{busy === "image" ? "Subiendo portada…" : "Subir portada"}<input ref={imageInput} type="file" accept=".jpg,.jpeg,.png,.webp,.heic" disabled={!!busy} onChange={event => { void upload(event.target.files?.[0], "image"); }} /></label>
      <label className="outline-action"><Icon name="plus" size={16} />{busy === "document" ? "Subiendo documento…" : "Adjuntar documento"}<input ref={documentInput} type="file" accept=".pdf,.doc,.docx,.odt,.rtf,.txt,.ppt,.pptx" disabled={!!busy} onChange={event => { void upload(event.target.files?.[0], "document"); }} /></label>
    </div>
    {message && <p role="status" className="preview-note">{message}</p>}
    {error && <p role="alert" className="wizard-error">{error}</p>}
  </section>;
}
