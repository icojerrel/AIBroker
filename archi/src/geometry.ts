import type { Opening, Project, Room, Wall } from "./types.js";
import { sqFt } from "./units.js";

export function wallRect(wall: Wall): { x: number; y: number; w: number; h: number } {
  if (wall.axis === "h") {
    return { x: wall.x, y: wall.y, w: wall.length, h: wall.thickness };
  }
  return { x: wall.x, y: wall.y, w: wall.thickness, h: wall.length };
}

export function roomAreaSqFt(room: Room): number {
  return sqFt(room.w, room.h);
}

export function groundRooms(project: Project): Room[] {
  return project.rooms.filter((room) => room.level === "ground");
}

export function conditionedAreaSqFt(project: Project): number {
  return project.rooms.reduce((sum, room) => sum + roomAreaSqFt(room), 0);
}

export function openingsOn(project: Project, wallId: string): Opening[] {
  return project.openings
    .filter((opening) => opening.wallId === wallId)
    .sort((a, b) => a.offset - b.offset);
}

export function openingAreaSqFt(opening: Opening): number {
  return sqFt(opening.width, opening.height);
}

export function netClearSqFt(opening: Opening): number {
  return sqFt(opening.netClearWidth, opening.netClearHeight);
}

export function wallById(project: Project, id: string): Wall {
  const wall = project.walls.find((item) => item.id === id);
  if (!wall) throw new Error(`Onbekende wand ${id}`);
  return wall;
}

/** Distance from an opening edge to the nearest outside corner, along the wall. */
export function cornerClearance(wall: Wall, opening: Opening): number {
  const left = opening.offset;
  const right = wall.length - (opening.offset + opening.width);
  return Math.min(left, right);
}

export function pierBetween(a: Opening, b: Opening): number {
  return b.offset - (a.offset + a.width);
}

export function exteriorWalls(project: Project): Wall[] {
  return project.walls.filter((wall) => wall.role === "exterior");
}

export function grossWallAreaSqFt(project: Project): number {
  return exteriorWalls(project).reduce(
    (sum, wall) => sum + sqFt(wall.length, wall.heightIn),
    0,
  );
}

export function openingTotals(project: Project): { windowSqFt: number; doorSqFt: number } {
  let windowSqFt = 0;
  let doorSqFt = 0;
  for (const opening of project.openings) {
    const wall = project.walls.find((item) => item.id === opening.wallId);
    if (!wall || opening.sill >= wall.heightIn) continue;
    const area = openingAreaSqFt(opening);
    if (opening.kind === "window") windowSqFt += area;
    else doorSqFt += area;
  }
  return { windowSqFt, doorSqFt };
}

export function roofPlanAreaSqFt(project: Project): number {
  const over = project.roof.overhangIn;
  return sqFt(project.widthIn + over * 2, project.depthIn + over * 2);
}

export function roofSlopeFactor(project: Project): number {
  const rise = project.roof.pitchRise / project.roof.pitchRun;
  return Math.sqrt(1 + rise * rise);
}

/** Lateral supports along an exterior wall: intersecting full-height earth or frame walls. */
export function supportStations(project: Project, wall: Wall): number[] {
  const stations = [0, wall.length];
  for (const other of project.walls) {
    if (other.id === wall.id) continue;
    if (other.role === "interior-frame") continue;
    if (wall.axis === "h" && other.axis === "v") {
      const crosses =
        other.x + other.thickness > wall.x &&
        other.x < wall.x + wall.length &&
        other.y <= wall.y + wall.thickness &&
        other.y + other.length >= wall.y;
      if (crosses) stations.push(other.x + other.thickness / 2 - wall.x);
    }
    if (wall.axis === "v" && other.axis === "h") {
      const crosses =
        other.y + other.thickness > wall.y &&
        other.y < wall.y + wall.length &&
        other.x <= wall.x + wall.thickness &&
        other.x + other.length >= wall.x;
      if (crosses) stations.push(other.y + other.thickness / 2 - wall.y);
    }
  }
  return [...new Set(stations.map((value) => Math.round(value * 10) / 10))].sort((a, b) => a - b);
}

export function maxSupportGap(project: Project, wall: Wall): number {
  const stations = supportStations(project, wall);
  let gap = 0;
  for (let i = 1; i < stations.length; i++) {
    gap = Math.max(gap, stations[i] - stations[i - 1]);
  }
  return gap;
}

export function syncSchedules(project: Project): void {
  const roomAreasSqFt: Record<string, number> = {};
  for (const room of project.rooms) {
    roomAreasSqFt[room.id] = roundArea(roomAreaSqFt(room));
  }
  project.schedules.roomAreasSqFt = roomAreasSqFt;
  project.schedules.electricalAreaSqFt = roundArea(conditionedAreaSqFt(project));
  project.schedules.fixtureCount = project.fixtures.length;
}

function roundArea(value: number): number {
  return Math.round(value * 10) / 10;
}
