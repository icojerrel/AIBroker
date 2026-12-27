import { electricalScreen, heatLoss } from "../energy.js";
import { openingsOn, roomAreaSqFt, wallRect } from "../geometry.js";
import { materialTakeoff } from "../takeoff.js";
import type { Check, Project, Sheet, Wall } from "../types.js";
import { feetInches, round1 } from "../units.js";
import { line, rect, sheetSvg, text } from "./svg.js";

interface PlanMap {
  x: (inches: number) => number;
  y: (inches: number) => number;
  s: number;
}

export function renderSheets(project: Project, checks: Check[]): Sheet[] {
  const sheets: Array<Omit<Sheet, "svg"> & { body: string }> = [
    { id: "cover", number: "A-001", title: "Voorblad en bladenlijst", body: cover(project) },
    { id: "site", number: "A-101", title: "Terrein", body: sitePlan(project) },
    { id: "ground", number: "A-102", title: "Plattegrond begane grond", body: floorPlan(project, "ground") },
    { id: "loft", number: "A-103", title: "Zolderplattegrond", body: floorPlan(project, "loft") },
    { id: "roof", number: "A-104", title: "Dakplattegrond", body: roofPlan(project) },
    { id: "elev", number: "A-201", title: "Gevels", body: elevations(project) },
    { id: "sect", number: "A-301", title: "Doorsneden", body: sections(project) },
    { id: "wall", number: "A-401", title: "Wandopbouw", body: wallAssembly(project) },
    { id: "det1", number: "A-501", title: "Details 1 tot 4", body: details(project, 0) },
    { id: "det2", number: "A-502", title: "Details 5 tot 8", body: details(project, 4) },
    { id: "found", number: "S-101", title: "Fundering en houtconstructie", body: foundation(project) },
    { id: "plumb", number: "P-101", title: "Water en riolering", body: plumbing(project) },
    { id: "elec", number: "E-101", title: "Elektrische belasting", body: electrical(project) },
    { id: "heat", number: "M-101", title: "Houtverwarming en warmteverlies", body: heating(project) },
    { id: "sched", number: "A-601", title: "Ruimte- en kozijnstaat", body: schedules(project) },
    { id: "takeoff", number: "A-602", title: "Materialenlijst", body: takeoffSheet(project) },
    { id: "checks", number: "A-603", title: "Controlerapport", body: checkSheet(checks) },
  ];
  return sheets.map((sheet) => ({
    id: sheet.id,
    number: sheet.number,
    title: sheet.title,
    svg: sheetSvg(sheet.number, sheet.title, project.name, sheet.body),
  }));
}

export function sourceImageSvg(project: Project): string {
  const body = `
    ${rect(180, 520, 640, 280, "#c4a574", "#5c4632", 2)}
    <polygon points="140,520 500,250 860,520" fill="#6e4b32" stroke="#1d1a16" stroke-width="2"/>
    ${rect(250, 640, 70, 160, "#3d2a1c")}
    ${rect(380, 600, 110, 90, "#d7e4ea", "#1d1a16")}
    ${rect(560, 600, 90, 90, "#d7e4ea", "#1d1a16")}
    ${text(180, 860, "Bronbeeld voor de demo: eenvoudig huis van gestampte aarde", 22)}
    ${text(180, 890, "Geen foto en geen maatvaste opname. Maten in het model zijn aannames.", 16)}
  `;
  return sheetSvg("BRON", "Bronbeeld", project.name, body);
}

function planMap(project: Project, ox: number, oy: number, boxW: number, boxH: number): PlanMap {
  const s = Math.min(boxW / project.widthIn, boxH / project.depthIn);
  return {
    s,
    x: (inches) => ox + inches * s,
    y: (inches) => oy + (project.depthIn - inches) * s,
  };
}

