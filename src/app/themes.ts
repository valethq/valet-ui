import { isEffect, syncEffect } from "./theme-effects";

export interface ThemeColors {
  bg: string;
  panel: string;
  surface: string;
  raised: string;
  border: string;
  strong: string;
  text: string;
  muted: string;
  faint: string;
  accent: string;
  "on-accent": string;
  user: string;
  code: string;
  danger: string;
  warn: string;
  ok: string;
  shadow: string;
}

export interface ThemeFonts {
  sans: string;
  mono: string;
  /** Titles and headings; falls back to `sans`. */
  heading?: string;
}

export interface Theme {
  id: string;
  name: string;
  scheme: "dark" | "light";
  colors: ThemeColors;
  fonts?: ThemeFonts;
  /** Extra stylesheet, applied on top of the app's own while this theme is active. */
  css?: string;
  /** A background effect from theme-effects.ts, run while this theme is active. */
  effect?: string;
  custom?: boolean;
}

export interface FontChoice {
  name: string;
  stack: string;
  /** Ships with valet (bundled-fonts.ts) rather than relying on the device. */
  bundled?: true;
}

export const SANS_FONTS: FontChoice[] = [
  {
    name: "Public Sans",
    stack: '"Public Sans", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto',
    bundled: true,
  },
  { name: "Newsreader", stack: "Newsreader, serif", bundled: true },
  { name: "Bodoni Moda", stack: '"Bodoni Moda", serif', bundled: true },
  { name: "Grenze Gotisch", stack: '"Grenze Gotisch", serif', bundled: true },
  { name: "Comic Neue", stack: '"Comic Neue", cursive', bundled: true },
  { name: "Caveat", stack: "Caveat, cursive", bundled: true },
  { name: "Architects Daughter", stack: '"Architects Daughter", cursive', bundled: true },
  { name: "VT323", stack: "VT323, monospace", bundled: true },
  { name: "System", stack: 'system-ui, -apple-system, "Segoe UI", Roboto' },
  { name: "Humanist", stack: 'Seravek, "Gill Sans Nova", "Gill Sans", Calibri, Candara, "Trebuchet MS"' },
  { name: "Geometric", stack: '"Avenir Next", Avenir, Montserrat, "Century Gothic", Futura' },
  { name: "Rounded", stack: 'ui-rounded, "SF Pro Rounded", Nunito, "Hiragino Maru Gothic ProN", Quicksand' },
  { name: "Serif", stack: 'Charter, "Bitstream Charter", "Iowan Old Style", "Palatino Linotype", Georgia' },
  { name: "Mono", stack: 'ui-monospace, "JetBrains Mono", "SF Mono", Menlo, Consolas' },
];

export const MONO_FONTS: FontChoice[] = [
  { name: "System mono", stack: 'ui-monospace, SFMono-Regular, "JetBrains Mono", Menlo, Consolas' },
  { name: "JetBrains Mono", stack: '"JetBrains Mono", ui-monospace, Menlo, Consolas' },
  { name: "Fira Code", stack: '"Fira Code", "Fira Mono", ui-monospace, Menlo, Consolas' },
  { name: "Cascadia Code", stack: '"Cascadia Code", "Cascadia Mono", ui-monospace, Consolas' },
  { name: "IBM Plex Mono", stack: '"IBM Plex Mono", ui-monospace, Menlo, Consolas' },
  { name: "Courier", stack: '"Courier New", Courier' },
  { name: "VT323", stack: "VT323, monospace", bundled: true },
];

const SANS = (SANS_FONTS[0] as FontChoice).stack;
const MONO = (MONO_FONTS[0] as FontChoice).stack;
export const DEFAULT_FONTS: ThemeFonts = { sans: SANS, mono: MONO };

const hex = (n: number): string =>
  Math.round(Math.min(255, Math.max(0, n)))
    .toString(16)
    .padStart(2, "0");

