import type { RobleAuthConfig } from "./auth";
import { readRobleRows, RobleProjectReadFailure } from "./own-projects.ts";
import { publishedProjectsFromResponse, type PublishedProject } from "./projects.ts";

export type PublishedRobleDetail = PublishedProject & {
  ownerUserId: string;
  isMine: boolean;
  canApply: boolean;
  duration: string;
  teamDeadline: string;
  roles: { name: string; needed: number; accepted: number }[];
  tasks: { id: string; title: string; description: string; needed: number; accepted: number; status: string; deadline: string; visibility: "public" | "team" }[];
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

export function publishedProjectDetailFromRows(projectValue: unknown, taskValues: unknown[], viewerId = "", memberValues: unknown[] = [], privateTaskValues: unknown[] = []): PublishedRobleDetail | null {
  const row = record(projectValue);
  if (!row) return null;
  const project = publishedProjectsFromResponse([row])[0];
  if (!project) return null;
  const teamRoles = object(row.teamRoles), acceptedCounts = object(row.acceptedRoleCounts);
  const owner = text(row._owner);
  const teamAccess = !!viewerId && (viewerId === owner || memberValues.some(value => {
    const member = record(value);
    return member && text(member.projectId) === project.id && text(member._owner) === owner && text(member.userId) === viewerId;
  }));
  const privateByTask = new Map(teamAccess ? privateTaskValues.flatMap(value => {
    const task = record(value);
    return task && text(task.projectId) === project.id && text(task._owner) === owner && text(task.taskId)
      ? [[text(task.taskId), task] as const] : [];
  }) : []);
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
      if (!task || text(task.projectId) !== project.id || !owner || text(task._owner) !== owner) return [];
      const id = text(task._id), isTeam = text(task.visibility) === "team";
      const privateTask = isTeam && teamAccess ? privateByTask.get(id) : undefined;
      const title = isTeam ? text(privateTask?.title) : text(task.title);
      return id && title ? [{ id, title, description: isTeam ? text(privateTask?.description) : text(task.description), needed: count(task.requiredCount), accepted: count(task.acceptedCount), status: text(task.status) || "available", deadline: text(task.deadline), visibility: isTeam ? "team" as const : "public" as const }] : [];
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
  const projectRow = record(project), owner = text(projectRow?._owner);
  const hasTeamTasks = tasks.some(value => {
    const task = record(value);
    return task && text(task.projectId) === id && text(task._owner) === owner && text(task.visibility) === "team";
  });
  if (!hasTeamTasks || !viewerId) return publishedProjectDetailFromRows(project, tasks, viewerId);
  let members: unknown[] = [];
  if (viewerId !== owner) {
    try { members = await readRobleRows(config, accessToken, "project_members", { projectId: id }); }
    catch (cause) { if (cause instanceof RobleProjectReadFailure && cause.status === 401) throw cause; return publishedProjectDetailFromRows(project, tasks, viewerId); }
  }
  const teamAccess = viewerId === owner || members.some(value => {
    const member = record(value);
    return member && text(member.projectId) === id && text(member._owner) === owner && text(member.userId) === viewerId;
  });
  if (!teamAccess) return publishedProjectDetailFromRows(project, tasks, viewerId);
  let privateTasks: unknown[] = [];
  try { privateTasks = await readRobleRows(config, accessToken, "project_task_private", { projectId: id }); }
  catch (cause) { if (cause instanceof RobleProjectReadFailure && cause.status === 401) throw cause; }
  return publishedProjectDetailFromRows(project, tasks, viewerId, members, privateTasks);
}
