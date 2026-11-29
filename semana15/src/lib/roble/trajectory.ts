import type { RobleAuthConfig } from "./auth";
import { readOwnProjects, readRobleRows } from "./own-projects.ts";
import type { OwnRobleProject } from "./own-projects.ts";

type Row = Record<string, unknown>;
const row = (value: unknown): Row | null => value && typeof value === "object" && !Array.isArray(value) ? value as Row : null;
const text = (value: unknown): string => typeof value === "string" ? value.trim() : "";
type Entry = { id: string; date: string; text: string; href: string };

/** Mismas reglas de TrajectorySummary y ProfileController en la app móvil. */
export function summarizeTrajectoryRows({ ownProjects, members, comments, requests, projects, tasks }: {
  ownProjects: OwnRobleProject[]; members: Row[]; comments: Row[]; requests: Row[];
  projects: Map<string, Row>; tasks: Row[];
}) {
  const published = ownProjects.filter(project => !project.isDraft);
  const participantIds = new Set(members.map(member => text(member.projectId)));
  const assignedIds = new Set(members.filter(member => member.sourceType === "task").map(member => text(member.sourceId)).filter(Boolean));
  const involvedIds = new Set([...ownProjects.map(project => project.id), ...participantIds]);
  const tasksByProject = new Map<string, Row[]>();
  for (const task of tasks) {
    const projectId = text(task.projectId);
    if (!involvedIds.has(projectId) || !text(task._id)) continue;
    if (!projects.has(projectId)) continue;
    tasksByProject.set(projectId, [...(tasksByProject.get(projectId) ?? []), task]);
  }
  const tasksCompleted = [...tasksByProject.values()].flat().filter(task => assignedIds.has(text(task._id)) && task.status === "completed").length;
  const projectsCompleted = [...involvedIds].filter(id => {
    const projectTasks = tasksByProject.get(id) ?? [];
    return projectTasks.length > 0 && projectTasks.every(task => task.status === "completed");
  }).length;
  const activeIds = new Set([...published.map(project => project.id), ...participantIds]);
  const activeProjects = [...activeIds].filter(id => {
    const projectTasks = tasksByProject.get(id) ?? [];
    return projectTasks.length === 0 || projectTasks.some(task => task.status !== "completed");
  }).length;
  const projectsCreated = published.length, participations = participantIds.size;
  const requestsSent = requests.length, requestsAccepted = members.length;
  const collaboration = Math.min(1, (participations * 2 + projectsCreated * 2 + comments.length) / 10);
  const fulfillment = assignedIds.size ? Math.min(1, tasksCompleted / assignedIds.size) : 0;
  const quality = requestsSent ? Math.min(1, requestsAccepted / requestsSent) : 0;
  const hasActivity = projectsCreated + participations + comments.length + assignedIds.size + requestsSent > 0;
  const average = (collaboration + fulfillment + quality) / 3;
  const commitment = !hasActivity ? "newcomer" : average >= 0.6 ? "high" : average >= 0.3 ? "medium" : "low";
  return {
    projectsCreated, projectsCompleted, tasksAssigned: assignedIds.size, tasksCompleted,
    participations, comments: comments.length, requestsSent, requestsAccepted,
    activeProjects, publications: published.length, commitment,
    collaboration: hasActivity ? collaboration : null,
    fulfillment: assignedIds.size ? fulfillment : null,
    quality: requestsSent ? quality : null,
  };
}

export async function readOwnTrajectory(config: RobleAuthConfig, token: string, userId: string) {
  const [ownProjects, memberRows, commentRows, followRows, requestRows, allProjects, taskRows] = await Promise.all([
    readOwnProjects(config, token, userId),
    readRobleRows(config, token, "project_members", { userId }),
    readRobleRows(config, token, "project_comments", { authorUserId: userId }),
    readRobleRows(config, token, "project_follows", { userId }).catch(() => []),
    readRobleRows(config, token, "project_requests", { applicantUserId: userId }),
    readRobleRows(config, token, "projects"),
    readRobleRows(config, token, "project_tasks"),
  ]);
  const projects = new Map(allProjects.map(row).filter((item): item is Row => !!item && !!text(item._id) && !text(item.deletedAt)).map(item => [text(item._id), item]));
  const accessibleName = (id: string) => {
    const item = projects.get(id);
    return item && (item._owner === userId || item.isDraft === false && item.audience === "Toda la comunidad") ? text(item.name) : "Proyecto";
  };
  const members = memberRows.map(row).filter((item): item is Row => {
    if (!item || item.userId !== userId) return false;
    const project = projects.get(text(item.projectId));
    const projectOwner = text(project?._owner) || text(project?.createdBy);
    return !!project && projectOwner !== userId && (!text(item._owner) || text(item._owner) === projectOwner);
  });
  const authoredComments = commentRows.map(row).filter((item): item is Row => !!item && item.authorUserId === userId && (!text(item._owner) || text(item._owner) === userId));
  const comments = authoredComments.filter(item => !!projects.get(text(item.projectId)));
  const requests = requestRows.map(row).filter((item): item is Row => !!item && item.applicantUserId === userId && (!text(item._owner) || text(item._owner) === userId));
  const follows = followRows.map(row).filter((item): item is Row => !!item && item.userId === userId && item._owner === userId && !!projects.get(text(item.projectId)));
  const summary = summarizeTrajectoryRows({ ownProjects, members, comments: authoredComments, requests, projects, tasks: taskRows.map(row).filter((item): item is Row => !!item) });
  const entries: Entry[] = [
    ...ownProjects.map(project => ({ id: `project-${project.id}`, date: project.createdAt, text: `Creaste ${project.name}`, href: `/mis-proyectos/roble/${encodeURIComponent(project.id)}` })),
    ...members.map(item => ({ id: `member-${text(item._id)}`, date: text(item.joinedAt), text: `Te uniste a ${accessibleName(text(item.projectId))}`, href: `/explorar/roble/${encodeURIComponent(text(item.projectId))}` })),
    ...comments.map(item => ({ id: `comment-${text(item._id)}`, date: text(item.createdAt), text: `Comentaste en ${accessibleName(text(item.projectId))}`, href: `/explorar/roble/${encodeURIComponent(text(item.projectId))}` })),
    ...follows.map(item => ({ id: `follow-${text(item._id)}`, date: text(item.createdAt), text: `Seguiste ${accessibleName(text(item.projectId))}`, href: `/explorar/roble/${encodeURIComponent(text(item.projectId))}` })),
  ].filter(item => item.date).sort((a, b) => b.date.localeCompare(a.date));
  return { summary, entries };
}
