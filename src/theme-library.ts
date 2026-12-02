import { cp, lstat, mkdir, mkdtemp, readFile, readdir, rename, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { type Theme, validateTheme } from "./app/themes";

const bundled = join(import.meta.dir, "..", "themes");
type Warn = (message: string, data: Record<string, unknown>) => void;

function hasCode(error: unknown, code: string): boolean {
  return (error as NodeJS.ErrnoException).code === code;
}

async function seed(dir: string): Promise<void> {
  const entries = await readdir(dir).catch((error) => {
    if (!hasCode(error, "ENOENT")) throw error;
    return [];
  });
  if (entries.length > 0) return;

  await mkdir(dirname(dir), { recursive: true });
  const staging = await mkdtemp(join(dirname(dir), ".themes-"));
  try {
    await cp(bundled, staging, { recursive: true });
    await rename(staging, dir).catch((error) => {
      if (!hasCode(error, "ENOTEMPTY") && !hasCode(error, "EEXIST")) throw error;
    });
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

async function readThemeFile(path: string): Promise<string> {
  if (!(await lstat(path)).isFile()) throw new Error("Expected a regular file");
  return readFile(path, "utf8");
}

async function readTheme(dir: string, id: string, base?: Theme) {
  const path = join(dir, id);
  const css = await readThemeFile(join(path, "theme.css"));
  const json = await readThemeFile(join(path, "theme.json")).catch((error) => {
    if (!hasCode(error, "ENOENT")) throw error;
    return "{}";
  });
  const raw: unknown = JSON.parse(json);
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Invalid theme.json");
  const { name = id, scheme = base?.scheme, colors, fonts, effect, order } = raw as Record<string, unknown>;
  const theme = validateTheme({
    id,
    name,
    scheme,
    colors: colors === undefined ? base?.colors : colors,
    fonts,
    effect,
    css,
  });
  if (theme === null) throw new Error("Invalid theme metadata or stylesheet");
  return { theme, order: typeof order === "number" && Number.isFinite(order) ? order : Infinity };
}

/** Reads the installed theme packs once per UI server start. */
export async function loadThemes(dataDir?: string, warn: Warn = () => {}): Promise<Theme[]> {
  const { theme: base } = await readTheme(bundled, "mono");
  const dir = dataDir === undefined ? bundled : join(dataDir, "themes");
  if (dataDir !== undefined) await seed(dir);

  const entries = await readdir(dir, { withFileTypes: true });
  const packs: Awaited<ReturnType<typeof readTheme>>[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    try {
      packs.push(await readTheme(dir, entry.name, base));
    } catch (error) {
      warn("Could not load theme", { theme: entry.name, error: String(error) });
    }
  }
  packs.sort((a, b) => a.order - b.order || a.theme.id.localeCompare(b.theme.id));
  return packs.length === 0 ? [base] : packs.map(({ theme }) => theme);
}
