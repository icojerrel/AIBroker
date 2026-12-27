import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildBundle, writeBundle } from "./bundle.js";
import { buildHouse, type HouseBrief } from "./model.js";
import type { Bundle, Project } from "./types.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.projects");
const ID = /^[a-z0-9][a-z0-9-]{0,40}$/;
const locks = new Map<string, Promise<unknown>>();

export function projectDir(id: string): string {
  if (!ID.test(id)) throw new Error("Project-id moet uit kleine letters, cijfers en streepjes bestaan.");
  const dir = path.resolve(ROOT, id);
  const relative = path.relative(ROOT, dir);
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error("Project-id valt buiten de projectmap.");
  }
  return dir;
}

export async function withProjectLock<T>(id: string, work: () => Promise<T>): Promise<T> {
  const previous = locks.get(id) ?? Promise.resolve();
  let release: () => void = () => {};
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const queued = previous.then(() => current);
  locks.set(id, queued);
  await previous;
  try {
    return await work();
  } finally {
    release();
    if (locks.get(id) === queued) locks.delete(id);
  }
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
  if (brief.id !== undefined) project.id = brief.id;
  return saveProject(project);
}

export async function exportProject(id: string): Promise<string> {
  const project = await loadProject(id);
  const bundle = buildBundle(project);
  const out = path.join(projectDir(id), "export");
  await writeBundle(bundle, out);
  return out;
}
