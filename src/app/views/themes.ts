import { ApiError, createTheme, deleteTheme, listThemes, updateTheme } from "../api";
import { el, setShown } from "../dom";
import { icon } from "../icons";
import { EFFECTS } from "../theme-effects";
import {
  applyTheme,
  COLOR_RE,
  CSS_MAX,
  type FontChoice,
  type Theme,
  type ThemeColors,
  cleanFontStack,
  copyTheme,
  currentTheme,
  customThemes,
  DEFAULT_FONTS,
  deriveColors,
  exportTheme,
  freshId,
  importTheme,
  installedThemes,
  MONO_FONTS,
  replaceInstalledThemes,
  SANS_FONTS,
  saveCustom,
} from "../themes";

type Key = keyof ThemeColors;

const BASE: Key[] = ["bg", "text", "accent"];
const GROUPS: [string, Key[]][] = [
  ["Surfaces", ["panel", "surface", "raised", "code", "user"]],
  ["Text", ["muted", "faint", "on-accent"]],
  ["Lines", ["border", "strong"]],
  ["Status", ["ok", "warn", "danger"]],
];

const INFO: Record<Exclude<Key, "shadow">, [string, string]> = {
  bg: ["Background", "Main page background"],
  text: ["Text", "Messages and headings"],
  accent: ["Accent", "Send button, switches, selection"],
  panel: ["Panel", "Sidebar background"],
  surface: ["Surface", "Composer, dialogs, and menus"],
  raised: ["Raised", "Inputs and selected items"],
  code: ["Code", "Code blocks and tool output"],
  user: ["Your messages", "Your message bubbles"],
  muted: ["Muted", "Secondary text"],
  faint: ["Faint", "Placeholders and timestamps"],
  "on-accent": ["On accent", "Text and icons on accent backgrounds"],
  border: ["Border", "Dividers and outlines"],
  strong: ["Strong border", "Focused fields, scrollbars"],
  ok: ["Success", "Success states"],
  warn: ["Warning", "Warnings and attention states"],
  danger: ["Danger", "Errors and delete buttons"],
};
const name = (k: Key): string => (k === "shadow" ? "Shadow" : INFO[k][0]);

