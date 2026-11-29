import assert from "node:assert/strict";
import test from "node:test";
import { removeOwnedProjectDocument, uploadOwnedProjectFile, validateProjectFile } from "../src/lib/roble/project-file-upload.ts";
import { ProjectWriteFailure } from "../src/lib/roble/project-write.ts";

const config = { baseUrl: "https://roble.example", contractId: "contract" };
const identity = { userId: "user-a", email: "a@example.com", name: "Persona A" };
const file = new File(["demo"], "plan.pdf", { type: "application/pdf" });

test("document upload checks ownership and creates Roble metadata only after bucket confirmation", async () => {
  const original = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = async (url, init) => {
    const parsed = new URL(String(url));
    const method = init?.method ?? "GET";
    calls.push(`${method} ${parsed.pathname}`);
    if (method === "GET" && parsed.searchParams.get("tableName") === "projects") return Response.json([{ _id: "project-a", _owner: "user-a", name: "Proyecto" }]);
    if (method === "GET") return Response.json([]);
    if (parsed.pathname.endsWith("/storage/objects") && method === "POST") return Response.json({ fileId: "file-a", uploadUrl: "https://bucket.r2.cloudflarestorage.com/upload" });
    if (parsed.hostname === "bucket.r2.cloudflarestorage.com") return new Response(null, { status: 200 });
    if (parsed.pathname.endsWith("/complete")) return Response.json({ ok: true });
    if (parsed.pathname.endsWith("/insert-one")) return Response.json({ _id: "attachment-a" });
    return Response.json({ ok: true });
  };
  try {
    assert.deepEqual(await uploadOwnedProjectFile(config, "token", identity, "project-a", file, "document"), { fileId: "file-a", attachmentId: "attachment-a" });
    assert.deepEqual(calls.map(value => value.split(" ")[0]), ["GET", "GET", "POST", "PUT", "POST", "POST"]);
    assert.ok(calls.at(-1)?.endsWith("/insert-one"));
  } finally { globalThis.fetch = original; }
});

test("foreign project is denied before Roble storage is contacted", async () => {
  const original = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = async (url) => { calls.push(String(url)); return Response.json([{ _id: "project-a", _owner: "user-b" }]); };
  try {
    await assert.rejects(() => uploadOwnedProjectFile(config, "token", identity, "project-a", file, "document"),
      (error: unknown) => error instanceof ProjectWriteFailure && error.status === 404);
    assert.equal(calls.length, 1);
  } finally { globalThis.fetch = original; }
});

test("invalid files are rejected before reading project data", () => {
  assert.throws(() => validateProjectFile(new File(["data"], "script.html"), "document"), ProjectWriteFailure);
  assert.throws(() => validateProjectFile(new File([], "empty.pdf"), "document"), ProjectWriteFailure);
  assert.throws(() => validateProjectFile(new File(["data"], "cover.svg"), "image"), ProjectWriteFailure);
});

test("an untrusted signed upload host is rejected before sending bytes", async () => {
  const original = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = async (url, init) => {
    const parsed = new URL(String(url)); calls.push(`${init?.method ?? "GET"} ${parsed.hostname}`);
    if ((init?.method ?? "GET") === "GET") return Response.json([{ _id: "project-a", _owner: "user-a", name: "Proyecto" }]);
    return Response.json({ fileId: "file-a", uploadUrl: "https://evil.example/upload" });
  };
  try {
    await assert.rejects(() => uploadOwnedProjectFile(config, "token", identity, "project-a", new File(["data"], "cover.png"), "image"),
      (error: unknown) => error instanceof ProjectWriteFailure && error.status === 502);
    assert.deepEqual(calls.map(value => value.split(" ")[0]), ["GET", "POST", "DELETE"]);
  } finally { globalThis.fetch = original; }
});