function cover(project: Project): string {
  const rows = [
    "A-101 Terrein",
    "A-102 Plattegrond begane grond",
    "A-103 Zolderplattegrond",
    "A-104 Dakplattegrond",
    "A-201 Gevels",
    "A-301 Doorsneden",
    "A-401 Wandopbouw",
    "A-501 Details 1 tot 4",
    "A-502 Details 5 tot 8",
    "S-101 Fundering en houtconstructie",
    "P-101 Water en riolering",
    "E-101 Elektrische belasting",
    "M-101 Houtverwarming en warmteverlies",
    "A-601 Ruimte- en kozijnstaat",
    "A-602 Materialenlijst",
    "A-603 Controlerapport",
  ];
  return `
    ${text(80, 120, project.name, 42)}
    ${text(80, 160, "Schematische tekeningenbundel uit één bronbeeld en een programma van eisen", 18)}
    ${text(80, 200, `Buitenmaat ${feetInches(project.widthIn)} × ${feetInches(project.depthIn)}`, 16)}
    ${text(80, 226, `Wanden gestampte aarde, buiten ${project.walls.find((wall) => wall.role === "exterior")?.thickness} inch`, 16)}
    ${rows.map((row, index) => text(80, 280 + index * 28, row, 16)).join("")}
    ${text(900, 280, "Waarnemingen uit het bronbeeld", 18)}
    ${project.observations.map((note, index) => text(900, 320 + index * 48, note, 15)).join("")}
    ${text(900, 520, "Wat de afbeelding niet laat zien, staat als aanname in het rapport.", 15)}
  `;
}

function drawWalls(project: Project, map: PlanMap, roles?: Wall["role"][]): string {
  return project.walls
    .filter((wall) => !roles || roles.includes(wall.role))
    .map((wall) => {
      const box = wallRect(wall);
      const fill = wall.role === "interior-frame" ? "#d9d1c3" : "#c4a574";
      return rect(map.x(box.x), map.y(box.y + box.h), box.w * map.s, box.h * map.s, fill, "#3f3428", 1);
    })
    .join("");
}

function drawOpenings(project: Project, map: PlanMap, level: "ground" | "loft"): string {
  return project.openings
    .filter((opening) => (level === "loft" ? opening.roomId === "R-LOFT" : opening.roomId !== "R-LOFT"))
    .map((opening) => {
      const wall = project.walls.find((item) => item.id === opening.wallId)!;
      const fill = opening.kind === "door" ? "#f4f0e6" : "#d5e4ec";
      if (wall.axis === "h") {
        const x = wall.x + opening.offset;
        return rect(map.x(x), map.y(wall.y + wall.thickness), opening.width * map.s, wall.thickness * map.s, fill, "#1d4e6b", 1);
      }
      const y = wall.y + opening.offset;
      return rect(map.x(wall.x), map.y(y + opening.width), wall.thickness * map.s, opening.width * map.s, fill, "#1d4e6b", 1);
    })
    .join("");
}

function floorPlan(project: Project, level: "ground" | "loft"): string {
  const map = planMap(project, 120, 120, 980, 780);
  const rooms = project.rooms.filter((room) => room.level === level);
  const roomDraw = rooms
    .map((room) => {
      const cx = map.x(room.x + room.w / 2);
      const cy = map.y(room.y + room.h / 2);
      return `${text(cx, cy, room.name, 16, "middle")}${text(cx, cy + 20, `${round1(roomAreaSqFt(room))} sq ft`, 13, "middle")}`;
    })
    .join("");
  const note =
    level === "loft"
      ? "Zolder ligt boven de westelijke beuk. De oostelijke beuk blijft vide; dat is een aanname."
      : "Maten in inch op het model, hier getoond als voet en inch. Noord wijst naar boven.";
  return `
    ${drawWalls(project, map, level === "loft" ? ["exterior", "interior-earth"] : undefined)}
    ${drawOpenings(project, map, level)}
    ${roomDraw}
    ${text(120, 940, note, 15)}
    ${text(120, 100, `Schaal past op het blad, buitenmaat ${feetInches(project.widthIn)} × ${feetInches(project.depthIn)}`, 14)}
    ${line(1180, 200, 1180, 140, "#1d1a16", 2)}
    ${text(1180, 128, "N", 16, "middle")}
  `;
}

