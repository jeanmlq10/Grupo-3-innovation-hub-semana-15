import type { MyRobleNotification } from "./my-activity";

export const notificationCategoryLabels = {
  participationRequests: "Solicitudes de equipo",
  taskApplications: "Postulaciones a tareas",
  completedTasks: "Tareas completadas",
  comments: "Comentarios",
  messages: "Mensajes",
  mentions: "Menciones",
  platformNews: "Novedades",
  reminders: "Recordatorios",
} as const;
export type NotificationCategory = keyof typeof notificationCategoryLabels;

/** Matches the React Native NotificationCategories.ofType mapping. */
export function notificationCategory(type: string): NotificationCategory {
  if (["task_application", "task_application_accepted", "task_application_rejected", "task_assigned"].includes(type)) return "taskApplications";
  if (type === "task_reminder") return "reminders";
  if (type === "project_update") return "platformNews";
  if (type === "task_completed") return "completedTasks";
  if (["new_comment", "comment_reply"].includes(type)) return "comments";
  if (type === "new_message") return "messages";
  return "participationRequests";
}

export function notificationHref(item: Pick<MyRobleNotification, "type" | "projectId" | "actorUserId">): string | null {
  if (item.type === "new_message") return /^[0-9a-f-]{36}$/i.test(item.actorUserId) ? `/mensajes/${encodeURIComponent(item.actorUserId)}` : null;
  if (["request_accepted", "request_rejected", "task_application_accepted", "task_application_rejected"].includes(item.type)) return "/postulaciones/roble";
  if (!item.projectId) return null;
  const project = encodeURIComponent(item.projectId);
  if (["new_request", "task_application"].includes(item.type)) return `/mis-proyectos/roble/${project}`;
  return `/explorar/roble/${project}`;
}
