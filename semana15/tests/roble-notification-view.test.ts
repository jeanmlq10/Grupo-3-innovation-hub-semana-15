import assert from "node:assert/strict";
import test from "node:test";
import { notificationCategory, notificationHref } from "../src/lib/roble/notification-view.ts";

test("notification categories match mobile event types", () => {
  assert.equal(notificationCategory("task_application_accepted"), "taskApplications");
  assert.equal(notificationCategory("comment_reply"), "comments");
  assert.equal(notificationCategory("new_message"), "messages");
  assert.equal(notificationCategory("task_completed"), "completedTasks");
});

test("notification links lead to the correct flow and reject malformed chat IDs", () => {
  const base = { projectId: "project-a", actorUserId: "" };
  assert.equal(notificationHref({ ...base, type: "new_request" }), "/mis-proyectos/roble/project-a");
  assert.equal(notificationHref({ ...base, type: "request_accepted" }), "/postulaciones/roble");
  assert.equal(notificationHref({ ...base, type: "new_comment" }), "/explorar/roble/project-a");
  assert.equal(notificationHref({ ...base, type: "new_message" }), null);
  assert.equal(notificationHref({ ...base, type: "new_message", actorUserId: "21fdbdb2-bbbb-470b-974e-2d246e60e099" }), "/mensajes/21fdbdb2-bbbb-470b-974e-2d246e60e099");
});