/** `<input type=color>` only takes #rrggbb. */
function pickerValue(c: string): string {
  if (/^#[0-9a-f]{6}/i.test(c)) return c.slice(0, 7);
  if (/^#[0-9a-f]{3}$/i.test(c)) return c.replace(/[0-9a-f]/gi, "$&$&");
  return "#000000";
}

/** Scopes a theme's variables to one element, so previews of other themes
 * render inside whatever theme is applied. */
function paintVars(node: HTMLElement, t: Theme): void {
  for (const [k, v] of Object.entries(t.colors)) node.style.setProperty(`--${k}`, v);
  const f = t.fonts ?? DEFAULT_FONTS;
  node.style.setProperty("--font", `${f.sans}, sans-serif`);
  node.style.setProperty("--mono", `${f.mono}, monospace`);
  node.style.setProperty("--font-head", f.heading === undefined ? "var(--font)" : `${f.heading}, sans-serif`);
}

function tileArt(t: Theme): HTMLElement {
  const art = el(
    "span",
    { class: "tile-art", "aria-hidden": "true" },
    el("span", { class: "ta-side" }, el("span", { class: "ta-row" }), el("span", { class: "ta-row dim" })),
    el("span", { class: "ta-bubble" }),
    el("span", { class: "ta-line" }),
    el("span", { class: "ta-line dim" }),
    el("span", { class: "ta-composer" }, el("span", { class: "ta-send" })),
  );
  paintVars(art, t);
  return art;
}

const spot = (tag: "span" | "div" | "p", key: Key, cls: string, ...kids: (Node | string)[]): HTMLElement =>
  el(tag, { class: cls, "data-key": key }, ...kids);

/** A small mock of the app. Every part is tagged with the colour it uses. */
function preview(): HTMLElement {
  const send = spot("span", "accent", "tp-send", spot("span", "on-accent", "tp-arrow", icon("send")));
  return el(
    "div",
    { class: "theme-preview" },
    spot(
      "div",
      "panel",
      "tp-side",
      spot("span", "text", "tp-brand", "valet"),
      spot("span", "raised", "tp-row on", spot("span", "text", "", "Build fixes")),
      spot("span", "muted", "tp-row", "Trip ideas"),
      spot("span", "faint", "tp-row", "Last week"),
    ),
    spot(
      "div",
      "bg",
      "tp-main",
      spot("div", "user", "tp-user", spot("span", "text", "", "Did the build pass?")),
      spot("p", "text", "tp-reply", "All green in 4.2s."),
      spot("p", "muted", "tp-sub", "Two warnings, nothing urgent."),
      spot(
        "div",
        "code",
        "tp-code",
        spot("span", "text", "", "$ bun test"),
        el(
          "span",
          { class: "tp-status" },
          spot("span", "ok", "", "14 pass"),
          spot("span", "warn", "", "2 warn"),
          spot("span", "danger", "", "0 fail"),
        ),
      ),
      spot("div", "surface", "tp-composer", spot("span", "faint", "tp-ph", "Reply…"), send),
    ),
  );
}

function fontField(
  title: string,
  choices: FontChoice[],
  current: string,
  fallback: string,
  onChange: (stack: string) => void,
): HTMLElement {
  const preset = choices.findIndex((c) => c.stack === current);
  const select = el("select", { "aria-label": title });
  let group: HTMLOptGroupElement | undefined;
  for (const c of choices) {
    const label = c.bundled ? "Ships with valet" : "Installed on this device";
    if (group?.label !== label) {
      group = el("optgroup", { label });
      select.append(group);
    }
    group.append(el("option", { text: c.name }));
  }
  select.append(el("option", { text: "Custom…" }));
  select.selectedIndex = preset < 0 ? choices.length : preset;
  const input = el("input", {
    type: "text",
    class: "input mono",
    placeholder: `Font names, e.g. Inter, "Helvetica Neue"`,
    "aria-label": `${title} font names`,
    spellcheck: "false",
  });
  input.value = preset < 0 ? current : "";
  input.hidden = preset >= 0;
  select.addEventListener("change", () => {
    const c = choices[select.selectedIndex];
    input.hidden = c !== undefined;
    if (c !== undefined) onChange(c.stack);
    else {
      if (input.value === "")
        input.value = (choices.find((x) => x.stack === fallback) ?? choices[0])?.name ?? "";
      input.dispatchEvent(new Event("input"));
      input.focus();
    }
  });
  input.addEventListener("input", () => {
    const stack = cleanFontStack(input.value);
    if (stack === null) input.setAttribute("aria-invalid", "true");
    else {
      input.removeAttribute("aria-invalid");
      onChange(stack);
    }
  });
  return el(
    "div",
    { class: "field" },
    el("span", { class: "field-label", text: title }),
    el("div", { class: "chip field-select" }, select, el("span", { class: "chevron" }, icon("chevron"))),
    input,
  );
}

interface PaneHooks {
  save(): Promise<void>;
  remove?(): Promise<void>;
}

function pane(t: Theme, original: string, hooks: PaneHooks): HTMLElement {
  const view = preview();
  view.classList.add("editable");
  const persist = (): void => {
    save.disabled = exportTheme(t) === original || node.querySelector('[aria-invalid="true"]') !== null;
    status.textContent = save.disabled ? "" : "Unsaved changes";
    status.className = "form-status";
  };
  const swatches = new Map<Key, HTMLElement>();
  let picked: Key = "accent";

  const chip = el("span", { class: "ci-chip" });
  const picker = el("input", {
    type: "color",
    class: "ci-picker",
    "aria-label": "Pick color",
    tabindex: "-1",
  });
  const ciName = el("span", { class: "ci-name" });
  const ciDesc = el("span", { class: "ci-desc" });
  const hex = el("input", {
    type: "text",
    class: "input mono ci-hex",
    "aria-label": "Color value",
    spellcheck: "false",
  });
  const inspector = el(
    "div",
    { class: "color-inspector" },
    el("label", { class: "ci-swatch" }, chip, picker),
    el("div", { class: "ci-text" }, ciName, ciDesc),
    hex,
  );

  const refresh = (): void => {
    paintVars(view, t);
    for (const [k, s] of swatches) s.style.setProperty("--c", t.colors[k]);
    const v = t.colors[picked];
    chip.style.background = v;
    picker.value = pickerValue(v);
    if (document.activeElement !== hex) hex.value = v;
  };

  const pick = (k: Key, open: boolean): void => {
    picked = k;
    ciName.textContent = name(k);
    ciDesc.textContent = k === "shadow" ? "" : INFO[k][1];
    hex.removeAttribute("aria-invalid");
    for (const [sk, s] of swatches) s.setAttribute("aria-pressed", String(sk === k));
    for (const n of view.querySelectorAll<HTMLElement>("[data-key]"))
      n.classList.toggle("picked", n.dataset.key === k);
    refresh();
    if (open) {
      try {
        picker.showPicker();
      } catch {
        picker.click();
      }
    }
  };

  const set = (v: string): void => {
    t.colors[picked] = v;
    refresh();
    persist();
  };
  picker.addEventListener("input", () => {
    hex.removeAttribute("aria-invalid");
    set(picker.value);
  });
  hex.addEventListener("input", () => {
    const v = hex.value.trim();
    if (!COLOR_RE.test(v)) {
      hex.setAttribute("aria-invalid", "true");
      persist();
      return;
    }
    hex.removeAttribute("aria-invalid");
    set(v);
  });
  hex.addEventListener("blur", () => {
    hex.removeAttribute("aria-invalid");
    refresh();
    persist();
  });

  view.addEventListener("click", (ev) => {
    const n = (ev.target as Element).closest<HTMLElement>("[data-key]");
    if (n?.dataset.key !== undefined) pick(n.dataset.key as Key, true);
  });

  const swatch = (k: Key, big = false): HTMLElement => {
    const b = el(
      "button",
      { class: big ? "swatch-tile big" : "swatch-tile", type: "button", title: name(k) },
      el("span", { class: "swatch-chip" }),
      el("span", { class: "swatch-name", text: name(k) }),
    );
    b.addEventListener("click", () => pick(k, true));
    swatches.set(k, b);
    return b;
  };

  const group = (title: string, keys: Key[], big = false, ...extra: HTMLElement[]): HTMLElement =>
    el(
      "div",
      { class: "swatch-group" },
      el("span", { class: "group-label", text: title }),
      el(
        "div",
        { class: big ? "swatch-row big" : "swatch-row" },
        ...keys.map((k) => swatch(k, big)),
        ...extra,
      ),
    );

  const derive = el("button", {
    class: "chip",
    type: "button",
    title: "Generate remaining colors from these three",
  });
  derive.append(icon("sparkles"), "Auto-fill colors");
  derive.addEventListener("click", () => {
    const d = deriveColors(t.colors, t.scheme);
    for (const [, keys] of GROUPS) for (const k of keys) t.colors[k] = d[k];
    t.colors.shadow = d.shadow;
    refresh();
    persist();
  });

  const head = el("div", { class: "pane-head" });
  const title = el("input", {
    type: "text",
    class: "pane-name",
    "aria-label": "Theme name",
    maxlength: "40",
  });
  title.value = t.name;
  title.addEventListener("input", () => {
    t.name = title.value.trim() || "Untitled";
    persist();
  });
  const seg = el("div", { class: "segmented", role: "radiogroup", "aria-label": "Light or dark" });
  const opts = (["dark", "light"] as const).map((s) => {
    const b = el("button", { type: "button", role: "radio", text: s === "dark" ? "Dark" : "Light" });
    b.addEventListener("click", () => {
      t.scheme = s;
      t.colors.shadow = deriveColors(t.colors, s).shadow;
      for (const [o, os] of opts) o.setAttribute("aria-checked", String(os === t.scheme));
      persist();
    });
    return [b, s] as const;
  });
  for (const [o, os] of opts) {
    o.setAttribute("aria-checked", String(os === t.scheme));
    seg.append(o);
  }
  head.append(title, seg);

  const fonts = (): NonNullable<Theme["fonts"]> => {
    t.fonts ??= { ...DEFAULT_FONTS };
    return t.fonts;
  };
  const current = t.fonts ?? DEFAULT_FONTS;
  const fontGroup = el(
    "div",
    { class: "swatch-group" },
    el("span", { class: "group-label", text: "Fonts" }),
    el(
      "div",
      { class: "font-fields" },
      fontField("Interface", SANS_FONTS, current.sans, DEFAULT_FONTS.sans, (s) => {
        fonts().sans = s;
        paintVars(view, t);
        persist();
      }),
      fontField(
        "Headings",
        [{ name: "Use interface font", stack: "" }, ...SANS_FONTS],
        current.heading ?? "",
        DEFAULT_FONTS.sans,
        (s) => {
          if (s === "") delete fonts().heading;
          else fonts().heading = s;
          paintVars(view, t);
          persist();
        },
      ),
      fontField("Code", MONO_FONTS, current.mono, DEFAULT_FONTS.mono, (s) => {
        fonts().mono = s;
        paintVars(view, t);
        persist();
      }),
    ),
    el("p", {
      class: "field-desc",
      text: "Fonts that ship with valet look the same everywhere. Others must be installed on this device.",
    }),
  );

  const cssGroup: HTMLElement[] = [];
  {
    const css = el("textarea", {
      class: "input mono theme-css",
      rows: "10",
      placeholder: ".sidebar { backdrop-filter: blur(20px); }",
      "aria-label": "Custom CSS",
      spellcheck: "false",
      maxlength: String(CSS_MAX),
    });
    css.value = t.css ?? "";
    css.addEventListener("input", () => {
      if (css.value.trim() === "") delete t.css;
      else t.css = css.value;
      persist();
    });
    cssGroup.push(
      el(
        "div",
        { class: "swatch-group" },
        el("span", { class: "group-label", text: "Custom CSS" }),
        css,
        el(
          "p",
          { class: "field-desc" },
          "Applied to the app while this theme is active. Add ",
          el("code", { text: "?safe" }),
          " to the address to load without theme CSS.",
        ),
      ),
    );
  }

  {
    const keys = Object.keys(EFFECTS);
    const select = el("select", { "aria-label": "Background effect" }, el("option", { text: "None" }));
    for (const k of keys) select.append(el("option", { text: EFFECTS[k]?.label ?? k }));
    select.selectedIndex = t.effect === undefined ? 0 : keys.indexOf(t.effect) + 1;
    select.addEventListener("change", () => {
      const k = keys[select.selectedIndex - 1];
      if (k === undefined) delete t.effect;
      else t.effect = k;
      persist();
    });
    cssGroup.push(
      el(
        "div",
        { class: "swatch-group" },
        el("span", { class: "group-label", text: "Background" }),
        el("div", { class: "chip field-select" }, select, el("span", { class: "chevron" }, icon("chevron"))),
        el("p", {
          class: "field-desc",
          text: "Runs behind the app while this theme is active. Off when reduced motion is on.",
        }),
      ),
    );
  }

  const status = el("span", { class: "form-status", role: "status" });
  const exportBtn = el("button", { class: "chip", type: "button" });
  exportBtn.append(icon("copy"), "Copy JSON");
  exportBtn.addEventListener("click", () => {
    navigator.clipboard.writeText(exportTheme(t)).then(
      () => {
        status.textContent = "Copied";
      },
      () => {
        status.textContent = "Copy failed";
      },
    );
  });
  const save = el("button", { class: "primary", type: "button", text: "Save" });
  save.disabled = true;
  const write = async (action: () => Promise<void>): Promise<void> => {
    status.className = "form-status";
    status.textContent = "Saving…";
    try {
      await action();
    } catch (error) {
      status.className = "form-status error";
      status.textContent = error instanceof Error ? error.message : String(error);
    }
  };
  save.addEventListener("click", () => void write(hooks.save));
  const actions = el("div", { class: "form-actions" }, status, exportBtn);
  const remove = hooks.remove;
  if (remove !== undefined) {
    const del = el("button", { class: "chip danger", type: "button" });
    del.append(icon("trash"), "Delete");
    del.addEventListener("click", () => {
      if (confirm(`Delete "${t.name}"?`)) void write(remove);
    });
    actions.append(del);
  }
  actions.append(save);

  const node = el(
    "div",
    { class: "theme-pane" },
    head,
    el("div", { class: "pane-stick" }, view, inspector),
    el("p", { class: "field-desc pane-hint" }, "Click the preview or a swatch to edit its color."),
    group("Base", BASE, true, el("div", { class: "derive" }, derive)),
    ...GROUPS.map(([title, keys]) => group(title, keys)),
    fontGroup,
    ...cssGroup,
    actions,
  );
  node.addEventListener("input", persist);
  pick(picked, false);
  persist();
  return node;
}

let migration: Promise<void> | undefined;

function migrateThemes(): Promise<void> {
  migration ??= (async () => {
    for (const theme of customThemes()) {
      const selected = currentTheme() === theme.id;
      let saved = theme;
      let themes: Theme[];
      try {
        themes = await createTheme(saved);
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 409) throw error;
        saved = { ...theme, id: freshId(theme.name) };
        themes = await createTheme(saved);
      }
      saveCustom(customThemes().filter((t) => t.id !== theme.id));
      replaceInstalledThemes(themes);
      if (selected) applyTheme(saved.id);
    }
  })().finally(() => {
    migration = undefined;
  });
  return migration;
}

export function themeSection(): HTMLElement {
  const grid = el("div", { class: "theme-grid", role: "radiogroup", "aria-label": "Themes" });
  const paneSlot = el("div", { class: "theme-pane-slot" });
  const importBox = el("div", { class: "theme-import" });
  const status = el("div", { class: "form-status", role: "status" });
  const importStatus = el("span", { class: "form-status", role: "status" });
  const drafts = new Map<string, { theme: Theme; previous: string }>();
  let busy = false;
  let importOpen = false;
  importBox.style.display = "none";

  const showImport = (on: boolean): void => {
    importOpen = on;
    setShown(importBox, on);
    toggleImport.setAttribute("aria-expanded", String(on));
  };

  function setBusy(value: boolean): void {
    busy = value;
    newBtn.disabled = value;
    addImported.disabled = value;
    grid.inert = value;
    paneSlot.inert = value;
  }

  async function write(action: () => Promise<Theme[]>, message: string, select?: string): Promise<void> {
    if (busy) return;
    setBusy(true);
    try {
      replaceInstalledThemes(await action());
      if (select !== undefined) applyTheme(select);
      status.className = "form-status";
      status.textContent = message;
      const scroll = paneSlot.scrollTop;
      paint();
      if (select === undefined) paneSlot.scrollTop = scroll;
    } finally {
      setBusy(false);
    }
  }

  function paint(): void {
    const themes = installedThemes();
    const selected = themes.find((t) => t.id === currentTheme()) ?? themes[0];
    grid.replaceChildren(
      ...themes.map((theme) => {
        const b = el(
          "button",
          {
            class: "theme-tile",
            role: "radio",
            "aria-checked": String(theme.id === selected?.id),
            "data-theme": theme.id,
            type: "button",
            title: theme.name,
          },
          tileArt(theme),
          el("span", { class: "tile-name", text: theme.name }),
        );
        b.addEventListener("click", () => {
          if (busy || currentTheme() === theme.id) return;
          const swap = (): void => {
            applyTheme(theme.id);
            status.textContent = "";
            paint();
          };
          if ("startViewTransition" in document) document.startViewTransition(swap);
          else swap();
        });
        return b;
      }),
    );
    if (selected === undefined) {
      paneSlot.replaceChildren();
      return;
    }
    const draft = drafts.get(selected.id) ?? {
      theme: structuredClone(selected),
      previous: exportTheme(selected),
    };
    drafts.set(selected.id, draft);
    paneSlot.replaceChildren(
      pane(draft.theme, draft.previous, {
        save: () =>
          write(async () => {
            const updated = await updateTheme(draft.theme, draft.previous);
            drafts.delete(selected.id);
            return updated;
          }, "Theme saved"),
        ...(themes.length < 2
          ? {}
          : {
              remove: () =>
                write(async () => {
                  const updated = await deleteTheme(selected, draft.previous);
                  drafts.delete(selected.id);
                  return updated;
                }, "Theme deleted"),
            }),
      }),
    );
  }

  const newBtn = el("button", { class: "chip", type: "button", title: "Duplicate current theme" });
  newBtn.append(icon("plus"), "New");
  newBtn.addEventListener("click", () => {
    const base = installedThemes().find((t) => t.id === currentTheme()) ?? installedThemes()[0];
    if (base === undefined) return;
    const copy = copyTheme(base, `${base.name.slice(0, 35)} copy`);
    void write(() => createTheme(copy), "Theme created", copy.id).catch((error) => {
      status.className = "form-status error";
      status.textContent = error instanceof Error ? error.message : String(error);
    });
  });

  const toggleImport = el("button", { class: "chip", type: "button", "aria-expanded": "false" });
  toggleImport.append(icon("import"), "Import");
  toggleImport.addEventListener("click", () => {
    showImport(!importOpen);
    if (importOpen) paste.focus();
  });
  const paste = el("textarea", {
    class: "input mono",
    rows: "5",
    placeholder: "Paste theme JSON",
    "aria-label": "Theme JSON",
    spellcheck: "false",
  });
  const addImported = el("button", { class: "primary", type: "button", text: "Add" });
  addImported.addEventListener("click", async () => {
    if (busy) return;
    const theme = importTheme(paste.value);
    try {
      if (theme === null) throw new Error("Invalid theme JSON");
      await write(() => createTheme(theme), "Theme imported", theme.id);
      paste.value = "";
      importStatus.textContent = "";
      showImport(false);
    } catch (error) {
      importStatus.className = "form-status error";
      importStatus.textContent = error instanceof Error ? error.message : String(error);
    }
  });
  importBox.append(paste, el("div", { class: "form-actions" }, importStatus, addImported));

  const retry = el("button", { type: "button", class: "chip", text: "Try again" });
  retry.hidden = true;
  const load = async (): Promise<void> => {
    setBusy(true);
    retry.hidden = true;
    status.className = "form-status";
    status.textContent = "Loading themes…";
    try {
      replaceInstalledThemes(await listThemes());
      if (customThemes().length > 0) {
        status.textContent = "Moving browser themes to the library…";
        await migrateThemes();
      }
      status.textContent = "";
    } catch (error) {
      status.className = "form-status error";
      status.textContent = error instanceof Error ? error.message : String(error);
      retry.hidden = false;
    } finally {
      setBusy(false);
      paint();
      requestAnimationFrame(() => {
        const on = grid.querySelector<HTMLButtonElement>('[aria-checked="true"]');
        if (on !== null && grid.scrollWidth > grid.clientWidth)
          grid.scrollLeft = on.offsetLeft - grid.offsetLeft - (grid.clientWidth - on.offsetWidth) / 2;
      });
    }
  };
  retry.addEventListener("click", () => {
    if (!busy) void load();
  });
  void load();

  return el(
    "section",
    { class: "settings-section theme-studio" },
    el(
      "div",
      { class: "theme-library" },
      el(
        "div",
        { class: "library-head" },
        el("h3", { text: "Themes" }),
        el("div", { class: "library-actions" }, newBtn, toggleImport),
      ),
      importBox,
      status,
      retry,
      grid,
    ),
    paneSlot,
  );
}
