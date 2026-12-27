import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildDemoBundle, writeBundle } from "./bundle.js";
import { checkSummary } from "./checks.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const demoDir = path.resolve(here, "../examples/casa-tierra");

async function demo(): Promise<void> {
  const bundle = buildDemoBundle({
    name: "Casa Tierra",
    widthFt: 36,
    depthFt: 24,
    wallThicknessIn: 18,
    climateZone: 5,
    elevationFt: 7000,
    sourceImage: "bronbeeld.svg",
  });
  await writeBundle(bundle, demoDir);
  const summary = checkSummary(bundle.checks);
  console.log(`Bladen: ${bundle.sheets.length}`);
  console.log(`Materialen: ${bundle.takeoff.length}`);
  console.log(`Geslaagd ${summary.pass}, afgekeurd ${summary.fail}, aangenomen ${summary.assumed}, open ${summary.open}`);
  console.log(`Geschreven naar ${demoDir}`);
  if (summary.fail > 0) {
    for (const check of bundle.checks.filter((item) => item.status === "fail")) {
      console.log(`FAIL ${check.id}: ${check.detail}`);
    }
    process.exitCode = 1;
  }
}

async function view(): Promise<void> {
  const root = demoDir;
  const server = createServer(async (req, res) => {
    const url = req.url ?? "/index.html";
    let decoded: string;
    try {
      const pathname = decodeURIComponent(url.split("?")[0] || "/");
      decoded = pathname === "/" ? "/index.html" : pathname;
    } catch {
      res.writeHead(400);
      res.end("Ongeldig pad");
      return;
    }
    const file = path.normalize(path.join(root, decoded));
    const relative = path.relative(root, file);
    if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
      res.writeHead(403);
      res.end();
      return;
    }
    try {
      const body = await readFile(file);
      const type = file.endsWith(".svg")
        ? "image/svg+xml"
        : file.endsWith(".html")
          ? "text/html; charset=utf-8"
          : file.endsWith(".json")
            ? "application/json"
            : "text/plain; charset=utf-8";
      res.writeHead(200, { "content-type": type });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end("Niet gevonden");
    }
  });
  server.listen(4177, "127.0.0.1", () => {
    console.log("Viewer: http://127.0.0.1:4177");
  });
}

const command = process.argv[2] ?? "demo";
if (command === "demo") await demo();
else if (command === "view") await view();
else {
  console.error("Gebruik: demo | view");
  process.exit(1);
}
