import { syncSchedules } from "./geometry.js";
import type { Assumption, Opening, Project, Room, Wall } from "./types.js";

export interface HouseBrief {
  name?: string;
  widthFt?: number;
  depthFt?: number;
  wallThicknessIn?: number;
  climateZone?: number;
  elevationFt?: number;
  sourceImage?: string | null;
  observations?: string[];
}

const DEFAULTS = {
  widthFt: 36,
  depthFt: 24,
  wallThicknessIn: 18,
  climateZone: 5,
  elevationFt: 7000,
};

export function buildHouse(brief: HouseBrief = {}): Project {
  const widthIn = (brief.widthFt ?? DEFAULTS.widthFt) * 12;
  const depthIn = (brief.depthFt ?? DEFAULTS.depthFt) * 12;
  const thickness = brief.wallThicknessIn ?? DEFAULTS.wallThicknessIn;
  const assumptions: Assumption[] = [];

  const assume = (id: string, text: string, given: boolean) => {
    if (!given) assumptions.push({ id, text });
  };

  assume(
    "width",
    `Breedte ${brief.widthFt ?? DEFAULTS.widthFt} ft is een aanname: een enkele afbeelding geeft geen betrouwbare maat.`,
    brief.widthFt !== undefined,
  );
  assume(
    "depth",
    `Diepte ${brief.depthFt ?? DEFAULTS.depthFt} ft is een aanname.`,
    brief.depthFt !== undefined,
  );
  assume(
    "wall",
    `Buitenwanddikte ${thickness} inch volgt de minimumdikte voor gestampte aarde in 14.7.4.12 NMAC, niet een meting op de afbeelding.`,
    brief.wallThicknessIn !== undefined,
  );
  assume(
    "climate-zone",
    `Klimaatzone ${brief.climateZone ?? DEFAULTS.climateZone} is aangenomen voor de energiescreening.`,
    brief.climateZone !== undefined,
  );
  assume(
    "elevation",
    `Hoogte ${brief.elevationFt ?? DEFAULTS.elevationFt} ft is aangenomen voor de energiescreening.`,
    brief.elevationFt !== undefined,
  );
  assumptions.push({
    id: "sds",
    text: "Sds 0,28 is aangenomen. Zonder bodemonderzoek blijft de tabelhoogte een screening.",
  });
  assumptions.push({
    id: "temps",
    text: "Ontwerptemperaturen binnen 70 °F en buiten 5 °F zijn aangenomen voor de warmteverliesberekening.",
  });
  assumptions.push({
    id: "net-clear",
    text: "Netto dagmaat van ramen is aangenomen als 4 inch smaller en 6 inch lager dan de ruwe opening, tot een fabrikant die maat levert.",
  });

  const wallHeightIn = 120;
  const bondBeamIn = 6;
  const earth = 12;

  const walls: Wall[] = [
    wall("W-S", "Zuid", "h", 0, 0, widthIn, thickness, "exterior", wallHeightIn),
    wall("W-N", "Noord", "h", 0, depthIn - thickness, widthIn, thickness, "exterior", wallHeightIn),
    wall("W-W", "West", "v", 0, 0, depthIn, thickness, "exterior", wallHeightIn),
    wall("W-E", "Oost", "v", widthIn - thickness, 0, depthIn, thickness, "exterior", wallHeightIn),
    wall(
      "W-M",
      "Middenwand aarde",
      "v",
      Math.round(widthIn / 2 - earth / 2),
      thickness,
      depthIn - thickness * 2,
      earth,
      "interior-earth",
      wallHeightIn,
    ),
  ];

  const mid = walls[4];
  const westInner = thickness;
  const eastInner = mid.x + mid.thickness;
  const splitY = Math.round(depthIn * 0.55);

  walls.push(
    wall("P-W", "Scheiding west", "h", westInner, splitY, mid.x - westInner, 4.5, "interior-frame", 96),
    wall(
      "P-E",
      "Scheiding oost",
      "h",
      eastInner,
      splitY,
      widthIn - thickness - eastInner,
      4.5,
      "interior-frame",
      96,
    ),
  );

  const rooms: Room[] = [
    room("R-LIV", "Woonkamer", "ground", westInner, thickness, mid.x - westInner, splitY - thickness, 108, true, false, "living"),
    room("R-KIT", "Keuken", "ground", westInner, splitY + 4.5, mid.x - westInner, depthIn - thickness - (splitY + 4.5), 108, true, false, "kitchen"),
    room("R-BED", "Slaapkamer", "ground", eastInner, thickness, widthIn - thickness - eastInner, splitY - thickness, 108, true, true, "bedroom"),
    room("R-BATH", "Badkamer", "ground", eastInner, splitY + 4.5, widthIn - thickness - eastInner, depthIn - thickness - (splitY + 4.5), 96, false, false, "bath"),
    room("R-LOFT", "Zolder", "loft", westInner, thickness, mid.x - westInner, depthIn - thickness * 2, 84, true, true, "loft"),
  ];

  const openings: Opening[] = [
    opening("D-ENTRY", "W-S", "door", 48, 36, 80, 0, false, 32, 78, "R-LIV"),
    opening("WIN-LIV", "W-S", "window", 120, 60, 48, 36, false, 56, 42, "R-LIV"),
    opening("WIN-BED", "W-S", "window", Math.round(widthIn / 2 + 36), 48, 48, 30, true, 44, 42, "R-BED"),
    opening("WIN-KIT", "W-N", "window", 72, 48, 36, 42, false, 44, 30, "R-KIT"),
    opening("WIN-BATH", "W-N", "window", Math.round(widthIn / 2 + 48), 36, 36, 48, false, 32, 30, "R-BATH"),
    opening("WIN-WEST", "W-W", "window", 60, 48, 48, 36, false, 44, 42, "R-LIV"),
    opening("WIN-LOFT", "W-W", "window", Math.round(depthIn / 2 - 18), 36, 48, 0, true, 32, 42, "R-LOFT"),
    opening("WIN-EAST", "W-E", "window", 72, 48, 48, 36, true, 44, 42, "R-BED"),
  ];

  // Loft window sits in the gable above the bond beam; sill is stored as 0 and drawn on the loft sheet.
  openings[6].sill = 132;

  const project: Project = {
    id: "casa-tierra",
    name: brief.name ?? "Casa Tierra",
    units: "in",
    sourceImage: brief.sourceImage ?? null,
    observations: brief.observations ?? [
      "Eenvoudig huis met gestampte-aarde wanden, zichtbaar als dikke, gelaagde buitenmuren.",
      "Eén bouwlaag met een kap, vanuit de afbeelding niet als volledige tweede laag te meten.",
      "Zadeldak, ramen in de lange gevel, entree aan de zuidzijde.",
    ],
    widthIn,
    depthIn,
    storeys: 2,
    wallHeightIn,
    bondBeamIn,
    site: {
      widthIn: 80 * 12,
      depthIn: 110 * 12,
      houseX: 22 * 12,
      houseY: 28 * 12,
      climateZone: brief.climateZone ?? DEFAULTS.climateZone,
      elevationFt: brief.elevationFt ?? DEFAULTS.elevationFt,
      sds: 0.28,
      outdoorDesignF: 5,
      indoorDesignF: 70,
    },
    envelope: {
      wallInsulationR: 17,
      roofInsulationR: 60,
      windowU: 0.3,
      windowShgc: 0.4,
      doorU: 0.3,
    },
    foundation: {
      footingWidthIn: 36,
      footingThicknessIn: 12,
      footingBars: 3,
      footingBarSize: 4,
      concretePsi: 2500,
      stemAboveGradeIn: 8,
      stemWidthIn: thickness,
      keyway: true,
    },
    roof: { pitchRise: 6, pitchRun: 12, overhangIn: 18, ridgeAlong: "x" },
    heating: { appliance: "Houtkachel", ratedBtuH: 45000 },
    serviceAmps: 200,
    walls,
    openings,
    rooms,
    fixtures: [
      { id: "F-SINK", kind: "kitchen-sink", roomId: "R-KIT" },
      { id: "F-WC", kind: "wc", roomId: "R-BATH" },
      { id: "F-LAV", kind: "lavatory", roomId: "R-BATH" },
      { id: "F-SH", kind: "shower", roomId: "R-BATH" },
    ],
    loads: [
      { id: "L-RANGE", name: "Kookplaat", va: 8000 },
      { id: "L-WH", name: "Warmwatertoestel", va: 4500 },
      { id: "L-DRY", name: "Wasdroger, aansluiting voorzien", va: 5000 },
      { id: "L-HP", name: "Ventilatie", va: 800 },
    ],
    assumptions,
    schedules: { roomAreasSqFt: {}, electricalAreaSqFt: 0, fixtureCount: 0 },
  };

  syncSchedules(project);
  return project;
}

function wall(
  id: string,
  name: string,
  axis: "h" | "v",
  x: number,
  y: number,
  length: number,
  thickness: number,
  role: Wall["role"],
  heightIn: number,
): Wall {
  return { id, name, axis, x, y, length, thickness, role, heightIn };
}

function room(
  id: string,
  name: string,
  level: Room["level"],
  x: number,
  y: number,
  w: number,
  h: number,
  ceilingIn: number,
  habitable: boolean,
  sleeping: boolean,
  use: Room["use"],
): Room {
  return { id, name, level, x, y, w, h, ceilingIn, floorIn: level === "loft" ? 96 : 0, habitable, sleeping, use };
}

function opening(
  id: string,
  wallId: string,
  kind: Opening["kind"],
  offset: number,
  width: number,
  height: number,
  sill: number,
  egress: boolean,
  netClearWidth: number,
  netClearHeight: number,
  roomId: string,
): Opening {
  return { id, wallId, kind, offset, width, height, sill, egress, netClearWidth, netClearHeight, roomId };
}
