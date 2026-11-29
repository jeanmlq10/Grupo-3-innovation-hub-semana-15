import assert from "node:assert/strict";
import test from "node:test";
import { parseProjectWrite, ProjectWriteFailure, saveRobleProject } from "../src/lib/roble/project-write.ts";

const config = { baseUrl: "https://roble.example", contractId: "contract" };
const identity = { userId: "user-a", email: "a@example.com", name: "Persona A" };
const input = parseProjectWrite({ name: "  Proyecto web  ", description: "Descripción", categories: ["Tecnología"],
  audience: "Toda la comunidad", duration: "Meses", teamRoles: { "Diseñador/a": 1 }, teamDeadline: "2026-12-01",
  tasks: [{ id: "new-task-1", title: "Diseñar", description: "Pantallas", requiredCount: 2, deadline: "" }], publish: true });

test("validates project input and never trusts an owner supplied by the browser", () => {
  assert.equal(input.name, "Proyecto web");
  assert.throws(() => parseProjectWrite({ ...input, name: "" }), ProjectWriteFailure);
  assert.throws(() => parseProjectWrite({ ...input, tasks: [{ ...input.tasks[0], requiredCount: -1 }] }), ProjectWriteFailure);
  assert.throws(() => parseProjectWrite({ ...input, description: "" }), ProjectWriteFailure);
});

test("creates as draft, creates tasks, then publishes under verified session", async () => {
  const original = globalThis.fetch;
  const writes: { endpoint: string; body: Record<string, unknown> }[] = [];
  globalThis.fetch = async (url, init) => {
    const endpoint = new URL(String(url)).pathname.split("/").at(-1)!;
    assert.equal(new Headers(init?.headers).get("Authorization"), "Bearer token");
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    writes.push({ endpoint, body });
    if (endpoint === "insert-one") return Response.json({ _id: body.tableName === "projects" ? "project-a" : "task-a" });
    return Response.json({ updated: 1 });
  };
  try {
    assert.equal(await saveRobleProject(config, "token", identity, input), "project-a");
    assert.deepEqual(writes.map(write => write.endpoint), ["insert-one", "insert-one", "update"]);
    const first = writes[0].body.record as Record<string, unknown>;
    assert.equal(first.createdBy, "user-a");
    assert.equal(first._owner, undefined);
    assert.equal(first.isDraft, true);
    assert.equal((writes[1].body.record as Record<string, unknown>).projectId, "project-a");
    assert.equal((writes[2].body.updates as Record<string, unknown>).isDraft, false);
  } finally { globalThis.fetch = original; }
});

test("foreign project is rejected before any write even when Roble returns it", async () => {
  const original = globalThis.fetch;
  const methods: string[] = [];
  globalThis.fetch = async (_url, init) => {
    methods.push(init?.method ?? "GET");
    return Response.json([{ _id: "foreign", _owner: "user-b", name: "Privado" }]);
  };
  try {
    await assert.rejects(() => saveRobleProject(config, "token", identity, input, "foreign"),
      (error: unknown) => error instanceof ProjectWriteFailure && error.status === 404);
    assert.deepEqual(methods, ["GET"]);
  } finally { globalThis.fetch = original; }
});

test("editing preserves accepted counts and reports partial write with project id", async () => {
  const original = globalThis.fetch;
  const project = { _id: "project-a", _owner: "user-a", name: "Anterior", acceptedRoleCounts: JSON.stringify({ "Diseñador/a": 1 }), acceptedMembersCount: 1, isDraft: true };
  const task = { _id: "task-a", _owner: "user-a", projectId: "project-a", title: "Diseñar", requiredCount: 2, acceptedCount: 1, status: "in_progress" };
  const writes: Record<string, unknown>[] = [];
  globalThis.fetch = async (url, init) => {
    if ((init?.method ?? "GET") === "GET") return Response.json(new URL(String(url)).searchParams.get("tableName") === "projects" ? [project] : [task]);
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    writes.push(body);
    if (body.tableName === "projects") return new Response("error", { status: 503 });
    return Response.json({ updated: 1 });
  };
  try {
    const edited = { ...input, tasks: [{ ...input.tasks[0], id: "task-a" }] };
    await assert.rejects(() => saveRobleProject(config, "token", identity, edited, "project-a"),
      (error: unknown) => error instanceof ProjectWriteFailure && error.projectId === "project-a");
    assert.equal((writes[0].updates as Record<string, unknown>).acceptedCount, undefined);
    assert.deepEqual((writes[1].updates as Record<string, unknown>).acceptedRoleCounts, { "Diseñador/a": 1 });
    assert.equal((writes[1].updates as Record<string, unknown>).acceptedMembersCount, 1);
  } finally { globalThis.fetch = original; }
});