function rgb(c: string): [number, number, number] {
  const h = c.length === 4 ? c.replace(/[0-9a-f]/gi, "$&$&").slice(1) : c.slice(1, 7);
  return [0, 2, 4].map((i) => Number.parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

/** Blends `a` towards `b` by `t` (0..1). Both are `#rgb` / `#rrggbb`. */
export function mix(a: string, b: string, t: number): string {
  const [x, y] = [rgb(a), rgb(b)];
  return `#${[0, 1, 2].map((i) => hex((x[i] as number) * (1 - t) + (y[i] as number) * t)).join("")}`;
}

const luminance = (c: string): number => {
  const [r, g, b] = rgb(c).map((v) => v / 255) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** The remaining variables of a theme, worked out from its three main colours. */
export function deriveColors(
  base: { bg: string; text: string; accent: string },
  scheme: "dark" | "light",
): ThemeColors {
  const { bg, text, accent } = base;
  const dark = scheme === "dark";
  const toward = (t: number): string => mix(bg, text, t);
  return {
    bg,
    panel: toward(dark ? 0.04 : 0.03),
    surface: dark ? toward(0.06) : "#ffffff",
    raised: toward(dark ? 0.1 : 0.07),
    border: toward(dark ? 0.14 : 0.12),
    strong: toward(dark ? 0.26 : 0.25),
    text,
    muted: mix(text, bg, 0.35),
    faint: mix(text, bg, 0.6),
    accent,
    "on-accent": luminance(accent) > 0.45 ? "#0a0a0b" : "#ffffff",
    user: mix(bg, accent, dark ? 0.2 : 0.14),
    code: dark ? mix(bg, "#000000", 0.35) : toward(0.04),
    danger: dark ? "#f87171" : "#dc2626",
    warn: dark ? "#fbbf24" : "#b45309",
    ok: dark ? "#4ade80" : "#16a34a",
    shadow: dark ? "rgba(0, 0, 0, 0.5)" : "rgba(15, 15, 20, 0.08)",
  };
}

export const THEME_CATALOG_ID = "installed-themes";
export const THEME_KEY = "valet-ui.theme";
export const CUSTOM_KEY = "valet-ui.custom-themes";
export const CUSTOM_CSS_KEY = "valet-ui.custom-css";
export const CUSTOM_STYLE_ID = "custom-themes";
export const INSTALLED_STYLE_ID = "installed-theme-palettes";
export const THEME_STYLE_ID = "theme-css";
export const CSS_MAX = 64_000;

export const COLOR_RE = /^(?:#[0-9a-f]{3,8}|rgba?\([\d\s.,%/]{3,40}\))$/i;
const ID_RE = /^[a-z0-9][a-z0-9-]{0,39}$/;
const FONT_ITEM_RE = /^(?:"[\w .-]+"|'[\w .-]+'|[\w .-]+)$/;

/** Accepts a comma separated font stack of plain family names only, so it is
 * safe to put in a stylesheet. Returns the tidied stack or null. */
export function cleanFontStack(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const items = raw.split(",").map((i) => i.trim());
  if (items.length > 12 || !items.every((i) => i.length > 0 && FONT_ITEM_RE.test(i))) return null;
  return items.join(", ");
}

const KEYS = Object.keys(
  deriveColors({ bg: "#000000", text: "#ffffff", accent: "#ffffff" }, "dark"),
) as (keyof ThemeColors)[];

/** Validates an untrusted theme (storage, import). Returns null if unusable. */
export function validateTheme(raw: unknown): Theme | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== "string" || !ID_RE.test(r.id)) return null;
  if (typeof r.name !== "string" || r.name.trim() === "") return null;
  if (r.scheme !== "dark" && r.scheme !== "light") return null;
  const src = r.colors as Record<string, unknown> | null;
  if (typeof src !== "object" || src === null) return null;
  const colors = {} as ThemeColors;
  for (const k of KEYS) {
    const v = src[k];
    if (typeof v !== "string" || !COLOR_RE.test(v)) return null;
    colors[k] = v;
  }
  const theme: Theme = { id: r.id, name: r.name.trim().slice(0, 40), scheme: r.scheme, colors };
  if (r.css !== undefined) {
    if (typeof r.css !== "string" || r.css.length > CSS_MAX) return null;
    if (r.css.trim() !== "") theme.css = r.css;
  }
  if (r.effect !== undefined) {
    if (!isEffect(r.effect)) return null;
    theme.effect = r.effect;
  }
  if (r.fonts !== undefined) {
    const f = r.fonts as Record<string, unknown> | null;
    const sans = cleanFontStack(f?.sans);
    const mono = cleanFontStack(f?.mono);
    if (sans === null || mono === null) return null;
    theme.fonts = { sans, mono };
    if (f?.heading !== undefined) {
      const heading = cleanFontStack(f.heading);
      if (heading === null) return null;
      theme.fonts.heading = heading;
    }
  }
  return theme;
}

const sansFeatures = (sans: string): string =>
  sans.startsWith('"Public Sans"') ? '"cv11", "ss03"' : "normal";

const block = (t: Theme): string => {
  const f = t.fonts ?? DEFAULT_FONTS;
  return `color-scheme: ${t.scheme}; ${Object.entries(t.colors)
    .map(([k, v]) => `--${k}: ${v};`)
    .join(
      " ",
    )} --font: ${f.sans}, sans-serif; --mono: ${f.mono}, monospace; --font-head: ${f.heading === undefined ? "var(--font)" : `${f.heading}, sans-serif`}; --font-features: ${sansFeatures(f.sans)};`;
};

export function themeCss(list: Theme[]): string {
  return list.map((t) => `html[data-theme="${t.id}"] { ${block(t)} }`).join("\n");
}

export function defaultThemeCss(theme: Theme | undefined): string {
  return theme === undefined ? "" : `:root { ${block(theme)} }`;
}

let installed: Theme[] | undefined;

export function installedThemes(): Theme[] {
  if (typeof document === "undefined") return [];
  installed ??= JSON.parse(document.getElementById(THEME_CATALOG_ID)?.textContent ?? "[]") as Theme[];
  return installed;
}

/** Applies the saved selection before first paint. Installed styles always come from the page. */
export const themeBootScript = `(() => {
  const themes = JSON.parse(document.getElementById(${JSON.stringify(THEME_CATALOG_ID)}).textContent);
  let id, custom, customCss;
  try {
    id = localStorage.getItem(${JSON.stringify(THEME_KEY)});
    customCss = localStorage.getItem(${JSON.stringify(CUSTOM_CSS_KEY)});
    custom = JSON.parse(localStorage.getItem(${JSON.stringify(CUSTOM_KEY)}) || "[]");
  } catch {}
  const chosen = themes.find(t => t.id === id)
    || (Array.isArray(custom) && custom.find(t => t && t.id === id))
    || themes[0];
  if (chosen) document.documentElement.dataset.theme = chosen.id;
  document.getElementById(${JSON.stringify(CUSTOM_STYLE_ID)}).textContent = customCss || "";
  if (chosen && typeof chosen.css === "string" && chosen.css.length <= ${CSS_MAX}
      && !new URLSearchParams(location.search).has("safe")) {
    document.getElementById(${JSON.stringify(THEME_STYLE_ID)}).textContent = chosen.css;
  }
})();`;

export function cleanTheme(raw: unknown): Theme | null {
  const theme = validateTheme(raw);
  if (theme === null || installedThemes().some((t) => t.id === theme.id)) return null;
  return { ...theme, custom: true };
}

/** `?safe` loads the page without any theme stylesheet or effect, as a way out of one that breaks it. */
export const safeMode = (): boolean => new URLSearchParams(location.search).has("safe");

let custom: Theme[] | null = null;

export function customThemes(): Theme[] {
  if (custom !== null) return custom;
  let parsed: unknown;
  try {
    parsed = JSON.parse(localStorage.getItem(CUSTOM_KEY) ?? "[]");
  } catch {
    parsed = [];
  }
  const seen = new Set<string>();
  const restored = (Array.isArray(parsed) ? parsed : []).flatMap((raw) => {
    const t = validateTheme(raw);
    if (t === null || seen.has(t.id)) return [];
    seen.add(t.id);
    return [{ ...t, custom: true }];
  });
  const installed = new Map(installedThemes().map((t) => [t.id, t]));
  const taken = new Set([...seen, ...installed.keys()]);
  for (const t of restored) {
    const existing = installed.get(t.id);
    if (!existing || exportTheme(existing) === exportTheme(t)) continue;
    t.id = unusedId(t.name, taken);
    taken.add(t.id);
  }
  custom = restored;
  return custom;
}

export const allThemes = (): Theme[] => [...installedThemes(), ...customThemes()];

/** Persists the custom themes and (re)writes the stylesheet that renders them. */
export function saveCustom(list: Theme[]): void {
  custom = list;
  const css = themeCss(list);
  const style = document.getElementById(CUSTOM_STYLE_ID);
  if (style !== null) style.textContent = css;
  try {
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(list));
    localStorage.setItem(CUSTOM_CSS_KEY, css);
  } catch {
    // private mode; the themes last until reload
  }
  paintThemeCss();
}

export function replaceInstalledThemes(themes: Theme[]): void {
  installed = themes;
  const style = document.getElementById(INSTALLED_STYLE_ID);
  if (style !== null) style.textContent = `${defaultThemeCss(themes[0])}\n${themeCss(themes)}`;
  const id = currentTheme();
  document.documentElement.dataset.theme = id;
  paintThemeCss();
}

/** Puts the active theme's stylesheet and effect on the page. */
function paintThemeCss(): void {
  const theme = selectedTheme(document.documentElement.dataset.theme);
  const safe = safeMode();
  const style = document.getElementById(THEME_STYLE_ID);
  const css = safe ? "" : (theme?.css ?? "");
  if (style !== null && style.textContent !== css) style.textContent = css;
  syncEffect(safe ? undefined : theme?.effect);
}

/** Re-renders stored themes through the validator, so what the head script
 * injected from storage is replaced by checked output. */
export function syncCustom(): void {
  saveCustom(customThemes());
}

function unusedId(name: string, taken: Set<string>): string {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 28) || "theme";
  let id = `my-${base}`;
  for (let n = 2; taken.has(id); n++) id = `my-${base}-${n}`;
  return id;
}

