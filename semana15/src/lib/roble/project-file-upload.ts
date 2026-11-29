import type { RobleAuthConfig, RobleIdentity } from "./auth.ts";
import { readRobleRows } from "./own-projects.ts";
import { ProjectWriteFailure, writeRobleRow } from "./project-write.ts";

type Row = Record<string, unknown>;
const text = (value: unknown): string => typeof value === "string" ? value.trim() : "";
const record = (value: unknown): Row | null => value && typeof value === "object" && !Array.isArray(value) ? value as Row : null;
const imageTypes: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic" };
const documentTypes: Record<string, string> = {
  pdf: "application/pdf", doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  odt: "application/vnd.oasis.opendocument.text", rtf: "application/rtf", txt: "text/plain", ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};
const folders = { image: "proyectos/imagenes", document: "proyectos/documentos" } as const;
export type ProjectUploadKind = keyof typeof folders;

export function validateProjectFile(file: File, kind: ProjectUploadKind): { name: string; mimeType: string } {
  const name = file.name.trim();
  const extension = name.split(".").at(-1)?.toLowerCase() ?? "";
  const mimeType = (kind === "image" ? imageTypes : documentTypes)[extension];
  const max = kind === "image" ? 5 * 1024 * 1024 : 10 * 1024 * 1024;
  if (!name || name.length > 120 || /[\/\\\x00-\x1f]/.test(name) || !mimeType || file.size === 0 || file.size > max) {
    throw new ProjectWriteFailure(400, kind === "image" ? "La portada debe ser JPG, PNG, WEBP o HEIC y pesar hasta 5 MB." : "Adjunta un PDF, documento, texto o presentación de hasta 10 MB.");
  }
  return { name, mimeType };
}

function storageUrl(config: RobleAuthConfig, path: string): URL {
  return new URL(`/database/${encodeURIComponent(config.contractId)}/storage/${path}`, config.baseUrl);
}

async function storageRequest(config: RobleAuthConfig, token: string, method: "POST" | "DELETE", path: string, body?: Row): Promise<Row> {
  let response: Response;
  try {
    response = await fetch(storageUrl(config, path), { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined, cache: "no-store", signal: AbortSignal.timeout(30_000) });
  } catch { throw new ProjectWriteFailure(503, "No pudimos conectar con el almacenamiento de Roble."); }
  if (response.status === 401) throw new ProjectWriteFailure(401, "Tu sesión terminó. Inicia sesión de nuevo.");
  if (response.status === 403) throw new ProjectWriteFailure(403, "Tu cuenta no puede guardar archivos en Roble.");
  if (method === "DELETE" && response.status === 404) return {};
  if (!response.ok) throw new ProjectWriteFailure(503, "Roble no pudo guardar el archivo.");
  return record(await response.json().catch(() => null)) ?? {};
}

function safeUploadUrl(value: unknown, config: RobleAuthConfig): string {
  if (typeof value !== "string") throw new ProjectWriteFailure(502, "Roble no entregó una URL de subida válida.");
  let url: URL;
  try { url = new URL(value); } catch { throw new ProjectWriteFailure(502, "Roble no entregó una URL de subida válida."); }
  const robleHost = new URL(config.baseUrl).hostname;
  const configuredHost = process.env.ROBLE_STORAGE_UPLOAD_HOST?.toLowerCase();
  const allowed = url.hostname === robleHost || url.hostname.endsWith(".r2.cloudflarestorage.com") || url.hostname.endsWith(".cloudflarestorage.com") || (configuredHost && url.hostname === configuredHost);
  if (url.protocol !== "https:" || !allowed || url.username || url.password) throw new ProjectWriteFailure(502, "La URL de subida de Roble usa un servidor no autorizado.");
  return url.toString();
}

