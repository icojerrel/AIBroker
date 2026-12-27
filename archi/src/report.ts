import { checkSummary } from "./checks.js";
import type { Check, Project, TakeoffLine } from "./types.js";
import { DISCLAIMER } from "./types.js";
import { plainHeading } from "./units.js";

export function renderReport(project: Project, checks: Check[], takeoff: TakeoffLine[]): string {
  const summary = checkSummary(checks);
  const lines = [
    `# ${plainHeading(project.name)}`,
    "",
    DISCLAIMER,
    "",
    "Deze bundel is een schematische screening. Hij vervangt geen Revit-model, geen constructieberekening en geen controle door een bevoegde ontwerper.",
    "",
    "## Samenvatting",
    "",
    `- Geslaagd: ${summary.pass}`,
    `- Afgekeurd: ${summary.fail}`,
    `- Aangenomen: ${summary.assumed}`,
    `- Open: ${summary.open}`,
    `- Materialen: ${takeoff.length} regels`,
    "",
    "## Controles",
    "",
  ];
  for (const check of checks) {
    lines.push(`- **${check.status}** — ${check.title} (${check.reference}): ${check.detail}`);
  }
  lines.push("", "## Materialen", "");
  for (const line of takeoff) {
    lines.push(`- ${line.item}: ${line.quantity} ${line.unit}. ${line.basis}`);
  }
  lines.push("");
  return lines.join("\n");
}
