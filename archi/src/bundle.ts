import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { runChecks } from "./checks.js";
import { renderSheets, sourceImageSvg } from "./draw/sheets.js";
import { buildHouse, type HouseBrief } from "./model.js";
import { renderReport } from "./report.js";
import { materialTakeoff } from "./takeoff.js";
import type { Bundle, Project } from "./types.js";
import { escapeHtml } from "./units.js";

export function buildBundle(project: Project): Bundle {
  const checks = runChecks(project);
  const sheets = renderSheets(project, checks);
  const takeoff = materialTakeoff(project);
  return {
    project,
    checks,
    sheets,
    takeoff,
    reportMarkdown: renderReport(project, checks, takeoff),
  };
}

export function buildDemoBundle(brief: HouseBrief = {}): Bundle {
  return buildBundle(buildHouse(brief));
}

export async function writeBundle(bundle: Bundle, outDir: string): Promise<void> {
  await mkdir(outDir, { recursive: true });
  const sheetDir = path.join(outDir, "sheets");
  await mkdir(sheetDir, { recursive: true });
  await writeFile(path.join(outDir, "bronbeeld.svg"), sourceImageSvg(bundle.project));
  await writeFile(path.join(outDir, "project.json"), JSON.stringify(bundle.project, null, 2));
  await writeFile(path.join(outDir, "checks.json"), JSON.stringify(bundle.checks, null, 2));
  await writeFile(path.join(outDir, "report.md"), bundle.reportMarkdown);
  await writeFile(path.join(outDir, "takeoff.json"), JSON.stringify(bundle.takeoff, null, 2));
  for (const sheet of bundle.sheets) {
    await writeFile(path.join(sheetDir, `${sheet.number}.svg`), sheet.svg);
  }
  await writeFile(path.join(outDir, "index.html"), viewerHtml(bundle));
}

function viewerHtml(bundle: Bundle): string {
  const buttons = bundle.sheets
    .map(
      (sheet) =>
        `<button type="button" data-sheet="${sheet.number}">${sheet.number} ${sheet.title}</button>`,
    )
    .join("");
  const first = bundle.sheets[0];
  const name = escapeHtml(bundle.project.name);
  return `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>${name} — schematische bundel</title>
  <style>
    body { margin: 0; font-family: Georgia, serif; background: #1d1a16; color: #f4f0e6; }
    header { padding: 16px 20px; background: #7a2e1f; }
    header p { margin: 6px 0 0; }
    main { display: grid; grid-template-columns: 280px 1fr; min-height: calc(100vh - 88px); }
    nav { padding: 12px; overflow: auto; background: #2a261f; }
    nav button { display: block; width: 100%; text-align: left; margin: 0 0 6px; padding: 8px; border: 0; background: #3a342c; color: inherit; cursor: pointer; }
    nav button.active { background: #7a2e1f; }
    #stage { padding: 16px; overflow: auto; }
    #stage object { width: 100%; background: #f4f0e6; }
    .zoom { display: flex; gap: 8px; margin: 0 0 12px; }
    .zoom button { padding: 6px 10px; border: 0; background: #3a342c; color: inherit; cursor: pointer; }
    @media (max-width: 800px) { main { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <header>
    <strong>${name}</strong>
    <p>SCHEMATISCH — NIET VOOR UITVOERING — GEEN REVIT-BESTAND</p>
  </header>
  <main>
    <nav>${buttons}</nav>
    <div id="stage">
      <div class="zoom">
        <button type="button" id="zoom-out">Kleiner</button>
        <button type="button" id="zoom-in">Groter</button>
        <button type="button" id="zoom-fit">Passend</button>
      </div>
      <object id="sheet" data="sheets/${first.number}.svg" type="image/svg+xml" aria-label="${first.title}"></object>
    </div>
  </main>
  <script>
    const stage = document.getElementById("sheet");
    const buttons = [...document.querySelectorAll("nav button")];
    function show(number) {
      scale = 100;
      applyScale();
      stage.data = "sheets/" + number + ".svg";
      const selected = buttons.find((button) => button.dataset.sheet === number);
      stage.setAttribute("aria-label", selected ? selected.textContent : number);
      buttons.forEach((button) => button.classList.toggle("active", button.dataset.sheet === number));
    }
    buttons.forEach((button) => button.addEventListener("click", () => show(button.dataset.sheet)));
    let scale = 100;
    function applyScale() { stage.style.width = scale + "%"; }
    document.getElementById("zoom-in").addEventListener("click", () => { scale = Math.min(220, scale + 20); applyScale(); });
    document.getElementById("zoom-out").addEventListener("click", () => { scale = Math.max(60, scale - 20); applyScale(); });
    document.getElementById("zoom-fit").addEventListener("click", () => { scale = 100; applyScale(); });
    show(${JSON.stringify(first.number)});
  </script>
</body>
</html>`;
}
