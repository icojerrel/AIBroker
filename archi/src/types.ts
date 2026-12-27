export const DISCLAIMER =
  "SCHEMATISCH — NIET VOOR UITVOERING — GEEN REVIT-BESTAND";

export type CheckStatus = "pass" | "fail" | "assumed" | "open";

export interface Check {
  id: string;
  title: string;
  reference: string;
  status: CheckStatus;
  detail: string;
}

export interface Wall {
  id: string;
  name: string;
  axis: "h" | "v";
  x: number;
  y: number;
  length: number;
  thickness: number;
  role: "exterior" | "interior-earth" | "interior-frame";
  heightIn: number;
}

export interface Opening {
  id: string;
  wallId: string;
  kind: "door" | "window";
  offset: number;
  width: number;
  height: number;
  sill: number;
  egress: boolean;
  netClearWidth: number;
  netClearHeight: number;
  roomId: string;
}

export interface Room {
  id: string;
  name: string;
  level: "ground" | "loft";
  x: number;
  y: number;
  w: number;
  h: number;
  ceilingIn: number;
  floorIn: number;
  habitable: boolean;
  sleeping: boolean;
  use: "living" | "kitchen" | "bedroom" | "bath" | "loft" | "hall";
}

export interface Fixture {
  id: string;
  kind: "wc" | "lavatory" | "shower" | "kitchen-sink";
  roomId: string;
}

export interface ElectricalLoad {
  id: string;
  name: string;
  va: number;
}

export interface Assumption {
  id: string;
  text: string;
}

export interface Site {
  widthIn: number;
  depthIn: number;
  houseX: number;
  houseY: number;
  climateZone: number;
  elevationFt: number;
  sds: number;
  outdoorDesignF: number;
  indoorDesignF: number;
}

export interface Envelope {
  wallInsulationR: number;
  roofInsulationR: number;
  windowU: number;
  windowShgc: number;
  doorU: number;
}

export interface Foundation {
  footingWidthIn: number;
  footingThicknessIn: number;
  footingBars: number;
  footingBarSize: number;
  concretePsi: number;
  stemAboveGradeIn: number;
  stemWidthIn: number;
  keyway: boolean;
}

export interface Roof {
  pitchRise: number;
  pitchRun: number;
  overhangIn: number;
  ridgeAlong: "x";
}

export interface Heating {
  appliance: string;
  ratedBtuH: number;
}

export interface Project {
  id: string;
  name: string;
  units: "in";
  sourceImage: string | null;
  observations: string[];
  widthIn: number;
  depthIn: number;
  storeys: number;
  wallHeightIn: number;
  bondBeamIn: number;
  site: Site;
  envelope: Envelope;
  foundation: Foundation;
  roof: Roof;
  heating: Heating;
  serviceAmps: number;
  walls: Wall[];
  openings: Opening[];
  rooms: Room[];
  fixtures: Fixture[];
  loads: ElectricalLoad[];
  assumptions: Assumption[];
  schedules: {
    roomAreasSqFt: Record<string, number>;
    electricalAreaSqFt: number;
    fixtureCount: number;
  };
}

export interface Sheet {
  id: string;
  number: string;
  title: string;
  svg: string;
}

export interface TakeoffLine {
  item: string;
  quantity: number;
  unit: string;
  basis: string;
}

export interface Bundle {
  project: Project;
  checks: Check[];
  sheets: Sheet[];
  takeoff: TakeoffLine[];
  reportMarkdown: string;
}
