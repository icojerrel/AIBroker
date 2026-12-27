#!/usr/bin/env node
/**
 * Schematic drawing-set MCP server.
 * Output is not a Revit file and not for construction.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { checkSummary, runChecks } from "./checks.js";
import { buildDemoBundle } from "./bundle.js";
import { createFromBrief, exportProject, loadProject, saveProject, withProjectLock } from "./store.js";
import { DISCLAIMER } from "./types.js";

const server = new McpServer({ name: "archi-agent-prototype", version: "0.1.0" });

function ok(text: string) {
  return { content: [{ type: "text" as const, text }] };
}

function fail(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return { content: [{ type: "text" as const, text: message }], isError: true };
}

server.tool(
  "archi_status",
  "Beschrijft wat deze server wel en niet doet.",
  {},
  async () =>
    ok(
      [
        DISCLAIMER,
        "MCP-server voor een schematische tekeningenbundel en een controlerapport.",
        "Geen koppeling met Revit. Geen bestand voor uitvoering.",
        "Maten die niet in de bron staan, worden als aanname vastgelegd.",
      ].join("\n"),
    ),
);

server.tool(
  "archi_start_demo",
  "Maakt het demoproject Casa Tierra en schrijft het model weg.",
  {
    sourceImage: z.string().optional().describe("Pad naar het bronbeeld, alleen als verwijzing"),
  },
  async ({ sourceImage }) => {
    try {
      const bundle = await createFromBrief({
        id: "casa-tierra",
        name: "Casa Tierra",
        sourceImage: sourceImage ?? null,
      });
      return ok(
        JSON.stringify(
          {
            disclaimer: DISCLAIMER,
            projectId: bundle.project.id,
            rooms: bundle.project.rooms.length,
            sheets: bundle.sheets.length,
            summary: checkSummary(bundle.checks),
          },
          null,
          2,
        ),
      );
    } catch (error) {
      return fail(error);
    }
  },
);

server.tool(
  "archi_create_project",
  "Bouwt een rechthoekig schematisch huis. Ontbrekende maten worden aangenomen en gerapporteerd.",
  {
    id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,40}$/),
    name: z.string().optional(),
    widthFt: z.number().positive().optional(),
    depthFt: z.number().positive().optional(),
    wallThicknessIn: z.number().positive().optional(),
    climateZone: z.number().optional(),
    elevationFt: z.number().optional(),
    sourceImage: z.string().optional(),
    observations: z.array(z.string()).optional(),
  },
  async (args) => {
    try {
      const bundle = await createFromBrief(args);
      return ok(JSON.stringify({ disclaimer: DISCLAIMER, projectId: bundle.project.id, summary: checkSummary(bundle.checks) }, null, 2));
    } catch (error) {
      return fail(error);
    }
  },
);

server.tool(
  "archi_record_observation",
  "Legt vast wat de agent op het bronbeeld ziet. Dit wijzigt de maten niet.",
  {
    projectId: z.string().regex(/^[a-z0-9][a-z0-9-]{0,40}$/),
    observation: z.string(),
  },
  async ({ projectId, observation }) => {
    try {
      const count = await withProjectLock(projectId, async () => {
        const project = await loadProject(projectId);
        project.observations.push(observation);
        await saveProject(project);
        return project.observations.length;
      });
      return ok(`Waarneming opgeslagen. Aantal: ${count}.`);
    } catch (error) {
      return fail(error);
    }
  },
);

server.tool(
  "archi_run_checks",
  "Draait de screening en geeft geslaagd, afgekeurd, aangenomen en open terug.",
  { projectId: z.string() },
  async ({ projectId }) => {
    try {
      const project = await loadProject(projectId);
      const checks = runChecks(project);
      return ok(JSON.stringify({ disclaimer: DISCLAIMER, summary: checkSummary(checks), checks }, null, 2));
    } catch (error) {
      return fail(error);
    }
  },
);

server.tool(
  "archi_export_bundle",
  "Schrijft SVG-bladen, het rapport en een viewer naar schijf.",
  { projectId: z.string() },
  async ({ projectId }) => {
    try {
      const out = await exportProject(projectId);
      return ok(`${DISCLAIMER}\nBundel geschreven naar ${out}`);
    } catch (error) {
      return fail(error);
    }
  },
);

server.tool(
  "archi_demo_report",
  "Geeft het demorapport terug zonder eerst een project op te slaan.",
  {},
  async () => ok(buildDemoBundle().reportMarkdown),
);

const transport = new StdioServerTransport();
await server.connect(transport);