function roofPlan(project: Project): string {
  const map = planMap(project, 160, 140, 1000, 760);
  const over = project.roof.overhangIn;
  const x = map.x(-over);
  const y = map.y(project.depthIn + over);
  const w = (project.widthIn + over * 2) * map.s;
  const h = (project.depthIn + over * 2) * map.s;
  const ridgeY = map.y(project.depthIn / 2);
  return `
    ${rect(x, y, w, h, "#efe6d6", "#1d1a16", 1.5)}
    ${line(x, ridgeY, x + w, ridgeY, "#7a2e1f", 2)}
    ${text(x + w / 2, ridgeY - 12, "Nok", 14, "middle")}
    ${text(160, 960, `Overstek ${feetInches(over)}, helling ${project.roof.pitchRise}:${project.roof.pitchRun}. Hemelwater naar de vier hoeken, aangenomen.`, 15)}
  `;
}

function sitePlan(project: Project): string {
  const s = 0.55;
  const ox = 140;
  const oy = 140;
  const siteW = project.site.widthIn * s;
  const siteH = project.site.depthIn * s;
  const hx = ox + project.site.houseX * s;
  const hy = oy + (project.site.depthIn - project.site.houseY - project.depthIn) * s;
  return `
    ${rect(ox, oy, siteW, siteH, "#e7efe4", "#1d1a16", 1.5)}
    ${rect(hx, hy, project.widthIn * s, project.depthIn * s, "#c4a574", "#1d1a16", 1.5)}
    ${text(hx + 8, hy + 24, project.name, 14)}
    ${rect(hx, hy + project.depthIn * s + 16, 80, 18, "#cfc6b8")}
    ${text(hx, hy + project.depthIn * s + 52, "Toegang, aangenomen", 13)}
    ${text(140, 980, `Kavel ${feetInches(project.site.widthIn)} × ${feetInches(project.site.depthIn)}. Erfgrenzen en peilen zijn niet gemeten.`, 15)}
  `;
}

function elevations(project: Project): string {
  const faces: Array<{ title: string; wallId: string; x: number; y: number }> = [
    { title: "Zuid", wallId: "W-S", x: 80, y: 100 },
    { title: "Noord", wallId: "W-N", x: 900, y: 100 },
    { title: "West", wallId: "W-W", x: 80, y: 540 },
    { title: "Oost", wallId: "W-E", x: 900, y: 540 },
  ];
  return faces.map((face) => elevation(project, face.title, face.wallId, face.x, face.y)).join("");
}

function elevation(project: Project, title: string, wallId: string, ox: number, oy: number): string {
  const wall = project.walls.find((item) => item.id === wallId)!;
  const s = Math.min(1.45, 680 / wall.length);
  const w = wall.length * s;
  const wallH = (project.wallHeightIn + project.bondBeamIn) * s;
  const base = oy + 340;
  const rise = (project.depthIn / 2) * (project.roof.pitchRise / project.roof.pitchRun) * s;
  const openings = openingsOn(project, wallId)
    .map((opening) => {
      const x = ox + opening.offset * s;
      const y = base - (opening.sill + opening.height) * s;
      return rect(x, y, opening.width * s, opening.height * s, opening.kind === "door" ? "#6b4a32" : "#d5e4ec", "#1d1a16", 1);
    })
    .join("");
  const gable =
    wall.axis === "v"
      ? `<polygon points="${ox},${base - wallH} ${ox + w / 2},${base - wallH - rise} ${ox + w},${base - wallH}" fill="#6e4b32" stroke="#1d1a16"/>`
      : rect(ox - 12, base - wallH - 16, w + 24, 16, "#6e4b32");
  return `
    ${text(ox, oy, title, 18)}
    ${rect(ox, base - wallH, w, wallH, "#c4a574", "#1d1a16", 1.2)}
    ${gable}
    ${openings}
    ${line(ox - 10, base, ox + w + 10, base, "#1d1a16", 1.5)}
    ${text(ox, base + 24, feetInches(wall.length), 13)}
  `;
}

