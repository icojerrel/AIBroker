import { electricalScreen, heatLoss } from "./energy.js";
import {
  conditionedAreaSqFt,
  cornerClearance,
  exteriorWalls,
  maxSupportGap,
  netClearSqFt,
  openingsOn,
  pierBetween,
  roomAreaSqFt,
  wallById,
} from "./geometry.js";
import type { Check, Project } from "./types.js";
import { feetInches, round1 } from "./units.js";

export function runChecks(project: Project): Check[] {
  const checks: Check[] = [];
  const add = (check: Check) => checks.push(check);

  add({
    id: "scope",
    title: "Status van deze bundel",
    reference: "Prototype",
    status: "open",
    detail: "Dit is een schematische screening. Het is geen Revit-model, geen berekening voor een vergunning en niet geschikt voor uitvoering.",
  });

  for (const assumption of project.assumptions) {
    add({
      id: `assume-${assumption.id}`,
      title: "Aangenomen invoer",
      reference: "Bronbeeld",
      status: "assumed",
      detail: assumption.text,
    });
  }

  add({
    id: "storeys",
    title: "Hoogstens twee bouwlagen in gestampte aarde",
    reference: "14.7.4.12 NMAC",
    status: project.storeys <= 2 ? "pass" : "fail",
    detail: `Model heeft ${project.storeys} bouwlagen, begane grond plus zolder.`,
  });

  if (project.storeys === 2) {
    add({
      id: "seal",
      title: "Constructieve stukken van een woning met twee lagen",
      reference: "14.7.4.12 NMAC",
      status: "open",
      detail: "Bij twee lagen gestampte aarde moeten de constructieve stukken door een in New Mexico geregistreerde architect of ingenieur worden ontworpen en gewaarmerkt. Dit prototype doet dat niet.",
    });
  }

  for (const wall of exteriorWalls(project)) {
    add({
      id: `thick-${wall.id}`,
      title: `Dikte buitenwand ${wall.name}`,
      reference: "14.7.4.12 NMAC",
      status: wall.thickness >= 18 ? "pass" : "fail",
      detail: `${wall.thickness} inch. Minimum voor een buitenwand van gestampte aarde is 18 inch, tenzij de trombe-uitzondering geldt. Die uitzondering is hier niet toegepast.`,
    });

    const maxHeight = wall.thickness >= 18 ? 144 : wall.thickness >= 14 ? 144 : 120;
    add({
      id: `height-${wall.id}`,
      title: `Wandhoogte ${wall.name}`,
      reference: "14.7.4.8 NMAC tabel 1",
      status: wall.heightIn <= maxHeight && project.site.sds <= 0.4 ? "pass" : "fail",
      detail: `Hoogte tot onderkant ringbalk ${wall.heightIn} inch. Bij de aangenomen Sds ${project.site.sds} geeft de screening voor 18 inch een maximum van 144 inch.`,
    });

    if (wall.thickness >= 18 && wall.thickness < 24) {
      const gap = maxSupportGap(project, wall);
      add({
        id: `brace-${wall.id}`,
        title: `Zijdelingse steun ${wall.name}`,
        reference: "14.7.4.12 NMAC",
        status: gap <= 24 * 12 ? "pass" : "fail",
        detail: `Grootste afstand tussen steunen is ${feetInches(gap)}. Maximum is 24 voet.`,
      });
    }

    const openings = openingsOn(project, wall.id).filter((opening) => opening.sill < wall.heightIn);
    for (const opening of openings) {
      const clear = cornerClearance(wall, opening);
      add({
        id: `corner-${opening.id}`,
        title: `Opening ${opening.id} vanaf de hoek`,
        reference: "14.7.4.12 NMAC",
        status: clear >= 36 ? "pass" : "fail",
        detail: `${feetInches(clear)} tot de dichtstbijzijnde hoek. Bij wanden van 18 tot 24 inch is 3 voet vereist.`,
      });
    }
    for (let i = 1; i < openings.length; i++) {
      const pier = pierBetween(openings[i - 1], openings[i]);
      const areaSqFt = (pier * wall.thickness) / 144;
      add({
        id: `pier-${openings[i - 1].id}-${openings[i].id}`,
        title: `Penant tussen ${openings[i - 1].id} en ${openings[i].id}`,
        reference: "14.7.4.12 NMAC",
        status: pier >= 18 && areaSqFt >= 3 ? "pass" : "fail",
        detail: `Penant ${feetInches(pier)} breed, ${round1(areaSqFt)} sq ft. Minimum 18 inch en 3 sq ft.`,
      });
    }
  }

  for (const wall of project.walls.filter((item) => item.role === "interior-earth")) {
    add({
      id: `earth-in-${wall.id}`,
      title: `Dikte binnenwand ${wall.name}`,
      reference: "14.7.4.12 NMAC",
      status: wall.thickness >= 12 ? "pass" : "open",
      detail: `${wall.thickness} inch. De gepubliceerde tekst noemt 2 inch; deze screening houdt 12 inch aan tot de tekst bij de gemeente is nagevraagd.`,
    });
  }

  add({
    id: "bond",
    title: "Doorgaande ringbalk",
    reference: "14.7.4.17 NMAC",
    status: "open",
    detail: `Ringbalkhoogte ${project.bondBeamIn} inch is vastgelegd. Betonsterkte, wapening, breedte en doorgaande koppeling staan niet in het model en blijven open.`,
  });

  const foundation = project.foundation;
  const wallThickness = Math.max(...exteriorWalls(project).map((wall) => wall.thickness));
  add({
    id: "footing",
    title: "Fundering onder aardewanden",
    reference: "14.7.4.13 NMAC",
    status:
      foundation.footingWidthIn >= foundation.stemWidthIn &&
      foundation.footingThicknessIn >= 10 &&
      foundation.footingBars >= 3 &&
      foundation.footingBarSize >= 4 &&
      foundation.concretePsi >= 2500 &&
      foundation.stemAboveGradeIn >= 6 &&
      foundation.stemWidthIn >= wallThickness &&
      foundation.keyway
        ? "pass"
        : "fail",
    detail: `Strook ${foundation.footingWidthIn} inch breed en ${foundation.footingThicknessIn} inch dik, ${foundation.footingBars} staven #${foundation.footingBarSize}, ${foundation.concretePsi} psi, stamwand ${foundation.stemWidthIn} inch breed en ${foundation.stemAboveGradeIn} inch boven maaiveld, inkassing ${foundation.keyway ? "aanwezig" : "afwezig"}.`,
  });

  add({
    id: "first-lift",
    title: "Eerste laag gestampte aarde",
    reference: "14.7.4.12 NMAC",
    status: "open",
    detail: "De eerste laag moet gestabiliseerd zijn of uit beton van minimaal 2500 psi bestaan en minstens 3,5 inch boven de afgewerkte vloer uitkomen. Dat staat op het detail, maar is niet in het werk gecontroleerd.",
  });

  for (const room of project.rooms) {
    const area = roomAreaSqFt(room);
    const scheduled = project.schedules.roomAreasSqFt[room.id];
    add({
      id: `sched-${room.id}`,
      title: `Ruimtestaat ${room.name}`,
      reference: "Consistentie",
      status: scheduled !== undefined && Math.abs(scheduled - area) < 0.15 ? "pass" : "fail",
      detail: `Geometrie ${round1(area)} sq ft, staat ${scheduled ?? "ontbreekt"} sq ft.`,
    });

    if (room.habitable) {
      const minDim = Math.min(room.w, room.h);
      add({
        id: `area-${room.id}`,
        title: `Oppervlak ${room.name}`,
        reference: "IRC 2021 R304.1",
        status: room.use === "kitchen" || area >= 70 ? "pass" : "fail",
        detail: `${round1(area)} sq ft. Bewoonbare ruimte minimaal 70 sq ft, keuken uitgezonderd.`,
      });
      add({
        id: `dim-${room.id}`,
        title: `Kleinste maat ${room.name}`,
        reference: "IRC 2021 R304.2",
        status: room.use === "kitchen" || minDim >= 84 ? "pass" : "fail",
        detail: `${feetInches(minDim)}. Minimum 7 voet, keuken uitgezonderd.`,
      });
      add({
        id: `ceil-${room.id}`,
        title: `Plafondhoogte ${room.name}`,
        reference: "IRC 2021 R305.1",
        status: room.level === "loft" ? "open" : room.ceilingIn >= 84 ? "pass" : "fail",
        detail:
          room.level === "loft"
            ? `Zolderplafond is hellend. De screening gebruikt ${feetInches(room.ceilingIn)} als hoogte in het midden. De 5-voet- en 50-procentregel is niet vlak voor vlak uitgerekend.`
            : `${feetInches(room.ceilingIn)}. Bewoonbare ruimte minimaal 7 voet.`,
      });
    }

    if (room.use === "bath") {
      add({
        id: `ceil-${room.id}`,
        title: `Plafondhoogte ${room.name}`,
        reference: "IRC 2021 R305.1",
        status: room.ceilingIn >= 80 ? "pass" : "fail",
        detail: `${feetInches(room.ceilingIn)}. Badkamer minimaal 6 voet 8 inch.`,
      });
    }

    if (room.sleeping) {
      const egress = project.openings.filter((opening) => {
        const wall = project.walls.find((item) => item.id === opening.wallId);
        return opening.roomId === room.id && opening.egress && wall?.role === "exterior";
      });
      const ok = egress.some((opening) => {
        const gradeFloor = room.level === "ground";
        const minArea = gradeFloor ? 5 : 5.7;
        const sillAboveFloor = opening.sill - room.floorIn;
        return (
          netClearSqFt(opening) >= minArea &&
          opening.netClearHeight >= 24 &&
          opening.netClearWidth >= 20 &&
          sillAboveFloor <= 44
        );
      });
      add({
        id: `egress-${room.id}`,
        title: `Noodopening ${room.name}`,
        reference: "IRC 2021 R310",
        status: ok ? "pass" : "fail",
        detail: ok
          ? `Minstens één noodraam haalt de screening: netto ${egress.map((item) => `${round1(netClearSqFt(item))} sq ft`).join(", ")}.`
          : "Geen noodraam haalt netto 5,7 sq ft, of 5 sq ft op de begane grond, met 24 inch hoogte en 20 inch breedte.",
      });
    }
  }

  if (project.rooms.some((room) => room.level === "loft")) {
    add({
      id: "loft-slope",
      title: "Hellend plafond op de zolder",
      reference: "IRC 2021 R305.1",
      status: "open",
      detail: "De zolder heeft een hellend dak. Welk deel van het vloeroppervlak 7 voet en 5 voet haalt, moet op de doorsnede door een controleur worden nagemeten.",
    });
  }

  const entry = project.openings.find((opening) => {
    const wall = project.walls.find((item) => item.id === opening.wallId);
    return opening.kind === "door" && wall?.role === "exterior" && opening.netClearWidth >= 32 && opening.netClearHeight >= 78;
  });
  add({
    id: "egress-door",
    title: "Toegangsdeur",
    reference: "IRC 2021 R311.2",
    status: entry ? "pass" : "fail",
    detail: entry
      ? `${entry.id} netto ${entry.netClearWidth} bij ${entry.netClearHeight} inch. Vereist 32 bij 78 inch.`
      : "Geen buitendeur haalt netto 32 bij 78 inch.",
  });

  const area = conditionedAreaSqFt(project);
  add({
    id: "elec-area",
    title: "Oppervlak op de elektraberekening",
    reference: "Consistentie",
    status: Math.abs(project.schedules.electricalAreaSqFt - area) < 0.15 ? "pass" : "fail",
    detail: `Elektrablad gebruikt ${project.schedules.electricalAreaSqFt} sq ft, som van de ruimten is ${round1(area)} sq ft.`,
  });

  const electric = electricalScreen(project);
  add({
    id: "elec-load",
    title: "Elektrische belasting, screening",
    reference: "Screening, geen volledige NEC-berekening",
    status:
      Math.abs(project.schedules.electricalAreaSqFt - area) < 0.15 && electric.totalVa <= electric.serviceVa
        ? "pass"
        : "fail",
    detail: `${electric.totalVa} VA uit het geometrische oppervlak ${round1(electric.areaSqFt)} sq ft, tegen een aansluiting van ${project.serviceAmps} A, ${electric.serviceVa} VA. Algemene verlichting gerekend als 3 VA per sq ft.`,
  });

  add({
    id: "fixtures",
    title: "Aantal sanitaire toestellen",
    reference: "Consistentie",
    status: project.schedules.fixtureCount === project.fixtures.length ? "pass" : "fail",
    detail: `Staat ${project.schedules.fixtureCount}, model ${project.fixtures.length}. Afvoer-eenheden zijn niet berekend en blijven open.`,
  });

  add({
    id: "dfu",
    title: "Afvoerberekening",
    reference: "Niet uitgevoerd",
    status: "open",
    detail: "Het prototype telt toestellen en tekent een schema. Het rekent geen afvoercapaciteit.",
  });

  const heat = heatLoss(project);
  add({
    id: "heat-loss",
    title: "Warmteverlies, screening",
    reference: "Aangenomen U-waarden",
    status: "assumed",
    detail: `Totaal ${heat.totalBtuH} Btu/h bij ${heat.deltaF} °F verschil. ${heat.notes.join(" ")}`,
  });
  add({
    id: "wood-heat",
    title: "Houtkachel tegen warmteverlies",
    reference: "Screening",
    status: project.heating.ratedBtuH >= heat.totalBtuH ? "pass" : "fail",
    detail: `${project.heating.appliance} ${project.heating.ratedBtuH} Btu/h tegen screening ${heat.totalBtuH} Btu/h. Toestelkeuze, afstanden en verbrandingslucht blijven open.`,
  });

  const zone = project.site.climateZone;
  if (zone === 5) {
    const maxU = project.site.elevationFt > 4000 ? 0.32 : 0.3;
    add({
      id: "iecc-window",
      title: "Raam U-factor, klimaatzone 5",
      reference: "IECC 2021 tabel R402.1.2",
      status: project.envelope.windowU <= maxU ? "pass" : "fail",
      detail: `Opgegeven U ${project.envelope.windowU}. Maximum ${maxU} bij de aangenomen hoogte.`,
    });
    add({
      id: "iecc-shgc",
      title: "Zontoetreding ramen, klimaatzone 5",
      reference: "IECC 2021 tabel R402.1.2",
      status: project.envelope.windowShgc <= 0.4 ? "pass" : "fail",
      detail: `Opgegeven SHGC ${project.envelope.windowShgc}. Maximum 0,40.`,
    });
    add({
      id: "iecc-roof",
      title: "Dakisolatie, klimaatzone 5",
      reference: "IECC 2021 tabel R402.1.3",
      status: project.envelope.roofInsulationR >= 60 ? "pass" : "fail",
      detail: `Opgegeven R-${project.envelope.roofInsulationR}. Minimum R-60.`,
    });
    add({
      id: "iecc-mass",
      title: "Massieve wand, klimaatzone 5",
      reference: "IECC 2021 tabel R402.1.3",
      status: project.envelope.wallInsulationR >= 17 ? "pass" : "fail",
      detail: `Opgegeven isolatie R-${project.envelope.wallInsulationR} op de aardewand. De screening gebruikt R-17, de strengste waarde uit 13/17, omdat de verdeling binnen en buiten nog niet is vastgelegd. Ongeïsoleerde gestampte aarde haalt dit niet.`,
    });
  } else {
    add({
      id: "iecc-zone",
      title: "Energiescreening buiten klimaatzone 5",
      reference: "IECC 2021",
      status: "open",
      detail: `Klimaatzone ${zone} is niet in deze prototype-tabellen opgenomen.`,
    });
  }

  add({
    id: "asce",
    title: "Wind- en sneeuwbelasting",
    reference: "ASCE 7",
    status: "open",
    detail: "Er is geen wind-, sneeuw- of seismische berekening. Dakopbouw en verankering zijn schematisch.",
  });
  add({
    id: "aci",
    title: "Betonberekening",
    reference: "ACI 318",
    status: "open",
    detail: "Fundering en ringbalk volgen de maatvoering uit 14.7.4 NMAC. Er is geen ACI 318-berekening van wapening of gronddruk.",
  });
  add({
    id: "soil",
    title: "Draagkracht van de bodem",
    reference: "Locatie",
    status: "open",
    detail: "Zonder sondering of bodemonderzoek blijft de strookbreedte een aanname.",
  });

  for (const opening of project.openings) {
    wallById(project, opening.wallId);
  }

  return checks;
}

export function checkSummary(checks: Check[]): Record<Check["status"], number> {
  return {
    pass: checks.filter((check) => check.status === "pass").length,
    fail: checks.filter((check) => check.status === "fail").length,
    assumed: checks.filter((check) => check.status === "assumed").length,
    open: checks.filter((check) => check.status === "open").length,
  };
}
