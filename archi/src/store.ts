import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildBundle, writeBundle } from "./bundle.js";
import { buildHouse, type HouseBrief } from "./model.js";
import type { Bundle, Project } from "./types.js";

const ROOT = path.resolve(process.cwd(), ".projects");

export function projectDir(id: string): string {
  return path.join(ROOT, id);
}

export async function saveProject(project: Project): Promise<Bundle> {
  const bundle = buildBundle(project);
  await mkdir(projectDir(project.id), { recursive: true });
  await writeFile(path.join(projectDir(project.id), "project.json"), JSON.stringify(project, null, 2));
  return bundle;
}

export async function loadProject(id: string): Promise<Project> {
  const raw = await readFile(path.join(projectDir(id), "project.json"), "utf8");
  return JSON.parse(raw) as Project;
}

export async function createFromBrief(brief: HouseBrief & { id?: string }): Promise<Bundle> {
  const project = buildHouse(brief);
  if (brief.id) project.id = brief.id;
  return saveProject(project);
}

export async function exportProject(id: string): Promise<string> {
  const project = await loadProject(id);
  const bundle = buildBundle(project);
  const out = path.join(projectDir(id), "export");
  await writeBundle(bundle, out);
  return out;
}
