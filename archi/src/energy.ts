import { grossWallAreaSqFt, openingTotals, roofPlanAreaSqFt, roofSlopeFactor, roomAreaSqFt } from "./geometry.js";
import type { Project } from "./types.js";
import { round1 } from "./units.js";

export interface HeatLoss {
  deltaF: number;
  wallBtuH: number;
  roofBtuH: number;
  windowBtuH: number;
  doorBtuH: number;
  infiltrationBtuH: number;
  totalBtuH: number;
  notes: string[];
}

/** Screening heat loss. U-values are derived from the stated R-values; this is not an IECC compliance calculation. */
export function heatLoss(project: Project): HeatLoss {
  const deltaF = project.site.indoorDesignF - project.site.outdoorDesignF;
  const openings = openingTotals(project);
  const wallNet = Math.max(0, grossWallAreaSqFt(project) - openings.windowSqFt - openings.doorSqFt);
  const wallR = 4 + Math.max(project.envelope.wallInsulationR, 0);
  const roofR = project.envelope.roofInsulationR > 0 ? project.envelope.roofInsulationR : 0.1;
  const uWall = 1 / wallR;
  const uRoof = 1 / roofR;
  const roofArea = roofPlanAreaSqFt(project) * roofSlopeFactor(project);
  const volumeCuFt = project.rooms.reduce((sum, room) => sum + roomAreaSqFt(room) * (room.ceilingIn / 12), 0);
  const ach = 0.35;
  const wallBtuH = uWall * wallNet * deltaF;
  const roofBtuH = uRoof * roofArea * deltaF;
  const windowBtuH = project.envelope.windowU * openings.windowSqFt * deltaF;
  const doorBtuH = project.envelope.doorU * openings.doorSqFt * deltaF;
  const infiltrationBtuH = 0.018 * ach * volumeCuFt * deltaF;
  const totalBtuH = wallBtuH + roofBtuH + windowBtuH + doorBtuH + infiltrationBtuH;
  return {
    deltaF,
    wallBtuH: round1(wallBtuH),
    roofBtuH: round1(roofBtuH),
    windowBtuH: round1(windowBtuH),
    doorBtuH: round1(doorBtuH),
    infiltrationBtuH: round1(infiltrationBtuH),
    totalBtuH: round1(totalBtuH),
    notes: [
      `Wand-R is aangenomen als R-4 voor 18 inch gestampte aarde plus de opgegeven isolatie R-${project.envelope.wallInsulationR}.`,
      "Vloer- en randverlies zijn in deze screening weggelaten en staan als open punt.",
      `Infiltratie is aangenomen op ${ach} luchtwisselingen per uur.`,
    ],
  };
}

export interface ElectricalScreen {
  areaSqFt: number;
  lightingVa: number;
  applianceVa: number;
  totalVa: number;
  serviceVa: number;
}

/** 3 VA per square foot is the common general-lighting screening used with dwelling load estimates. Not a full NEC calculation. */
export function electricalScreen(project: Project): ElectricalScreen {
  const areaSqFt = round1(project.rooms.reduce((sum, room) => sum + roomAreaSqFt(room), 0));
  const lightingVa = areaSqFt * 3;
  const applianceVa = project.loads.reduce((sum, load) => sum + load.va, 0);
  return {
    areaSqFt,
    lightingVa: round1(lightingVa),
    applianceVa,
    totalVa: round1(lightingVa + applianceVa),
    serviceVa: project.serviceAmps * 240,
  };
}
