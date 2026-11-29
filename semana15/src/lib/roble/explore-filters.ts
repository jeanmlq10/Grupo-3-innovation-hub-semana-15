import type { PublishedExploreProject } from "./public-projects";

export type CreationDateFilter = "all" | "last7Days" | "last30Days" | "older";
export type AvailabilityFilter = "all" | "withOpenTasks" | "withoutOpenTasks";
export type MemberFilter = "all" | "withOpenSpots" | "withoutOpenSpots";
export type RoleFilter = "designer" | "developer" | "leader" | "communicator" | "other";

export const roleNames: Record<Exclude<RoleFilter, "other">, string> = {
  designer: "Diseñador/a", developer: "Desarrollador/a", leader: "Líder de proyecto", communicator: "Comunicador/a",
};

export type ExploreSelection = {
  creationDate: CreationDateFilter;
  taskAvailability: AvailabilityFilter;
  memberAvailability: MemberFilter;
  roles: RoleFilter[];
};

export const emptyExploreSelection: ExploreSelection = {
  creationDate: "all", taskAvailability: "all", memberAvailability: "all", roles: [],
};

function selectedRole(name: string, roles: RoleFilter[]): boolean {
  if (!roles.length) return true;
  return roles.some(role => role === "other" ? !Object.values(roleNames).includes(name) : roleNames[role] === name);
}

function deadlineOpen(raw: string, now: Date): boolean {
  if (!raw) return true;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T00:00:00`) : new Date(raw);
  if (Number.isNaN(date.getTime())) return true;
  return now.getTime() < new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime();
}

export function matchesExploreSelection(project: PublishedExploreProject, selection: ExploreSelection, now = new Date()): boolean {
  const created = project.createdAt ? new Date(project.createdAt).getTime() : NaN;
  const age = now.getTime() - created;
  if (selection.creationDate === "last7Days" && (!Number.isFinite(created) || age > 7 * 86_400_000)) return false;
  if (selection.creationDate === "last30Days" && (!Number.isFinite(created) || age > 30 * 86_400_000)) return false;
  if (selection.creationDate === "older" && Number.isFinite(created) && age < 30 * 86_400_000) return false;
  if (selection.taskAvailability === "withOpenTasks" && !project.hasOpenTasks) return false;
  if (selection.taskAvailability === "withoutOpenTasks" && project.hasOpenTasks) return false;
  const relevant = project.roles.filter(role => role.needed > 0 && selectedRole(role.name, selection.roles));
  if (selection.roles.length && !relevant.length) return false;
  const open = deadlineOpen(project.teamDeadline, now) && relevant.some(role => role.needed > role.accepted);
  if (selection.memberAvailability === "withOpenSpots" && !open) return false;
  if (selection.memberAvailability === "withoutOpenSpots" && open) return false;
  return true;
}
