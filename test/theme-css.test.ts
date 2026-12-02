import { afterAll, afterEach, describe, expect, test } from "bun:test";
import {
  applyTheme,
  CSS_MAX,
  cleanTheme,
  copyTheme,
  exportTheme,
  importTheme,
  saveCustom,
  syncCustom,
  CUSTOM_KEY,
  CUSTOM_STYLE_ID,
  type Theme,
  THEME_CATALOG_ID,
  THEME_KEY,
  THEME_STYLE_ID,
  themeBootScript,
} from "../src/app/themes";
import { EFFECTS, pulseThemeEffect } from "../src/app/theme-effects";
import { loadThemes } from "../src/theme-library";

const themes = await loadThemes();

const colors = (themes[0] as Theme).colors;
const good = { id: "my-css", name: "Styled", scheme: "dark", colors, css: ".sidebar { opacity: .9; }" };

interface FakeStyle {
  id: string;
  textContent: string;
}

function fakePage(search = "", stored: Record<string, string> = {}, reducedMotion = false, catalog = themes) {
  const store = new Map(Object.entries(stored));
  const styles: FakeStyle[] = [CUSTOM_STYLE_ID, THEME_STYLE_ID].map((id) => ({ id, textContent: "" }));
  const nodes = [{ id: THEME_CATALOG_ID, textContent: JSON.stringify(catalog) }, ...styles];
  const g = globalThis as Record<string, unknown>;
  g.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
  };
  g.location = { search };
  g.matchMedia = () => ({ matches: reducedMotion });
  g.document = {
    documentElement: { dataset: {} as Record<string, string> },
    getElementById: (id: string) => nodes.find((s) => s.id === id) ?? null,
  };
  return {
    store,
    styles,
    html: (g.document as { documentElement: { dataset: Record<string, string> } }).documentElement,
  };
}

afterEach(() => {
  const g = globalThis as Record<string, unknown>;
  delete g.localStorage;
  delete g.location;
  delete g.matchMedia;
  delete g.document;
});