export function freshId(name: string): string {
  return unusedId(name, new Set(allThemes().map((t) => t.id)));
}

/** A custom copy of `t`, ready to edit. */
export function copyTheme(t: Theme, name: string): Theme {
  const copy: Theme = {
    id: freshId(name),
    name: name.slice(0, 40),
    scheme: t.scheme,
    colors: { ...t.colors },
  };
  if (t.fonts !== undefined) copy.fonts = { ...t.fonts };
  if (t.css !== undefined) copy.css = t.css;
  if (t.effect !== undefined) copy.effect = t.effect;
  return copy;
}

export function exportTheme(t: Theme): string {
  return JSON.stringify(
    {
      name: t.name,
      scheme: t.scheme,
      colors: t.colors,
      ...(t.fonts ? { fonts: t.fonts } : {}),
      ...(t.css ? { css: t.css } : {}),
      ...(t.effect ? { effect: t.effect } : {}),
    },
    null,
    2,
  );
}

/** Parses an exported theme; it gets a fresh id so it can never replace one. */
export function importTheme(text: string): Theme | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof raw !== "object" || raw === null) return null;
  const name = String((raw as { name?: unknown }).name ?? "Imported").slice(0, 40) || "Imported";
  return cleanTheme({ ...raw, id: freshId(name), name });
}

function selectedTheme(id: string | undefined): Theme | undefined {
  return allThemes().find((t) => t.id === id) ?? installedThemes()[0];
}

export function currentTheme(): string {
  return selectedTheme(document.documentElement.dataset.theme)?.id ?? "mono";
}

export function applyTheme(id: string): void {
  id = selectedTheme(id)?.id ?? "mono";
  document.documentElement.dataset.theme = id;
  try {
    localStorage.setItem(THEME_KEY, id);
  } catch {
    // private mode; the choice lasts until reload
  }
  paintThemeCss();
}