test("a team-only task never writes its content to the public table", async () => {
  const original = globalThis.fetch;
  const writes: { table: string; record?: Record<string, unknown>; updates?: Record<string, unknown> }[] = [];
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body)) as { tableName: string; record?: Record<string, unknown>; updates?: Record<string, unknown> };
    writes.push({ table: body.tableName, record: body.record, updates: body.updates });
    if (body.tableName === "projects") return Response.json({ _id: "project-a" });
    if (body.tableName === "project_tasks") return Response.json({ _id: "task-a" });
    return Response.json({ _id: "private-a" });
  };
  try {
    const teamInput = parseProjectWrite({ ...input, tasks: [{ ...input.tasks[0], visibility: "team" }] });
    await saveRobleProject(config, "token", identity, teamInput);
    assert.deepEqual(writes.map(item => item.table), ["projects", "project_tasks", "project_task_private", "projects"]);
    assert.equal(writes[1].record?.title, "");
    assert.equal(writes[1].record?.description, "");
    assert.equal(writes[1].record?.visibility, "team");
    assert.equal(writes[2].record?.title, "Diseñar");
    assert.equal(writes[2].record?.taskId, "task-a");
  } finally { globalThis.fetch = original; }
});

test("editing a private task updates its private content before the public row", async () => {
  const original = globalThis.fetch;
  const writes: { table: string; updates: Record<string, unknown> }[] = [];
  globalThis.fetch = async (url, init) => {
    const table = new URL(String(url)).searchParams.get("tableName");
    if ((init?.method ?? "GET") === "GET") {
      if (table === "projects") return Response.json([{ _id: "project-a", _owner: "user-a", name: "Proyecto", isDraft: true }]);
      if (table === "project_tasks") return Response.json([{ _id: "task-a", _owner: "user-a", projectId: "project-a", visibility: "team", title: "", description: "", requiredCount: 2, acceptedCount: 0 }]);
      if (table === "project_task_private") return Response.json([{ _id: "private-a", _owner: "user-a", projectId: "project-a", taskId: "task-a", title: "Diseñar", description: "Anterior" }]);
      return Response.json([]);
    }
    const body = JSON.parse(String(init?.body)) as { tableName: string; updates: Record<string, unknown> };
    writes.push({ table: body.tableName, updates: body.updates });
    return Response.json({ updated: 1 });
  };
  try {
    const edited = parseProjectWrite({ ...input, tasks: [{ ...input.tasks[0], id: "task-a", title: "Nuevo título", visibility: "team" }] });
    await saveRobleProject(config, "token", identity, edited, "project-a");
    assert.deepEqual(writes.map(item => item.table), ["project_task_private", "project_tasks", "projects"]);
    assert.equal(writes[0].updates.title, "Nuevo título");
    assert.equal(writes[1].updates.title, "");
    assert.equal(writes[1].updates.description, "");
  } finally { globalThis.fetch = original; }
});


test("making a team task public restores public content before removing its private copy", async () => {
  const original = globalThis.fetch;
  const writes: { table: string; method: string; updates?: Record<string, unknown> }[] = [];
  globalThis.fetch = async (url, init) => {
    const table = new URL(String(url)).searchParams.get("tableName");
    if ((init?.method ?? "GET") === "GET") {
      if (table === "projects") return Response.json([{ _id: "project-a", _owner: "user-a", name: "Proyecto", isDraft: true }]);
      if (table === "project_tasks") return Response.json([{ _id: "task-a", _owner: "user-a", projectId: "project-a", visibility: "team", title: "", requiredCount: 2, acceptedCount: 0 }]);
      if (table === "project_task_private") return Response.json([{ _id: "private-a", _owner: "user-a", projectId: "project-a", taskId: "task-a", title: "Diseñar" }]);
      return Response.json([]);
    }
    const body = JSON.parse(String(init?.body)) as { tableName: string; updates?: Record<string, unknown> };
    writes.push({ table: body.tableName, method: init?.method ?? "", updates: body.updates });
    return Response.json({ updated: 1 });
  };
  try {
    const edited = parseProjectWrite({ ...input, tasks: [{ ...input.tasks[0], id: "task-a", visibility: "public" }] });
    await saveRobleProject(config, "token", identity, edited, "project-a");
    assert.deepEqual(writes.map(item => [item.table, item.method]), [["project_tasks", "PUT"], ["project_task_private", "DELETE"], ["projects", "PUT"]]);
    assert.equal(writes[0].updates?.title, "Diseñar");
    assert.equal(writes[0].updates?.visibility, "public");
  } finally { globalThis.fetch = original; }
});


test("a missing private task row blocks editing before any write", async () => {
  const original = globalThis.fetch;
  const methods: string[] = [];
  globalThis.fetch = async (url, init) => {
    methods.push(init?.method ?? "GET");
    const table = new URL(String(url)).searchParams.get("tableName");
    if (table === "projects") return Response.json([{ _id: "project-a", _owner: "user-a", name: "Proyecto", isDraft: true }]);
    if (table === "project_tasks") return Response.json([{ _id: "task-a", _owner: "user-a", projectId: "project-a", visibility: "team", title: "", requiredCount: 1, acceptedCount: 0 }]);
    return Response.json([]);
  };
  try {
    const edited = parseProjectWrite({ ...input, tasks: [{ ...input.tasks[0], id: "task-a", visibility: "team" }] });
    await assert.rejects(() => saveRobleProject(config, "token", identity, edited, "project-a"),
      (error: unknown) => error instanceof ProjectWriteFailure && error.status === 409);
    assert.deepEqual(methods, ["GET", "GET", "GET"]);
  } finally { globalThis.fetch = original; }
});