describe("theme css", () => {
  test("an installed theme with the same id preserves the browser theme under a new id", () => {
    const collision = { ...good, id: "mono" };
    const page = fakePage("", { [CUSTOM_KEY]: JSON.stringify([collision]) });
    expect(cleanTheme(collision)).toBeNull();
    syncCustom();
    expect(JSON.parse(page.store.get(CUSTOM_KEY) ?? "[]")).toEqual([
      expect.objectContaining({ id: "my-styled", css: good.css, custom: true }),
    ]);
  });

  test("a custom theme keeps its stylesheet, and a blank one is dropped", () => {
    expect(cleanTheme(good)?.css).toBe(".sidebar { opacity: .9; }");
    expect(cleanTheme({ ...good, css: "  \n" })?.css).toBeUndefined();
  });

  test("a stylesheet that is not a string or is too long is refused", () => {
    expect(cleanTheme({ ...good, css: 42 })).toBeNull();
    expect(cleanTheme({ ...good, css: "a".repeat(CSS_MAX + 1) })).toBeNull();
  });

  test("export and import carry the stylesheet", () => {
    const t = cleanTheme(good) as Theme;
    expect(JSON.parse(exportTheme(t)).css).toBe(good.css);
    expect(importTheme(exportTheme(t))?.css).toBe(good.css);
  });

  test("built-in stylesheets stay under the limit and have balanced braces", () => {
    const styled = themes.filter((t) => t.css !== undefined);
    expect(styled.map((t) => t.id)).toEqual([
      "absolutely",
      "aurora",
      "glasshouse",
      "frutiger-aero",
      "synthwave",
      "phosphor",
      "letterpress",
      "receipt",
      "blueprint",
      "corkboard",
      "golden-hour",
      "inspect-element",
      "lava-lamp",
      "fluid",
      "newspaper",
      "neon-anime-rice",
      "under-construction",
      "contrast",
    ]);
    for (const t of styled) {
      const css = t.css as string;
      expect(css.length).toBeLessThan(CSS_MAX);
      expect(css.split("{").length).toBe(css.split("}").length);
      expect(css).not.toContain("${");
    }
  });

  test("applying a theme swaps in its stylesheet", () => {
    const page = fakePage();
    saveCustom([cleanTheme(good) as Theme]);
    applyTheme("my-css");
    expect(page.html.dataset.theme).toBe("my-css");
    expect(page.styles.find((s) => s.id === "theme-css")?.textContent).toBe(good.css);
    applyTheme("mono");
    expect(page.styles.find((s) => s.id === "theme-css")?.textContent).toBe("");
  });

  test("saving the active custom theme repaints its stylesheet", () => {
    const page = fakePage();
    const t = cleanTheme(good) as Theme;
    saveCustom([t]);
    applyTheme("my-css");
    t.css = "body { margin: 1px; }";
    saveCustom([t]);
    expect(page.styles.find((s) => s.id === "theme-css")?.textContent).toBe("body { margin: 1px; }");
  });

  test("?safe keeps the stylesheet off the page", () => {
    const page = fakePage("?safe");
    saveCustom([cleanTheme(good) as Theme]);
    applyTheme("my-css");
    expect(page.styles.find((s) => s.id === "theme-css")?.textContent).toBe("");
  });

  test("the head script uses the current disk stylesheet and respects safe mode", () => {
    const aurora = themes.find((t) => t.id === "aurora");
    const stored = { "valet-ui.theme-css": "body { color: red; }", [THEME_KEY]: "aurora" };
    for (const search of ["", "?safety", "?safe", "?x=1&safe=1"]) {
      const page = fakePage(search, stored);
      new Function(themeBootScript)();
      const safe = new URLSearchParams(search).has("safe");
      expect(page.styles.find((s) => s.id === THEME_STYLE_ID)?.textContent).toBe(safe ? "" : aurora?.css);
      expect(page.html.dataset.theme).toBe("aurora");
    }
  });

  test("the head script keeps browser themes and falls back when an installed theme disappears", () => {
    const stored = {
      [CUSTOM_KEY]: JSON.stringify([good]),
      [THEME_KEY]: good.id,
    };
    const existing = fakePage("", stored);
    new Function(themeBootScript)();
    expect(existing.html.dataset.theme).toBe(good.id);
    expect(existing.styles.find((s) => s.id === THEME_STYLE_ID)?.textContent).toBe(good.css);

    const removed = fakePage("", { ...stored, [THEME_KEY]: "missing" });
    new Function(themeBootScript)();
    expect(removed.html.dataset.theme).toBe("mono");
    expect(removed.styles.find((s) => s.id === THEME_STYLE_ID)?.textContent).toBe("");
  });
});

describe("theme effects", () => {
  const log: string[] = [];
  EFFECTS.test = {
    label: "Test",
    start: () => {
      log.push("start");
      return {
        stop: () => log.push("stop"),
        pulse: () => log.push("pulse"),
      };
    },
  };
  const styled = { ...good, id: "my-fx", effect: "test" };
  afterEach(() => {
    log.length = 0;
  });
  afterAll(() => {
    delete EFFECTS.test;
  });

  test("only effects the app ships can be named", () => {
    expect(cleanTheme(styled)?.effect).toBe("test");
    for (const effect of ["nope", "constructor", "__proto__", 1])
      expect(cleanTheme({ ...good, effect })).toBeNull();
    expect(themes.find((t) => t.id === "fluid")?.effect).toBe("fluid");
  });

  test("export, import and copies keep the effect", () => {
    const t = cleanTheme(styled) as Theme;
    expect(importTheme(exportTheme(t))?.effect).toBe("test");
    expect(copyTheme(t, "Copy").effect).toBe("test");
  });

  test("an effect starts with its theme and stops when another is applied", () => {
    fakePage();
    saveCustom([cleanTheme(styled) as Theme]);
    applyTheme("my-fx");
    applyTheme("my-fx");
    expect(log).toEqual(["start"]);
    pulseThemeEffect();
    applyTheme("mono");
    pulseThemeEffect();
    expect(log).toEqual(["start", "pulse", "stop"]);
  });

  test("safe mode and reduced motion run no effect", () => {
    for (const [search, reduced] of [
      ["?safe", false],
      ["", true],
    ] as const) {
      fakePage(search, {}, reduced);
      saveCustom([cleanTheme(styled) as Theme]);
      applyTheme("my-fx");
      pulseThemeEffect();
      applyTheme("mono");
    }
    expect(log).toEqual([]);
  });
});