async function uploadObject(config: RobleAuthConfig, token: string, file: File, kind: ProjectUploadKind, name: string, mimeType: string): Promise<string> {
  const initialized = await storageRequest(config, token, "POST", "objects", { fileName: name, mimeType, sizeBytes: file.size, folder: folders[kind] });
  const fileId = text(initialized.fileId);
  if (!fileId || fileId.length > 200) throw new ProjectWriteFailure(502, "Roble no confirmó el identificador del archivo.");
  try {
    const url = safeUploadUrl(initialized.uploadUrl, config);
    let put: Response;
    try { put = await fetch(url, { method: "PUT", headers: { "Content-Type": mimeType }, body: file, signal: AbortSignal.timeout(60_000) }); }
    catch { throw new ProjectWriteFailure(503, "No pudimos subir el archivo. Reinténtalo más tarde."); }
    if (!put.ok) throw new ProjectWriteFailure(503, "El almacenamiento rechazó el archivo.");
    await storageRequest(config, token, "POST", `objects/${encodeURIComponent(fileId)}/complete`);
    return fileId;
  } catch (cause) {
    await storageRequest(config, token, "DELETE", `objects/${encodeURIComponent(fileId)}`).catch(() => {});
    throw cause;
  }
}

export async function uploadOwnedProjectFile(config: RobleAuthConfig, token: string, identity: RobleIdentity, projectId: string, file: File, kind: ProjectUploadKind): Promise<{ fileId: string; attachmentId?: string }> {
  if (!projectId || projectId.length > 100 || !identity.userId) throw new ProjectWriteFailure(404, "Proyecto no disponible.");
  const { name, mimeType } = validateProjectFile(file, kind);
  const projects = await readRobleRows(config, token, "projects", { _id: projectId, _owner: identity.userId });
  const project = projects.map(record).find(row => row && text(row._id) === projectId && text(row._owner) === identity.userId && !text(row.deletedAt));
  if (!project) throw new ProjectWriteFailure(404, "Proyecto no disponible o no pertenece a tu cuenta.");
  if (kind === "document") {
    const existing = await readRobleRows(config, token, "project_attachments", { projectId });
    const documents = existing.map(record).filter(row => row && text(row.projectId) === projectId && text(row.kind) === "document");
    if (documents.length >= 3) throw new ProjectWriteFailure(400, "Puedes adjuntar hasta 3 documentos.");
    if (documents.some(row => text(row?.fileName) === name && Number(row?.sizeBytes) === file.size)) throw new ProjectWriteFailure(400, "Ese documento ya está adjunto.");
  }
  const fileId = await uploadObject(config, token, file, kind, name, mimeType);
  try {
    if (kind === "image") {
      await writeRobleRow(config, token, "PUT", "update", { tableName: "projects", idColumn: "_id", idValue: projectId, updates: { imageFileId: fileId } });
      return { fileId };
    }
    const created = await writeRobleRow(config, token, "POST", "insert-one", { tableName: "project_attachments", record: {
      projectId, fileId, fileName: name, extension: name.split(".").at(-1)?.toLowerCase() ?? "", mimeType,
      sizeBytes: file.size, folder: folders.document, kind: "document", createdAt: new Date().toISOString(),
    } });
    return { fileId, attachmentId: text(created._id) };
  } catch (cause) {
    await storageRequest(config, token, "DELETE", `objects/${encodeURIComponent(fileId)}`).catch(() => {});
    throw cause;
  }
}


export async function removeOwnedProjectDocument(config: RobleAuthConfig, token: string, identity: RobleIdentity, projectId: string, attachmentId: string): Promise<void> {
  if (!projectId || projectId.length > 100 || !attachmentId || attachmentId.length > 100 || !identity.userId) throw new ProjectWriteFailure(404, "Documento no disponible.");
  const projects = await readRobleRows(config, token, "projects", { _id: projectId, _owner: identity.userId });
  const mine = projects.some(value => { const project = record(value); return project && text(project._id) === projectId && text(project._owner) === identity.userId && !text(project.deletedAt); });
  if (!mine) throw new ProjectWriteFailure(404, "Proyecto no disponible o no pertenece a tu cuenta.");
  const attachments = await readRobleRows(config, token, "project_attachments", { _id: attachmentId, projectId });
  const attachment = attachments.map(record).find(row => row && text(row._id) === attachmentId && text(row.projectId) === projectId && text(row._owner) === identity.userId && text(row.kind) === "document");
  if (!attachment) throw new ProjectWriteFailure(404, "Documento no disponible o no pertenece a tu cuenta.");
  const fileId = text(attachment.fileId);
  if (fileId) await storageRequest(config, token, "DELETE", `objects/${encodeURIComponent(fileId)}`);
  await writeRobleRow(config, token, "DELETE", "delete", { tableName: "project_attachments", idColumn: "_id", idValue: attachmentId });
}
