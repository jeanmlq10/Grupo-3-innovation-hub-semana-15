import type { RobleAuthConfig } from "./auth";
import { readRobleRows } from "./own-projects.ts";
import { publishedProjectsFromResponse, type PublishedProject } from "./projects.ts";

export type PublishedRobleDetail = PublishedProject & {
  ownerUserId: string;
  isMine: boolean;
  canApply: boolean;
  duration: string;
  teamDeadline: string;
  roles: { name: string; needed: number; accepted: number }[];
  tasks: { id: string; title: string; description: string; needed: number; accepted: number; status: string; deadline: string }[];
};

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function text(value: unknown): string { return typeof value === "string" ? value.trim() : ""; }
function object(value: unknown): Record<string, unknown> {
  if (typeof value === "string") {
    try { return object(JSON.parse(value)); } catch { return {}; }
  }
  return record(value) ?? {};
}
function count(value: unknown): number {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.trunc(number) : 0;
}

export function publishedProjectDetailFromRows(projectValue: unknown, taskValues: unknown[], viewerId = ""): PublishedRobleDetail | null {
  const row = record(projectValue);
  if (!row) return null;
  const project = publishedProjectsFromResponse([row])[0];
  if (!project) return null;
  const teamRoles = object(row.teamRoles), acceptedCounts = object(row.acceptedRoleCounts);
  const owner = text(row._owner);
  return {
    ...project,
    ownerUserId: owner,
    isMine: !!viewerId && viewerId === owner,
    canApply: row.canApply !== false && row.canApply !== "false",
    duration: text(row.duration),
    teamDeadline: text(row.teamDeadline),
    roles: Object.entries(teamRoles).flatMap(([name, value]) => count(value) > 0
      ? [{ name, needed: count(value), accepted: count(acceptedCounts[name]) }] : []),
    tasks: taskValues.flatMap(item => {
      const task = record(item);
      if (!task || text(task.projectId) !== project.id || !owner || text(task._owner) !== owner || text(task.visibility) === "team") return [];
      const id = text(task._id), title = text(task.title);
      return id && title ? [{ id, title, description: text(task.description), needed: count(task.requiredCount), accepted: count(task.acceptedCount), status: text(task.status) || "available", deadline: text(task.deadline) }] : [];
    }),
  };
}

export type PublishedExploreProject = PublishedProject & {
  createdAt: string;
  teamDeadline: string;
  roles: { name: string; needed: number; accepted: number }[];
  hasOpenTasks: boolean;
};

function deadlineOpen(value: string, now: Date): boolean {
  if (!value) return true;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
  if (Number.isNaN(date.getTime())) return true;
  return now.getTime() < new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime();
}

export function publishedExploreFromRows(projectValues: unknown[], taskValues: unknown[], now = new Date()): PublishedExploreProject[] {
  const projects = projectValues.flatMap(item => {
    const row = record(item);
    if (!row) return [];
    const project = publishedProjectsFromResponse([row])[0];
    if (!project) return [];
    const roles = object(row.teamRoles), accepted = object(row.acceptedRoleCounts);
    return [{ ...project, createdAt: text(row.createdAt), teamDeadline: text(row.teamDeadline),
      roles: Object.entries(roles).flatMap(([name, value]) => count(value) > 0
        ? [{ name, needed: count(value), accepted: count(accepted[name]) }] : []),
      hasOpenTasks: false, ownerUserId: text(row._owner) }];
  });
  const byId = new Map(projects.map(project => [project.id, project]));
  for (const item of taskValues) {
    const task = record(item);
    if (!task) continue;
    const project = byId.get(text(task.projectId));
    if (!project || !project.ownerUserId || text(task._owner) !== project.ownerUserId) continue;
    if (text(task.visibility) === "team" || text(task.status) === "completed" || text(task.status) === "in_progress") continue;
    if (count(task.acceptedCount) >= (count(task.requiredCount) || 1) || !deadlineOpen(text(task.deadline), now)) continue;
    project.hasOpenTasks = true;
  }
  return projects.map(({ ownerUserId: _ownerUserId, ...project }) => { void _ownerUserId; return project; });
}

export async function readPublishedExploreProjects(config: RobleAuthConfig, accessToken: string): Promise<PublishedExploreProject[]> {
  const rows = await readRobleRows(config, accessToken, "projects", { isDraft: "false", audience: "Toda la comunidad" });
  if (!rows.length) return [];
  const tasks = await readRobleRows(config, accessToken, "project_tasks");
  return publishedExploreFromRows(rows, tasks);
}

export async function readPublishedProjects(config: RobleAuthConfig, accessToken: string): Promise<PublishedProject[]> {
  const rows = await readRobleRows(config, accessToken, "projects", { isDraft: "false", audience: "Toda la comunidad" });
  return publishedProjectsFromResponse(rows);
}

export async function readPublishedProjectDetail(config: RobleAuthConfig, accessToken: string, id: string, viewerId = ""): Promise<PublishedRobleDetail | null> {
  if (!id.trim() || id.length > 100) return null;
  const rows = await readRobleRows(config, accessToken, "projects", { _id: id });
  const project = rows.find(item => {
    const row = record(item);
    return row && text(row._id) === id && publishedProjectsFromResponse([row]).length > 0;
  });
  if (!project) return null;
  const tasks = await readRobleRows(config, accessToken, "project_tasks", { projectId: id });
  return publishedProjectDetailFromRows(project, tasks, viewerId);
}
