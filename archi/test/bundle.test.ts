import assert from "node:assert/strict";
import test from "node:test";
import { buildBundle, buildDemoBundle } from "../src/bundle.js";
import { runChecks } from "../src/checks.js";
import { syncSchedules } from "../src/geometry.js";
import { buildHouse } from "../src/model.js";
import { projectDir } from "../src/store.js";
import { DISCLAIMER } from "../src/types.js";
import { feetInches, plainHeading, round2 } from "../src/units.js";
import { withProjectLock } from "../src/store.js";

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

test("project-id kan de projectmap niet verlaten", () => {
  assert.throws(() => projectDir("../outside"));
  assert.throws(() => projectDir(""));
});

test("keuken onder 70 sq ft en een te hoog noodraam worden juist beoordeeld", () => {
  const project = buildHouse({ widthFt: 36, depthFt: 24, wallThicknessIn: 18 });
  const kitchen = project.rooms.find((room) => room.id === "R-KIT")!;
  kitchen.w = 60;
  kitchen.h = 60;
  const checks = runChecks(project);
  assert.equal(checks.find((check) => check.id === "area-R-KIT")?.status, "pass");

  const bedroomWindow = project.openings.find((opening) => opening.id === "WIN-BED")!;
  bedroomWindow.sill = 60;
  const east = project.openings.find((opening) => opening.id === "WIN-EAST")!;
  east.egress = false;
  const failed = runChecks(project).find((check) => check.id === "egress-R-BED");
  assert.equal(failed?.status, "fail");
});

test("achtsten blijven leesbare breuken en afronding volgt twee decimalen", () => {
  assert.equal(feetInches(0.125), `0'-0 1/8"`);
  assert.equal(round2(1.005), 1.01);
});

test("rapportkop ontsnapt html en een afgeronde lock verdwijnt", async () => {
  assert.equal(plainHeading("<b>Casa</b>"), "&lt;b&gt;Casa&lt;/b&gt;");
  await withProjectLock("casa-tierra", async () => "ok");
  await withProjectLock("casa-tierra", async () => "ok");
});

test("staten volgen de geometrie na synchronisatie", () => {
  const project = buildHouse();
  project.schedules.fixtureCount = 0;
  syncSchedules(project);
  const bundle = buildBundle(project);
  assert.equal(bundle.project.schedules.fixtureCount, project.fixtures.length);
});
