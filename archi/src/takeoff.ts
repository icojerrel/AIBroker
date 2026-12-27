import { exteriorWalls, openingAreaSqFt, roofPlanAreaSqFt, roofSlopeFactor, wallById } from "./geometry.js";
import type { Project, TakeoffLine } from "./types.js";
import { round1, round2 } from "./units.js";

export function materialTakeoff(project: Project): TakeoffLine[] {
  const lines: TakeoffLine[] = [];
  const add = (item: string, quantity: number, unit: string, basis: string) => {
    lines.push({ item, quantity: round2(quantity), unit, basis });
  };

  let earthCuFt = 0;
  let earthLengthFt = 0;
  for (const wall of project.walls) {
    if (wall.role === "interior-frame") continue;
    let volume = wall.length * wall.thickness * wall.heightIn;
    for (const opening of project.openings.filter((item) => item.wallId === wall.id)) {
      if (opening.sill >= wall.heightIn) continue;
      volume -= opening.width * wall.thickness * Math.min(opening.height, wall.heightIn - opening.sill);
    }
    earthCuFt += volume / 1728;
    earthLengthFt += wall.length / 12;
  }
  const exterior = exteriorWalls(project);
  const cornerThickness = exterior[0]?.thickness ?? 0;
  earthCuFt -= (4 * cornerThickness * cornerThickness * project.wallHeightIn) / 1728;

  const perimeterFt = (2 * (project.widthIn + project.depthIn)) / 12;
  const footingCuYd =
    (perimeterFt * (project.foundation.footingWidthIn / 12) * (project.foundation.footingThicknessIn / 12)) / 27;
  const stemCuYd =
    (perimeterFt * (project.foundation.stemWidthIn / 12) * ((project.foundation.stemAboveGradeIn + 12) / 12)) / 27;
  const roofSqFt = roofPlanAreaSqFt(project) * roofSlopeFactor(project);
  const floorSqFt = (project.widthIn * project.depthIn) / 144;
  const windows = project.openings.filter((item) => item.kind === "window");
  const doors = project.openings.filter((item) => item.kind === "door");

  add("Gestabiliseerde gestampte aarde", earthCuFt / 27, "yd3", "Wandvolume min openingen onder de ringbalk");
  add("Aardewand, lengte", earthLengthFt, "ft", "Buitenwanden plus aarde binnenwand");
  add("Buitenisolatie wand", exteriorWalls(project).reduce((sum, wall) => sum + (wall.length * wall.heightIn) / 144, 0), "sq ft", "Bruto buitengeveloppervlak");
  add(
    "Ringbalk beton",
    ((exteriorWalls(project).reduce((sum, wall) => sum + (wall.length / 12) * (wall.thickness / 12), 0) - (4 * cornerThickness * cornerThickness) / 144) * (project.bondBeamIn / 12)) / 27,
    "yd3",
    "Elke buitenwand maal eigen dikte maal ringbalkhoogte",
  );
  add("Wapening ringbalk #4", perimeterFt * 2, "ft", "Twee doorgaande staven, screening");
  add("Funderingstrook beton", footingCuYd, "yd3", "Omtrek maal aangenomen strookmaat");
  add("Wapening fundering #4", perimeterFt * project.foundation.footingBars, "ft", `${project.foundation.footingBars} doorgaande staven`);
  add("Stamwand beton", stemCuYd, "yd3", "Omtrek maal stamwand, inclusief 12 inch onder maaiveld aangenomen");
  add("Vloerplaat", floorSqFt, "sq ft", "Buitenmaat van het huis");
  add("Dakbeschot", roofSqFt, "sq ft", "Dakvlak inclusief overstek en helling");
  add("Dakisolatie", roofSqFt, "sq ft", `R-${project.envelope.roofInsulationR}`);
  add("Dakbedekking", roofSqFt, "sq ft", "Zelfde vlak als het dakbeschot");
  add("Gordingen of sporen", (Math.ceil(project.widthIn / 24) + 1) * 2, "st", "H.o.h. 24 inch, twee dakvlakken, inclusief de eindsporen");
  add("Zoldervloer balken", Math.ceil(project.rooms.find((room) => room.id === "R-LOFT")!.w / 16) + 1, "st", "H.o.h. 16 inch over de zolderbreedte, inclusief de eindbalk");
  add("Ramen", windows.length, "st", windows.map((item) => item.id).join(", "));
  add("Raamoppervlak", windows.reduce((sum, item) => sum + openingAreaSqFt(item), 0), "sq ft", "Ruwe openingen");
  add("Deuren", doors.length, "st", "Buitendeur");
  add("Binnendeur", 3, "st", "Slaapkamer, badkamer, keuken; aangenomen");
  add("Sanitair", project.fixtures.length, "st", project.fixtures.map((item) => item.kind).join(", "));
  add("Houtkachel", 1, "st", `${project.heating.ratedBtuH} Btu/h nominaal, aangenomen`);
  add("Rookgasafvoer", 1, "st", "Lengte volgt uit de doorsnede; nog niet uitgewerkt");
  add("Elektra groepenkast", 1, "st", `${project.serviceAmps} A`);
  add("Lateien boven openingen", project.openings.filter((item) => item.sill < project.wallHeightIn).length, "st", "Eén latei per opening in de aardewand");

  for (const wall of exteriorWalls(project)) {
    add(`Wand ${wall.name}`, round1(wall.length / 12), "ft", `${wall.thickness} inch dik, ${wall.heightIn} inch hoog`);
  }

  const mid = wallById(project, "W-M");
  add("Middenwand aarde", mid.length / 12, "ft", `${mid.thickness} inch, zijdelingse steun`);
  add("Scheidingswanden hout", project.walls.filter((wall) => wall.role === "interior-frame").reduce((sum, wall) => sum + wall.length / 12, 0), "ft", "4,5 inch frame");
  add("Hemelwaterafvoer", 4, "st", "Aangenomen, één per hoek");
  add("Dorpels en waterslagen", windows.length + doors.length, "st", "Eén per buitenopening");

  return lines;
}