test("cover upload links imageFileId to the existing project after confirmation", async () => {
  const original = globalThis.fetch;
  const calls: { method: string; pathname: string; body?: Record<string, unknown> }[] = [];
  globalThis.fetch = async (url, init) => {
    const parsed = new URL(String(url));
    const method = init?.method ?? "GET";
    const body = typeof init?.body === "string" ? JSON.parse(init.body) as Record<string, unknown> : undefined;
    calls.push({ method, pathname: parsed.pathname, body });
    if (method === "GET") return Response.json([{ _id: "project-a", _owner: "user-a", name: "Proyecto" }]);
    if (parsed.pathname.endsWith("/storage/objects")) return Response.json({ fileId: "image-a", uploadUrl: "https://bucket.r2.cloudflarestorage.com/upload" });
    if (parsed.hostname === "bucket.r2.cloudflarestorage.com") return new Response(null, { status: 200 });
    return Response.json({ updated: 1 });
  };
  try {
    const result = await uploadOwnedProjectFile(config, "token", identity, "project-a", new File(["image"], "cover.png"), "image");
    assert.deepEqual(result, { fileId: "image-a" });
    assert.deepEqual(calls.map(item => item.method), ["GET", "POST", "PUT", "POST", "PUT"]);
    assert.equal((calls.at(-1)?.body?.updates as Record<string, unknown>).imageFileId, "image-a");
  } finally { globalThis.fetch = original; }
});

test("a fourth document is refused before requesting a signed URL", async () => {
  const original = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = async (url) => {
    const parsed = new URL(String(url)); calls.push(parsed.pathname);
    if (parsed.searchParams.get("tableName") === "projects") return Response.json([{ _id: "project-a", _owner: "user-a", name: "Proyecto" }]);
    return Response.json([1, 2, 3].map(n => ({ _id: `attachment-${n}`, projectId: "project-a", kind: "document", fileName: `doc-${n}.pdf` })));
  };
  try {
    await assert.rejects(() => uploadOwnedProjectFile(config, "token", identity, "project-a", file, "document"),
      (error: unknown) => error instanceof ProjectWriteFailure && error.status === 400);
    assert.equal(calls.length, 2);
  } finally { globalThis.fetch = original; }
});

test("document removal checks ownership before deleting the object and metadata", async () => {
  const original = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = async (url, init) => {
    const parsed = new URL(String(url));
    const method = init?.method ?? "GET";
    calls.push(`${method} ${parsed.pathname}`);
    if (method === "GET" && parsed.searchParams.get("tableName") === "projects") return Response.json([{ _id: "project-a", _owner: "user-a" }]);
    if (method === "GET") return Response.json([{ _id: "attachment-a", _owner: "user-a", projectId: "project-a", kind: "document", fileId: "file-a" }]);
    if (method === "DELETE" && parsed.pathname.includes("/storage/objects/")) return new Response(null, { status: 204 });
    return Response.json({ deleted: 1 });
  };
  try {
    await removeOwnedProjectDocument(config, "token", identity, "project-a", "attachment-a");
    assert.deepEqual(calls.map(value => value.split(" ")[0]), ["GET", "GET", "DELETE", "DELETE"]);
    assert.ok(calls.at(-1)?.endsWith("/delete"));
  } finally { globalThis.fetch = original; }
});

test("foreign document cannot be removed by the project owner", async () => {
  const original = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = async (url) => {
    const parsed = new URL(String(url)); calls.push(parsed.pathname);
    if (parsed.searchParams.get("tableName") === "projects") return Response.json([{ _id: "project-a", _owner: "user-a" }]);
    return Response.json([{ _id: "attachment-a", _owner: "user-b", projectId: "project-a", kind: "document", fileId: "file-a" }]);
  };
  try {
    await assert.rejects(() => removeOwnedProjectDocument(config, "token", identity, "project-a", "attachment-a"),
      (error: unknown) => error instanceof ProjectWriteFailure && error.status === 404);
    assert.equal(calls.length, 2);
  } finally { globalThis.fetch = original; }
});
