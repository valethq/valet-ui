import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { THEME_CATALOG_ID } from "../src/app/themes";
import { indexHtml } from "../src/page";
import { startUiServer } from "../src/server";
import { loadThemes } from "../src/theme-library";

const dirs: string[] = [];
async function dataDir() {
  const dir = await mkdtemp(join(tmpdir(), "valet-ui-themes-"));
  dirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("installed theme library", () => {
  test("seeds a missing or empty library, including concurrent starts", async () => {
    const data = await dataDir();
    const root = join(data, "themes");
    const defaults = await loadThemes();
    const [first, second] = await Promise.all([loadThemes(data), loadThemes(data)]);
    expect(first).toEqual(defaults);
    expect(second).toEqual(defaults);
    expect(await Bun.file(join(root, "fluid", "theme.css")).text()).toBe(
      await Bun.file(join(import.meta.dir, "..", "themes", "fluid", "theme.css")).text(),
    );

    await rm(root, { recursive: true });
    await mkdir(root);
    expect(await loadThemes(data)).toEqual(defaults);
  });

  test("keeps edits and deletions in a populated library", async () => {
    const data = await dataDir();
    await loadThemes(data);
    await rm(join(data, "themes", "absolutely"), { recursive: true });
    const change = ".sidebar { opacity: .7; }";
    await Bun.write(join(data, "themes", "mono", "theme.css"), change);
    const themes = await loadThemes(data);
    expect(themes[0]?.css).toBe(change);
    expect(themes.some((t) => t.id === "absolutely")).toBe(false);
  });

  test("serves CSS-only packs and keeps stylesheet content out of HTML markup", async () => {
    const data = await dataDir();
    const css = 'body::before { content: "</script><script>example</script>"; }';
    await Bun.write(join(data, "themes", "example", "theme.css"), css);
    const server = await startUiServer({ dataDir: data, port: 0 });
    try {
      const html = await (await fetch(server.url)).text();
      const tag = `<script type="application/json" id="${THEME_CATALOG_ID}">`;
      const start = html.indexOf(tag);
      expect(start).toBeGreaterThan(0);
      const json = html.slice(start + tag.length, html.indexOf("</script>", start));
      expect(JSON.parse(json)).toEqual([expect.objectContaining({ id: "example", name: "example", css })]);
      expect(html).not.toContain("<script>example</script>");
    } finally {
      server.stop();
    }
  });

  test("skips malformed packs and symlinked files and keeps a fallback", async () => {
    const data = await dataDir();
    const root = join(data, "themes");
    const outside = join(data, "other.css");
    await Bun.write(outside, "outside file");
    await Bun.write(join(root, "broken", "theme.css"), "");
    await Bun.write(join(root, "broken", "theme.json"), "{");
    await mkdir(join(root, "link"));
    await symlink(outside, join(root, "link", "theme.css"));

    const warnings: unknown[] = [];
    const themes = await loadThemes(data, (_message, details) => warnings.push(details));
    expect(warnings).toHaveLength(2);
    expect(themes.map((t) => t.id)).toEqual(["mono"]);
    expect(indexHtml(themes)).not.toContain("outside file");
    expect(await Bun.file(join(root, "mono", "theme.css")).exists()).toBe(false);
  });
});
