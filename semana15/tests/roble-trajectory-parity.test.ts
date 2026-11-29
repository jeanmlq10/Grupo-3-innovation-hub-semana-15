import assert from "node:assert/strict";
import test from "node:test";
import { summarizeTrajectoryRows } from "../src/lib/roble/trajectory.ts";
import type { OwnRobleProject } from "../src/lib/roble/own-projects.ts";

test("la trayectoria cuenta proyectos distintos y conserva los indicadores de móvil", () => {
  const ownProjects: OwnRobleProject[] = [{ id: "mine", name: "Mío", description: "", categories: [], isDraft: false, audience: "Toda la comunidad", createdAt: "", hasImage: false }];
  const projects = new Map(["mine", "a", "b", "c"].map(id => [id, { _id: id, _owner: id === "mine" ? "me" : "creator" }]));
  const members = [
    { projectId: "a", sourceType: "task", sourceId: "t1" },
    { projectId: "a", sourceType: "team" },
    { projectId: "b", sourceType: "task", sourceId: "t2" },
    { projectId: "b", sourceType: "team" },
    { projectId: "c", sourceType: "task", sourceId: "t3" },
    { projectId: "c", sourceType: "team" },
  ];
  const tasks = [
    { _id: "t1", projectId: "a", status: "completed", _owner: "creator" },
    { _id: "t2", projectId: "b", status: "inProgress", _owner: "creator" },
    { _id: "t3", projectId: "c", status: "available", _owner: "creator" },
  ];
  const requests = Array.from({ length: 13 }, (_, i) => ({ id: String(i) }));
  const summary = summarizeTrajectoryRows({ ownProjects, members, comments: [{}, {}], requests, projects, tasks });
  assert.equal(summary.participations, 3);
  assert.equal(summary.tasksAssigned, 3);
  assert.equal(summary.tasksCompleted, 1);
  assert.equal(summary.activeProjects, 3);
  assert.equal(summary.projectsCompleted, 1);
  assert.equal(summary.collaboration, 1);
  assert.equal(Math.round((summary.fulfillment ?? 0) * 100), 33);
  assert.equal(Math.round((summary.quality ?? 0) * 100), 46);
  assert.equal(summary.commitment, "medium");
});