function sections(project: Project): string {
  return (
    section(project, 70, project.depthIn, "Doorsnede A, over de diepte", false) +
    section(project, 880, project.widthIn, "Doorsnede B, langs de nok", true)
  );
}

function section(project: Project, ox: number, spanIn: number, title: string, alongRidge: boolean): string {
  const s = Math.min(1.7, 680 / spanIn);
  const base = 820;
  const depth = spanIn * s;
  const wallH = project.wallHeightIn * s;
  const thickness = project.walls.find((wall) => wall.role === "exterior")?.thickness ?? 18;
  const t = thickness * s;
  const rise = (project.depthIn / 2) * (project.roof.pitchRise / project.roof.pitchRun) * s;
  const loftY = base - 96 * s;
  const overhang = project.roof.overhangIn * s;
  const roof = alongRidge
    ? `${line(ox, base - wallH, ox, base - wallH - rise, "#1d1a16", 2)}${line(ox + depth, base - wallH, ox + depth, base - wallH - rise, "#1d1a16", 2)}${line(ox - overhang, base - wallH - rise, ox + depth + overhang, base - wallH - rise, "#1d1a16", 2)}`
    : `<polygon points="${ox - 16},${base - wallH} ${ox + depth / 2},${base - wallH - rise} ${ox + depth + 16},${base - wallH}" fill="none" stroke="#1d1a16" stroke-width="2"/>`;
  return `
    ${text(ox, 120, title, 18)}
    ${rect(ox, base, depth, 14, "#b7b1a6")}
    ${rect(ox, base - wallH, t, wallH, "#c4a574")}
    ${rect(ox + depth - t, base - wallH, t, wallH, "#c4a574")}
    ${rect(ox - 20, base + 14, depth + 40, 16, "#9aa0a6")}
    ${line(ox, loftY, ox + depth / 2, loftY, "#1d1a16", 2)}
    ${roof}
    ${text(ox, base + 56, `Zolderbalklaag schematisch op 8'-0\". Kap ${project.roof.pitchRise}:${project.roof.pitchRun}.`, 14)}
    ${text(ox, base + 78, `Wand ${thickness} inch, ringbalk, strookfundering. Geen constructieberekening.`, 14)}
  `;
}

function wallAssembly(project: Project): string {
  return `
    ${text(80, 120, "Buitenwand, van buiten naar binnen", 22)}
    ${rect(120, 180, 40, 520, "#d7c4a4")}
    ${rect(160, 180, 36, 520, "#efe6d6")}
    ${rect(196, 180, 150, 520, "#c4a574")}
    ${text(360, 220, `Buitenisolatie R-${project.envelope.wallInsulationR}, aangenomen`, 16)}
    ${text(360, 260, `Gestabiliseerde gestampte aarde, ${project.walls.find((wall) => wall.role === "exterior")?.thickness ?? 18} inch`, 16)}
    ${text(360, 300, "Eerste laag minstens 3,5 inch boven de vloer, open controlepunt", 16)}
    ${text(360, 340, "Ringbalk 6 inch, volle wanddikte", 16)}
    ${text(80, 760, "De isolatie is nodig om de massieve-wandwaarde voor klimaatzone 5 te screenen.", 15)}
    ${text(80, 786, "Een kale aardewand haalt die waarde in deze aanname niet.", 15)}
  `;
}

function details(project: Project, start: number): string {
  const items = [
    ["1 Fundering", "Strook 12 inch, 36 inch breed, 3 staven #4. Stamwand 8 inch boven maaiveld."],
    ["2 Wandvoet", "Inkassing 2 bij 6 inch in de stamwand. Eerste aardelaag gestabiliseerd."],
    ["3 Kozijn", "Opening blijft 3 voet uit de hoek. Latei boven de opening."],
    ["4 Ringbalk", "Beton 2500 psi, twee staven #4, volle breedte van de wand."],
    ["5 Zoldervloer", "Balklaag opgelegd op de ringbalk. Oplegging nog te detailleren."],
    ["6 Hoek", "Openingen niet binnen 3 voet van de buitenhoek, tenzij een steunbeer."],
    ["7 Dakvoet", "Overstek 18 inch. Verankering van het dak aan de ringbalk blijft open."],
    ["8 Knoop middenwand", "Aarde middenwand 12 inch, gekoppeld voor zijdelingse steun binnen 24 voet."],
  ];
  return items
    .slice(start, start + 4)
    .map((item, index) => {
      const col = index % 2;
      const row = Math.floor(index / 2);
      const x = 80 + col * 780;
      const y = 140 + row * 400;
      return `
        ${rect(x, y, 720, 340, "#fffaf2", "#1d1a16", 1)}
        ${text(x + 24, y + 40, item[0], 22)}
        ${text(x + 24, y + 80, item[1], 16)}
        ${rect(x + 40, y + 120, 180, 160, "#c4a574")}
        ${rect(x + 20, y + 270, 220, 28, "#9aa0a6")}
        ${text(x + 280, y + 180, project.name, 14)}
        ${text(x + 280, y + 210, "Schematisch detail", 14)}
      `;
    })
    .join("");
}

function foundation(project: Project): string {
  const map = planMap(project, 100, 140, 860, 700);
  return `
    ${drawWalls(project, map, ["exterior", "interior-earth"])}
    ${text(100, 900, `Strook ${project.foundation.footingWidthIn} inch breed, ${project.foundation.footingThicknessIn} inch dik.`, 15)}
    ${text(1040, 180, "Houtconstructie", 20)}
    ${text(1040, 220, `Kap ${project.roof.pitchRise}:${project.roof.pitchRun}`, 16)}
    ${text(1040, 250, "Sporen h.o.h. 24 inch, aangenomen", 16)}
    ${text(1040, 280, "Zolderbalken h.o.h. 16 inch, aangenomen", 16)}
    ${text(1040, 310, "Doorsneden van hout zijn niet berekend.", 16)}
    ${text(1040, 360, "ASCE 7 en ACI 318 blijven open.", 16)}
  `;
}

function plumbing(project: Project): string {
  const map = planMap(project, 100, 140, 900, 700);
  const marks = project.fixtures
    .map((fixture, index) => {
      const room = project.rooms.find((item) => item.id === fixture.roomId)!;
      const x = map.x(room.x + 24 + index * 18);
      const y = map.y(room.y + 24);
      return `${rect(x, y, 14, 14, "#1d4e6b")}${text(x + 20, y + 12, fixture.kind, 12)}`;
    })
    .join("");
  return `
    ${drawWalls(project, map)}
    ${marks}
    ${text(1040, 180, "Toestellen", 20)}
    ${project.fixtures.map((fixture, index) => text(1040, 220 + index * 28, `${fixture.id} ${fixture.kind} in ${fixture.roomId}`, 15)).join("")}
    ${text(1040, 380, `Telling: ${project.fixtures.length}`, 16)}
    ${text(1040, 410, "Leidingloop en afvoercapaciteit zijn niet berekend.", 15)}
  `;
}

function electrical(project: Project): string {
  const screen = electricalScreen(project);
  return `
    ${text(80, 130, "Screening van de elektrische belasting", 24)}
    ${text(80, 180, `Oppervlak volgens de ruimtestaat: ${screen.areaSqFt} sq ft`, 18)}
    ${text(80, 214, `Algemene verlichting, 3 VA/sq ft: ${screen.lightingVa} VA`, 18)}
    ${project.loads.map((load, index) => text(80, 260 + index * 30, `${load.name}: ${load.va} VA`, 16)).join("")}
    ${text(80, 420, `Totaal ${screen.totalVa} VA`, 20)}
    ${text(80, 456, `Aansluiting ${project.serviceAmps} A × 240 V = ${screen.serviceVa} VA`, 18)}
    ${text(80, 510, "Dit is geen volledige berekening volgens de NEC of de IRC-verwijzing daarnaar.", 15)}
    ${text(80, 540, "Het oppervlak op dit blad moet gelijk zijn aan de som van de ruimten.", 15)}
  `;
}

function heating(project: Project): string {
  const heat = heatLoss(project);
  const rows = [
    `Temperatuurverschil: ${heat.deltaF} °F`,
    `Wanden: ${heat.wallBtuH} Btu/h`,
    `Dak: ${heat.roofBtuH} Btu/h`,
    `Ramen: ${heat.windowBtuH} Btu/h`,
    `Deuren: ${heat.doorBtuH} Btu/h`,
    `Infiltratie: ${heat.infiltrationBtuH} Btu/h`,
    `Totaal: ${heat.totalBtuH} Btu/h`,
    `${project.heating.appliance}: ${project.heating.ratedBtuH} Btu/h`,
  ];
  return `
    ${text(80, 130, "Warmteverlies en houtverwarming", 24)}
    ${rows.map((row, index) => text(80, 190 + index * 34, row, 18)).join("")}
    ${heat.notes.map((note, index) => text(80, 500 + index * 28, note, 15)).join("")}
  `;
}

function schedules(project: Project): string {
  const roomLines = project.rooms.map(
    (room, index) =>
      `${text(80, 160 + index * 28, `${room.id}  ${room.name}  ${round1(roomAreaSqFt(room))} sq ft  plafond ${feetInches(room.ceilingIn)}`, 15)}`,
  );
  const openingLines = project.openings.map(
    (opening, index) =>
      `${text(860, 160 + index * 28, `${opening.id}  ${opening.kind}  ${feetInches(opening.width)} × ${feetInches(opening.height)}  netto ${opening.netClearWidth}×${opening.netClearHeight}`, 14)}`,
  );
  return `
    ${text(80, 120, "Ruimtestaat", 20)}
    ${roomLines.join("")}
    ${text(860, 120, "Kozijnstaat", 20)}
    ${openingLines.join("")}
  `;
}

function takeoffSheet(project: Project): string {
  const lines = materialTakeoff(project);
  return `
    ${text(80, 120, `Materialenlijst, ${lines.length} regels`, 22)}
    ${lines
      .slice(0, 28)
      .map((lineItem, index) =>
        text(80, 160 + index * 26, `${lineItem.item}: ${lineItem.quantity} ${lineItem.unit}`, 14),
      )
      .join("")}
    ${text(900, 160, "Vervolg", 16)}
    ${lines
      .slice(28)
      .map((lineItem, index) =>
        text(900, 190 + index * 26, `${lineItem.item}: ${lineItem.quantity} ${lineItem.unit}`, 14),
      )
      .join("")}
  `;
}

function checkSheet(checks: Check[]): string {
  const fails = checks.filter((check) => check.status === "fail");
  const open = checks.filter((check) => check.status === "open" || check.status === "assumed");
  return `
    ${text(80, 120, "Controlerapport, samenvatting", 22)}
    ${text(80, 160, `Geslaagd ${checks.filter((check) => check.status === "pass").length}`, 16)}
    ${text(80, 186, `Afgekeurd ${fails.length}`, 16)}
    ${text(80, 212, `Aangenomen of open ${open.length}`, 16)}
    ${text(80, 260, "Afgekeurd", 18)}
    ${
      fails.length === 0
        ? text(80, 296, "Geen afkeuringen in deze screening.", 16)
        : fails.slice(0, 6).map((check, index) => text(80, 296 + index * 28, check.title, 16)).join("")
    }
    ${text(80, 500, "Open punten en aannames", 18)}
    ${open.slice(0, 16).map((check, index) => text(80, 536 + index * 24, check.title, 15)).join("")}
    ${text(80, 920, "De volledige toelichting per punt staat in report.md.", 15)}
  `;
}
