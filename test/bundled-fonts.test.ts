import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { BUNDLED_FONTS, fontFaceCss } from "../src/app/bundled-fonts";
import { MONO_FONTS, SANS_FONTS } from "../src/app/themes";
import { indexHtml } from "../src/page";

const dir = join(import.meta.dir, "..", "src", "app", "fonts");

describe("bundled fonts", () => {
  test("every bundled font is a woff2 file next to its licence", async () => {
    for (const f of BUNDLED_FONTS) {
      const bytes = new Uint8Array(await Bun.file(join(dir, `${f.id}.woff2`)).arrayBuffer());
      expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe("wOF2");
      const licence = `OFL-${f.family.replace(/ /g, "")}.txt`;
      expect(await Bun.file(join(dir, licence)).text()).toContain("SIL Open Font License");
    }
  });

  test("the page declares each one, so a theme can use it by family name", () => {
    const html = indexHtml([]);
    for (const f of BUNDLED_FONTS)
      expect(html).toContain(`font-family: "${f.family}"; src: url("/fonts/${f.id}.woff2")`);
    expect(fontFaceCss()).toContain(
      'font-family: "Newsreader"; src: url("/fonts/newsreader-italic.woff2") format("woff2"); font-weight: 200 800; font-style: italic;',
    );
  });

  test("font choices marked bundled name a family that ships", () => {
    const families = new Set(BUNDLED_FONTS.map((f) => f.family));
    const marked = [...SANS_FONTS, ...MONO_FONTS].filter((c) => c.bundled);
    expect(marked.length).toBeGreaterThan(5);
    for (const c of marked) expect(families.has(c.stack.split(",")[0]?.replace(/"/g, "") ?? "")).toBe(true);
  });
});
