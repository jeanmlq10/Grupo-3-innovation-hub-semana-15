import assert from "node:assert/strict";
import test from "node:test";
import { publishedExploreFromRows } from "../src/lib/roble/public-projects.ts";
import { emptyExploreSelection, matchesExploreSelection } from "../src/lib/roble/explore-filters.ts";

const now = new Date("2026-11-27T12:00:00");
const row = { _id: "project-a", _owner: "owner-a", name: "Proyecto", description: "", categories: [], isDraft: false, audience: "Toda la comunidad", createdAt: "2026-11-25T12:00:00", teamDeadline: "2026-11-27", teamRoles: { "Diseñador/a": 2, "Mentor/a": 1 }, acceptedRoleCounts: { "Diseñador/a": 1 } };

test("los agregados de Explorar solo consideran tareas públicas del creador con cupo y fecha abierta", () => {
  const tasks = [
    { projectId: "project-a", _owner: "foreign", requiredCount: 1, acceptedCount: 0 },
    { projectId: "project-a", _owner: "owner-a", visibility: "team", requiredCount: 1, acceptedCount: 0 },
    { projectId: "project-a", _owner: "owner-a", status: "completed", requiredCount: 1, acceptedCount: 0 },
    { projectId: "project-a", _owner: "owner-a", status: "available", requiredCount: 1, acceptedCount: 1 },
    { projectId: "project-a", _owner: "owner-a", status: "available", requiredCount: 1, acceptedCount: 0, deadline: "2026-11-26" },
  ];
  assert.equal(publishedExploreFromRows([row], tasks, now)[0].hasOpenTasks, false);
  assert.equal(publishedExploreFromRows([row], [...tasks, { projectId: "project-a", _owner: "owner-a", requiredCount: 1, acceptedCount: 0, deadline: "2026-11-27" }], now)[0].hasOpenTasks, true);
});

test("los filtros de fecha, equipo y roles coinciden con el proyecto móvil", () => {
  const project = publishedExploreFromRows([row], [], now)[0];
  assert.equal(matchesExploreSelection(project, { ...emptyExploreSelection, creationDate: "last7Days", memberAvailability: "withOpenSpots", roles: ["designer"] }, now), true);
  assert.equal(matchesExploreSelection(project, { ...emptyExploreSelection, roles: ["other"] }, now), true);
  assert.equal(matchesExploreSelection(project, { ...emptyExploreSelection, roles: ["developer"] }, now), false);
  assert.equal(matchesExploreSelection(project, { ...emptyExploreSelection, taskAvailability: "withOpenTasks" }, now), false);
  assert.equal(matchesExploreSelection(project, { ...emptyExploreSelection, memberAvailability: "withoutOpenSpots" }, now), false);
  assert.equal(matchesExploreSelection(project, { ...emptyExploreSelection, creationDate: "older" }, now), false);
  assert.equal(matchesExploreSelection(project, { ...emptyExploreSelection, memberAvailability: "withOpenSpots" }, new Date("2026-11-28T12:00:00")), false);
});
