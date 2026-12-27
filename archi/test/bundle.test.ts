import assert from "node:assert/strict";
import test from "node:test";
import { buildBundle, buildDemoBundle } from "../src/bundle.js";
import { runChecks } from "../src/checks.js";
import { syncSchedules } from "../src/geometry.js";
import { buildHouse } from "../src/model.js";
import { DISCLAIMER } from "../src/types.js";

test("demobundel heeft bladen, rapport en geen afkeuring", () => {
  const bundle = buildDemoBundle({
    widthFt: 36,
    depthFt: 24,
    wallThicknessIn: 18,
    climateZone: 5,
    elevationFt: 7000,
  });
  assert.equal(bundle.sheets.length, 17);
  assert.ok(bundle.takeoff.length >= 20);
  assert.equal(bundle.checks.filter((check) => check.status === "fail").length, 0);
  for (const sheet of bundle.sheets) {
    assert.match(sheet.svg, new RegExp(DISCLAIMER));
  }
  assert.match(bundle.reportMarkdown, /GEEN REVIT-BESTAND/);
});

test("te dunne buitenwand, hoekopening en scheve staten worden afgekeurd", () => {
  const project = buildHouse({ widthFt: 36, depthFt: 28, wallThicknessIn: 18 });
  const south = project.walls.find((wall) => wall.id === "W-S")!;
  south.thickness = 12;
  const door = project.openings.find((opening) => opening.id === "D-ENTRY")!;
  door.offset = 12;
  project.schedules.electricalAreaSqFt = 10;
  project.schedules.fixtureCount = 1;
  project.schedules.roomAreasSqFt["R-BED"] = 12;
  const checks = runChecks(project);
  const failed = new Set(checks.filter((check) => check.status === "fail").map((check) => check.id));
  assert.ok(failed.has("thick-W-S"));
  assert.ok(failed.has("corner-D-ENTRY"));
  assert.ok(failed.has("elec-area"));
  assert.ok(failed.has("fixtures"));
  assert.ok(failed.has("sched-R-BED"));
});

test("ongeïsoleerde aardewand zakt voor de massieve-wandscreening", () => {
  const project = buildHouse({ widthFt: 36, depthFt: 28, wallThicknessIn: 18, climateZone: 5 });
  project.envelope.wallInsulationR = 0;
  const checks = runChecks(project);
  assert.equal(checks.find((check) => check.id === "iecc-mass")?.status, "fail");
});

test("staten volgen de geometrie na synchronisatie", () => {
  const project = buildHouse();
  project.schedules.fixtureCount = 0;
  syncSchedules(project);
  const bundle = buildBundle(project);
  assert.equal(bundle.project.schedules.fixtureCount, project.fixtures.length);
});
