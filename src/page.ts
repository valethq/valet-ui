import { fontFaceCss } from "./app/bundled-fonts";
import { logoPairCss } from "./app/logo-pair";
import {
  CUSTOM_STYLE_ID,
  defaultThemeCss,
  INSTALLED_STYLE_ID,
  type Theme,
  THEME_CATALOG_ID,
  THEME_STYLE_ID,
  themeBootScript,
  themeCss,
} from "./app/themes";

const CSS = `
@property --sb-w { syntax: "<length>"; inherits: false; initial-value: 232px; }
@property --fv-w { syntax: "<length>"; inherits: false; initial-value: 560px; }
:root {
  --r-md: 14px;
  --r-lg: 20px;
  --r-xl: 26px;
  --st-done: #22c55e;
  --st-run: #f97316;
  --st-need: #eab308;
  --sb-w: 232px;
  --sb-inset: 12px;
  --sb-vinset: 10px;
  --sb-pad-l: 14px;
  --sb-pad-r: 12px;
  /* One motion language, taken from the sidebar: things travel in from where
   * they live while coming into focus (blur scales with size and travel). */
  --ease-focus: cubic-bezier(.22, 1, .36, 1);
  --ease-exit: cubic-bezier(.64, 0, .78, 0);
  --dur-focus: .42s;
  --dur-focus-sm: .24s;
  /* Exits are quicker than entrances and speed up as they go. */
  --dur-out: .24s;
  --blur-lg: 16px;
  --blur-md: 10px;
  --blur-sm: 4px;
  --tint: color-mix(in srgb, var(--text) 6%, transparent);
  --tint-strong: color-mix(in srgb, var(--text) 10%, transparent);
}
${fontFaceCss()}
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
html, body { height: 100%; }
body {
  margin: 0;
  font: 14px/1.55 var(--font);
  font-feature-settings: var(--font-features);
  letter-spacing: -0.006em;
  -webkit-font-smoothing: antialiased;
  background: var(--bg);
  color: var(--text);
}
* { scrollbar-width: thin; scrollbar-color: var(--strong) transparent; }
::selection { background: color-mix(in srgb, var(--accent) 28%, transparent); }
button, input, select, textarea { font: inherit; color: inherit; }
button {
  background: var(--raised);
  border: 1px solid var(--border);
  border-radius: 999px;
  padding: 7px 14px;
  cursor: pointer;
  transition: background-color .15s ease, border-color .15s ease, color .15s ease, opacity .15s ease, box-shadow .15s ease, transform .14s var(--ease-focus);
}
button:hover { background: var(--tint-strong); }
button:active:not(:disabled) { transform: scale(.96); }
/* Wide buttons press in less, so their edges don't swim. */
:is(.auth button, .settings-tab, .settings-nav-row, .fb-dir, .fb-pick, .pp-btn, button.sub-row, .file-open, .blk-button, .derive .chip):active:not(:disabled) { transform: scale(.985); }
button:disabled { opacity: .35; cursor: default; }
:focus-visible { outline: 2px solid color-mix(in srgb, var(--accent) 55%, transparent); outline-offset: 2px; }
input[type=text], input[type=password] {
  background: var(--raised);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  padding: 10px 14px;
  transition: border-color .15s;
}
input:focus { outline: none; border-color: var(--strong); }

.icon { display: inline-flex; width: 18px; height: 18px; flex: none; }
.icon svg { width: 100%; height: 100%; }
.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--muted);
  flex: none;
}
.icon-btn:hover, .icon-btn[aria-expanded=true] { background: var(--tint); color: var(--text); }
.icon-btn:active:not(:disabled) { transform: scale(.9); }

.chip {
  position: relative;
  display: inline-flex;
  align-items: center;
  min-width: 0;
  height: 34px;
  border-radius: 999px;
  color: var(--muted);
  transition: background .15s, color .15s;
}
.chip:hover { background: var(--tint); color: var(--text); }
.chip select {
  -webkit-appearance: none;
  appearance: none;
  height: 100%;
  min-width: 0;
  max-width: 100%;
  background: transparent;
  border: none;
  border-radius: 999px;
  padding: 0 30px 0 12px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  text-overflow: ellipsis;
  field-sizing: content;
}
.chip.has-lead select { padding-left: 34px; }
.chip select:focus { outline: none; }
label.chip:focus-within { box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 40%, transparent); }
.chip select:disabled { cursor: default; }
.chip select option, .chip select optgroup { background: var(--surface); color: var(--text); }
.chip .lead, .chip .chevron { display: inline-flex; flex: none; pointer-events: none; }
label.chip .lead, label.chip .chevron { position: absolute; }
label.chip .lead { left: 12px; }
label.chip .chevron { right: 11px; }
.chip .lead > * { width: 15px; height: 15px; }
${logoPairCss()}
button.chip .lead > * { --fx-from: scale(.7); --fx-blur: 3px; animation: focus-in var(--dur-focus-sm) var(--ease-focus); }
.chip .chevron { opacity: .7; transition: transform .22s var(--ease-focus), opacity .15s ease; }
button.chip[aria-expanded=true] .chevron { transform: rotate(180deg); opacity: 1; }
.chip .chevron .icon { width: 13px; height: 13px; }
button.chip {
  gap: 7px;
  max-width: 100%;
  padding: 0 10px 0 12px;
  border: none;
  background: transparent;
  font-size: 13px;
  font-weight: 500;
}
button.chip:hover:not(:disabled), button.chip[aria-expanded=true] { background: var(--tint); color: var(--text); }
button.chip:active:not(:disabled) { transform: none; }
.chip-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.chip-text { display: inline-flex; flex-direction: column; min-width: 0; line-height: 1.15; text-align: left; }
.chip-sub { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 9.5px; font-weight: 400; color: var(--faint); }

.pop { position: relative; display: inline-flex; min-width: 0; }
.menu {
  position: absolute;
  left: 0;
  bottom: calc(100% + 8px);
  min-width: 220px;
  max-width: min(320px, calc(100vw - 24px));
  max-height: min(420px, 60vh);
  overflow-y: auto;
  padding: 6px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  box-shadow: 0 18px 48px -16px var(--shadow);
  z-index: 25;
  transform-origin: 18px bottom;
  --fx-from: translateY(6px) scale(.97);
  --fx-blur: 6px;
  animation: focus-in var(--dur-focus-sm) var(--ease-focus);
}
.menu.end { left: auto; right: 0; transform-origin: calc(100% - 18px) bottom; }
.session-actions .menu { left: auto; right: 0; transform-origin: calc(100% - 18px) bottom; }
.session-actions .menu.below { transform-origin: calc(100% - 18px) top; }
.menu.below { --fx-from: translateY(-6px) scale(.97); bottom: auto; top: calc(100% + 8px); transform-origin: 18px top; }
.menu.below.end { transform-origin: calc(100% - 18px) top; }
.menu.searchable {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.menu-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.menu-search {
  position: relative;
  z-index: 2;
  flex: none;
  width: 100%;
  margin: 0 0 4px;
  padding: 7px 10px;
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: var(--raised);
  font-size: 13px;
}
.menu-search:focus { outline: none; border-color: var(--strong); }
.pp, .pp-main { display: flex; flex-direction: column; gap: 8px; }
.pp-head, .fb-head { display: flex; align-items: center; gap: 6px; min-width: 0; }
.pp-title { font-size: 13px; font-weight: 500; }
.fb-back {
  display: inline-flex; flex: none; align-items: center; justify-content: center;
  width: 26px; height: 26px; border: none; border-radius: 8px; background: transparent; color: var(--muted);
}
.fb-back:hover { background: var(--tint); color: var(--text); }
.fb-back .icon { width: 14px; height: 14px; }
.fb { display: flex; flex-direction: column; gap: 6px; }
.fb-trail { display: flex; flex: 1; min-width: 0; overflow-x: auto; scrollbar-width: none; }
.fb-crumb {
  flex: none; padding: 3px 6px; border: none; border-radius: 6px; background: transparent;
  color: var(--muted); font-size: 12.5px;
}
.fb-crumb:hover { background: var(--tint); color: var(--text); }
.fb-crumb + .fb-crumb::before { content: "/"; margin-right: 6px; color: var(--faint); }
.fb-list { display: flex; flex-direction: column; flex: 1; min-height: 0; max-height: 220px; overflow-y: auto; }
.menu.panel[style*="height"] .fb-list { max-height: none; }
.fb-dir {
  display: flex; align-items: center; gap: 9px; width: 100%; padding: 6px 8px; border: none; border-radius: 10px;
  background: transparent; color: var(--text); font-size: 13px; text-align: left;
}
.fb-dir:hover, .fb-dir:focus-visible { background: var(--tint); outline: none; }
.fb-dir .icon { width: 15px; height: 15px; flex: none; color: var(--muted); }
.fb-dir span:last-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fb-new { padding-top: 4px; border-top: 1px solid var(--border); display: flex; gap: 4px; align-items: center; }
.fb-new-input, .fb-path, .pp-name {
  flex: 1; min-width: 0; width: 100%; padding: 6px 9px; border: 1px solid var(--border); border-radius: var(--r-md);
  background: var(--raised); font-size: 12.5px;
}
.fb-new-input:focus, .fb-path:focus, .pp-name:focus { outline: none; border-color: var(--strong); }
.fb > .fb-path { flex: none; }
.fb > :not(.fb-list) { flex-shrink: 0; }
.fb-new-ok { display: inline-flex; flex: none; padding: 6px; border: none; border-radius: 8px; background: var(--tint); color: var(--text); }
.fb-new-ok .icon { width: 14px; height: 14px; }
.fb-empty { padding: 8px; font-size: 12.5px; color: var(--faint); }
.fb-error { min-height: 0; font-size: 12px; color: var(--danger, #e5484d); overflow-wrap: anywhere; }
.fb-error:empty { display: none; }
.fb-pick, .pp-btn {
  padding: 8px 10px; border: 1px solid var(--border); border-radius: var(--r-md); background: var(--tint);
  color: var(--text); font-size: 13px;
}
.fb-pick:hover:not(:disabled), .pp-btn:hover { border-color: var(--strong); }
.pp-btn.danger { color: var(--danger, #e5484d); background: transparent; }
.pp-dir { padding: 0 2px; font-size: 12px; color: var(--faint); overflow-wrap: anywhere; }
.menu-empty { padding: 8px 10px; font-size: 12.5px; color: var(--faint); }
.menu.leaving { animation: focus-out var(--dur-out) var(--ease-exit) forwards; }
/* The shared entrance and exit. Each user sets --fx-from (where it travels
 * from, and back to) and --fx-blur. */
@keyframes focus-in { from { opacity: 0; filter: blur(var(--fx-blur, var(--blur-md))); transform: var(--fx-from, none); } }
@keyframes focus-out { to { opacity: 0; filter: blur(var(--fx-blur, var(--blur-md))); transform: var(--fx-from, none); } }
.leaving { pointer-events: none; }
/* Content swapped in place re-enters (enter() in motion.ts): rising, or from the side it lives on. */
.fx-in { --fx-from: translateY(6px); --fx-blur: var(--blur-sm); animation: focus-in var(--dur-focus-sm) var(--ease-focus); }
.fx-in.fwd { --fx-from: translateX(24px); }
.fx-in.back { --fx-from: translateX(-24px); }
/* The exit for things hidden in place (setShown() in dom.ts); it overrides their own entrance. */
.fx-out { animation: focus-out var(--dur-out) var(--ease-exit) forwards !important; }
.icon.fx-pop { --fx-from: scale(.4); --fx-blur: 2px; animation: focus-in .3s var(--ease-focus); }
.menu-row { display: flex; align-items: center; gap: 2px; border-radius: 12px; }
.menu-row:hover, .menu-row:focus-within { background: var(--tint); }
.menu-row.dragging { opacity: 0.6; cursor: grabbing; user-select: none; }
.menu-row.drop-before { box-shadow: 0 -2px 0 var(--accent); }
.menu-row.drop-after { box-shadow: 0 2px 0 var(--accent); }
.menu-row .menu-item { flex: 1; min-width: 0; }
.menu-row .menu-item:hover, .menu-row .menu-item:focus-visible { background: transparent; }
.menu-aside {
  display: inline-flex; flex: none; align-items: center; justify-content: center;
  width: 28px; height: 28px; margin-right: 4px; border: none; border-radius: 8px;
  background: transparent; color: var(--faint); opacity: 0; transition: opacity .15s, color .15s;
}
.menu-row:hover .menu-aside, .menu-row:focus-within .menu-aside, .menu-aside:focus-visible { opacity: 1; }
.menu-aside:hover { color: var(--text); }
.menu-aside .icon { width: 14px; height: 14px; }
@media (hover: none) { .menu-aside { opacity: 1; } }
.menu-section + .menu-section { margin-top: 4px; padding-top: 4px; border-top: 1px solid var(--border); }
.menu-title {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px 4px;
  font-size: 11.5px;
  color: var(--faint);
  background: var(--surface);
}
.menu-title .logo { width: 11px; height: 11px; filter: grayscale(1); }
.menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border: none;
  border-radius: 12px;
  background: transparent;
  color: var(--text);
  font-size: 13px;
  text-align: left;
}
.menu-item:hover, .menu-item:focus-visible { background: var(--tint); outline: none; }
.menu-item:active:not(:disabled) { transform: none; }
.menu-lead { display: inline-flex; flex: none; }
.menu-lead .logo, .menu-lead .icon { width: 16px; height: 16px; }
.menu-label { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.menu-check { display: inline-flex; flex: none; color: var(--muted); visibility: hidden; }
.menu-check .icon { width: 15px; height: 15px; }
.menu-item.selected .menu-check { visibility: visible; }
.menu-switch { position: relative; flex: none; width: 30px; height: 18px; border-radius: 999px; background: var(--strong); transition: background .15s; }
.menu-switch::after { content: ""; position: absolute; top: 3px; left: 3px; width: 12px; height: 12px; border-radius: 50%; background: var(--bg); transition: transform .15s; }
.menu-item[aria-checked=true] .menu-switch { background: var(--accent); }
.menu-item[aria-checked=true] .menu-switch::after { transform: translateX(12px); background: var(--on-accent); }
.logo { display: inline-block; flex: none; width: 14px; height: 14px; background: var(--logo) center / contain no-repeat; }
.logo.mono {
  background: currentColor;
  -webkit-mask: var(--logo) center / contain no-repeat;
  mask: var(--logo) center / contain no-repeat;
}

/* Clips the chat column while it slides into place after the sidebar pins or unpins. */
.app { position: relative; height: 100vh; height: 100dvh; overflow-x: clip; }
.chat-root { display: contents; }
.nav-toggle {
  width: 0;
  margin-right: -10px;
  opacity: 0;
  transform: scale(.6);
  visibility: hidden;
  overflow: hidden;
  transition: width var(--dur-focus) var(--ease-focus), margin var(--dur-focus) var(--ease-focus), opacity var(--dur-focus) var(--ease-focus), transform var(--dur-focus) var(--ease-focus), visibility 0s linear var(--dur-focus);
}
.app.collapsed .nav-toggle {
  width: 36px;
  margin: 0;
  opacity: 1;
  transform: none;
  visibility: visible;
  transition-delay: 0s;
}
.nav-backdrop { display: none; }
.sidebar-edge { display: none; position: fixed; top: 0; bottom: 0; left: 0; width: 14px; z-index: 19; }
.app.collapsed .sidebar-edge { display: block; }
.toasts {
  position: fixed;
  bottom: 22px;
  right: 22px;
  z-index: 30;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  max-width: min(420px, calc(100vw - 44px));
}
.toast {
  background: color-mix(in srgb, var(--danger) 14%, var(--surface));
  border: 1px solid color-mix(in srgb, var(--danger) 35%, var(--border));
  color: var(--text);
  padding: 11px 16px;
  border-radius: var(--r-md);
  box-shadow: 0 12px 32px -12px var(--shadow);
  font-size: 13px;
  --fx-from: translateX(calc(100% + 22px));
  --fx-blur: var(--blur-md);
  animation: focus-in var(--dur-focus) var(--ease-focus);
}
.toast.leaving { animation: focus-out var(--dur-out) var(--ease-exit) forwards; }

.sidebar {
  position: fixed;
  z-index: 20;
  top: var(--sb-vinset);
  bottom: var(--sb-vinset);
  left: var(--sb-vinset);
  width: var(--sb-w);
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 30px;
  box-shadow: 0 24px 64px -28px var(--shadow);
  transition: transform var(--dur-focus) var(--ease-focus), filter var(--dur-focus) var(--ease-focus), opacity var(--dur-focus) var(--ease-focus), visibility var(--dur-focus) var(--ease-focus);
}
/* Hidden once slid out, so the blurred, transparent sidebar and its pulsing dots stop costing paint. */
.app.collapsed .sidebar {
  transform: translateX(calc(-100% - var(--sb-vinset) - 24px));
  filter: blur(var(--blur-lg));
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition-duration: var(--dur-focus);
  transition-delay: 0s;
}
.app.collapsed:not(.no-peek) .sidebar-edge:hover + .sidebar,
.app.collapsed:not(.no-peek) .sidebar:hover,
.app.collapsed:not(.no-peek) .sidebar:has(select:focus) {
  transform: none;
  filter: blur(0);
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
  transition-duration: var(--dur-focus);
  transition-delay: 0s;
}
.sidebar-resizer {
  position: fixed;
  z-index: 21;
  top: calc(var(--sb-vinset) + 30px);
  bottom: calc(var(--sb-vinset) + 30px);
  left: calc(var(--sb-vinset) + var(--sb-w) - 4px);
  width: 8px;
  cursor: col-resize;
  touch-action: none;
  border-radius: 4px;
}
.sidebar-resizer::after {
  content: "";
  position: absolute;
  top: 50%;
  left: 3px;
  width: 2px;
  height: 40px;
  transform: translateY(-50%);
  border-radius: 2px;
  background: var(--accent);
  opacity: 0;
  transition: opacity .15s ease;
}
.sidebar-resizer:hover::after, .sidebar-resizer:focus-visible::after { opacity: .5; }
.app.collapsed .sidebar-resizer { display: none; }
.app.resizing { user-select: none; cursor: col-resize; }
.pane-resize-guide { position: fixed; z-index: 22; width: 2px; border-radius: 2px; background: var(--accent); pointer-events: none; will-change: transform; }
.sidebar-head .actions { display: flex; align-items: center; }
.sidebar-head { display: flex; align-items: center; justify-content: space-between; padding: 12px var(--sb-pad-r) 2px calc(var(--sb-pad-l) + 10px); }
.sidebar .brand { font-family: var(--font-head); font-weight: 650; font-size: 16px; letter-spacing: -0.02em; }
.sidebar .project-picker { padding: 2px var(--sb-pad-r) 4px var(--sb-pad-l); }
.sidebar .project-picker .chip { display: flex; width: 100%; height: 32px; background: none; color: var(--muted); border-radius: var(--r-md); }
.sidebar .project-picker .chip:hover { background: var(--tint); color: var(--text); }
.sidebar .project-picker .pop { display: flex; width: 100%; }
.sidebar .project-picker .chip-label { flex: 1; text-align: left; font-size: 13.5px; }
.sidebar .project-picker button.chip { justify-content: flex-start; padding: 0 10px; }
.sidebar .project-picker .chip .chevron { margin-left: auto; }
.project-pop .menu { left: 0; right: 0; min-width: 0; max-width: none; width: 100%; }
.menu.panel { padding: 8px; max-height: min(540px, 85vh); display: flex; flex-direction: column; }
.menu.panel > .pp { flex: 1; min-height: 0; }
.pp > .fb { flex: 1; min-height: 0; }
.menu > .swap-in { --fx-from: translateY(4px); --fx-blur: 4px; animation: focus-in var(--dur-focus-sm) var(--ease-focus); }
.session-search { display: flex; align-items: center; gap: 8px; margin: 0 var(--sb-pad-r) 0 var(--sb-pad-l); padding: 0 10px; height: 32px; border-radius: var(--r-md); color: var(--faint); }
.session-search:hover, .session-search:focus-within { background: var(--tint); color: var(--muted); }
.session-search .icon { width: 14px; height: 14px; flex: none; }
.session-search input { flex: 1; min-width: 0; padding: 0; border: none; background: none; font-size: 13px; color: var(--text); }
.session-search input:focus { outline: none; }
.session-search input::placeholder { color: var(--faint); }
.sidebar .sessions { position: relative; flex: 1; overflow-y: auto; padding: 2px var(--sb-pad-r) 2px var(--sb-pad-l); display: flex; flex-direction: column; gap: 4px; }
.sidebar .sessions {
  -webkit-mask: linear-gradient(to bottom, transparent, #000 22px, #000 calc(100% - 22px), transparent);
  mask: linear-gradient(to bottom, transparent, #000 22px, #000 calc(100% - 22px), transparent);
  padding-block: 22px;
}
.session-row {
  display: flex;
  align-items: center;
  width: 100%;
  text-align: left;
  padding: 5px 10px;
  border: none;
  border-radius: var(--r-md);
  background: transparent;
  cursor: pointer;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.3;
  overflow: hidden;
  flex: none;
  position: relative;
  content-visibility: auto;
  /* Estimated content height of the single-line title and metadata, before padding and borders. */
  contain-intrinsic-block-size: auto 31.2px;
}
.session-row:hover { background: var(--tint); color: var(--text); }
.session-row:active:not(:disabled) { transform: scale(.985); }
.session-row.open { background: var(--raised); color: var(--text); }
.session-row.enter { --fx-from: translateX(-12px); --fx-blur: var(--blur-sm); animation: focus-in var(--dur-focus) var(--ease-focus) backwards; }
.session-item.fx-out { --fx-from: translateX(-12px); --fx-blur: var(--blur-sm); }
.session-row.opening { animation: row-open .3s var(--ease-focus); }
.session-row.closing { animation: row-close .3s var(--ease-focus); }
@keyframes row-open { from { background-color: transparent; color: var(--muted); } }
@keyframes row-close { from { background-color: var(--raised); color: var(--text); } }
.dot { flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--st-done); }
.dot.running { background: var(--st-run); animation: pulse 1.4s ease-in-out infinite; }
.dot.attention { background: var(--st-need); animation: attention-flash 1s ease-in-out infinite; }
@keyframes attention-flash {
  0%, 100% { opacity: 1; box-shadow: 0 0 0 3px color-mix(in srgb, var(--st-need) 34%, transparent), 0 0 10px color-mix(in srgb, var(--st-need) 70%, transparent); }
  50% { opacity: .35; box-shadow: 0 0 0 1px color-mix(in srgb, var(--st-need) 12%, transparent); }
}
.dot.stale { background: var(--faint); }
.dot.failed { background: var(--danger); }
.dot.pop { animation: dot-pop .36s var(--ease-focus); }
.dot.running.pop { animation: dot-pop .36s var(--ease-focus), pulse 1.4s ease-in-out .36s infinite; }
.dot.attention.pop { animation: dot-pop .36s var(--ease-focus), attention-flash 1s ease-in-out .36s infinite; }
@keyframes dot-pop { from { opacity: .3; transform: scale(.3); } 55% { transform: scale(1.2); } }
.session-row .text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.session-row .meta { display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--faint); }
.session-row .meta .pin { display: inline-flex; flex: none; color: var(--muted); }
.session-row .meta .pin .icon { width: 11px; height: 11px; }
.session-row .meta-text { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.session-row .meta .subs { display: inline-flex; align-items: center; gap: 4px; flex: none; color: var(--muted); }
.session-row .meta .subs::before { content: "·"; color: var(--faint); margin-right: 2px; }
.session-row .meta .subs .icon { width: 11px; height: 11px; }
.session-row .meta .subs.live { color: var(--st-run); }
.session-row .meta .subs.need { color: var(--st-need); }
.session-row .meta .subs.bad { color: var(--danger); }
.session-row[data-unread="1"] .title { font-weight: 550; }
.session-row .title { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.session-item { position: relative; display: flex; flex: none; }
.session-item .session-row { padding-right: 36px; }
.session-item .row-more { position: absolute; top: calc(50% - 21px); bottom: auto; right: 0; width: 28px; height: 28px; opacity: 0; transition: opacity .15s ease, background-color .15s ease, color .15s ease; }
.session-item:hover .row-more, .session-item:focus-within .row-more, .row-more[aria-expanded=true] { opacity: 1; }
.menu.session-menu { position: fixed; bottom: auto; }
.menu-item.danger { color: var(--danger); }
@media (hover: none) { .session-item .row-more { opacity: 1; } }
.sidebar-foot { display: flex; align-items: center; justify-content: space-between; padding: 4px var(--sb-pad-r) 12px var(--sb-pad-l); }

.main {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-width: 0;
  min-height: 0;
  margin-left: calc(var(--sb-vinset) + var(--sb-w) + var(--sb-inset));
}
.app.collapsed .main { margin-left: 0; }
.main { position: relative; }
.chat-header {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: calc(2 * 1.35em + 32px);
  padding: 12px max(16px, calc((100% - 812px) / 2)) 28px;
  background: linear-gradient(var(--bg) 62%, color-mix(in srgb, var(--bg) 0%, transparent));
  pointer-events: none;
}
.chat-header > * { pointer-events: auto; }
.chat-header .title-group { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; flex: 0 1 auto; min-width: 0; }
/* Toggle + title stay left (the toggle's width transition makes room for the
 * title when collapsed); the session menu is pinned right. */
.chat-header > :last-child { margin-left: auto; }
.chat-header .title-line { display: flex; align-items: baseline; gap: 6px; min-width: 0; max-width: 100%; }
.chat-header .crumb { display: inline-flex; align-items: center; gap: 4px; max-width: min(100%, 320px); padding: 2px 6px 2px 2px; margin-left: -2px; border: none; border-radius: var(--r-md); background: none; color: var(--faint); font-size: 11.5px; line-height: 1.3; cursor: pointer; transition: color .15s, background-color .15s; }
.chat-header .crumb:hover { color: var(--text); background: var(--tint); }
.chat-header .crumb .icon { width: 12px; height: 12px; }
.chat-header .crumb-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sub-tag { flex: none; font-family: var(--mono); font-size: 10.5px; line-height: 1.4; padding: 0 7px; border: 1px solid var(--border); border-radius: 99px; color: var(--faint); white-space: nowrap; }
.chat-header .session-title { font-family: var(--font-head); font-weight: 400; font-size: 15px; line-height: 1.35; letter-spacing: -0.01em; flex: 0 1 auto; min-width: 0; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
.chat-header .suffix { flex: none; color: var(--faint); }
@keyframes pulse { 50% { opacity: .3; } }

.messages {
  flex: 1;
  container: chat / inline-size;
  overflow-y: auto;
  padding: calc(2 * 1.35em + 44px) max(16px, calc((100% - 812px) / 2)) 20px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.main[data-landing] { justify-content: center; }
.main[data-landing] .messages { flex: none; overflow: visible; padding-block: 0 20px; }
.msg { max-width: 100%; contain: layout style; }
.messages > .enter { --fx-from: translateY(10px); --fx-blur: var(--blur-sm); animation: focus-in var(--dur-focus) var(--ease-focus); }
.messages > .msg.user.enter { --fx-from: translate(8px, 6px); }
.messages > .fade { --fx-blur: var(--blur-sm); animation: focus-in .3s var(--ease-focus); }
.msg, .msg .bubble { min-width: 0; }
.msg.user { align-self: flex-end; max-width: 82%; }
.msg.assistant, .msg.system, .msg.tool { align-self: stretch; }
.msg .bubble { white-space: normal; overflow-wrap: break-word; }
.msg.user .bubble { background: var(--user); border-radius: var(--r-lg); border-bottom-right-radius: 8px; padding: 10px 16px; }
.msg.assistant .bubble { padding: 0 2px; }
.work-disclosure > summary { display: inline-flex; align-items: center; gap: 6px; padding: 4px 0; color: var(--muted); font-size: 13px; cursor: pointer; list-style: none; }
.work-disclosure > summary::-webkit-details-marker { display: none; }
.work-disclosure > summary:hover { color: var(--text); }
.working-status { font-variant-numeric: tabular-nums; }
.work-disclosure > summary .icon { width: 14px; height: 14px; transition: transform .2s var(--ease-focus); }
.work-disclosure[open] > summary .icon { transform: rotate(90deg); }
.working-body { display: grid; gap: 8px; margin: 4px 0 10px; padding-left: 12px; border-left: 1px solid var(--border); }
.working-body:empty { margin: 0; border: 0; }
.work-activity > summary { font-size: 12px; color: var(--faint); }
.work-activity-body { margin: 2px 0 6px; padding-left: 10px; border-left: 1px solid var(--border); }
.working:has(+ *) { margin-bottom: 8px; }
.msg.system .bubble, .msg.tool .bubble { border: 1px dashed var(--border); border-radius: var(--r-md); padding: 8px 14px; color: var(--muted); font-size: 13px; }
.msg.system.bare .bubble { border: none; padding: 0 2px; color: inherit; font-size: inherit; }
.msg .bubble pre {
  background: var(--code);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  padding: 12px 14px;
  overflow-x: auto;
  white-space: pre;
  font-size: 12.5px;
  line-height: 1.6;
}
.msg .bubble .code-block { position: relative; margin: 0 0 10px; }
.msg .bubble .code-block pre { margin: 0; }
.msg .bubble .code-copy { position: absolute; top: 6px; right: 6px; width: 26px; height: 26px; color: var(--faint); opacity: 0; transition: opacity .15s; }
.msg .bubble .code-copy .icon { width: 14px; height: 14px; }
.msg .bubble .code-block:hover .code-copy, .msg .bubble .code-copy:focus-visible { opacity: 1; }
.msg .bubble .code-copy:hover { color: var(--text); }
@media (hover: none) { .msg .bubble .code-copy { opacity: 1; } }
.msg .bubble code { font-family: var(--mono); font-size: 0.9em; }
.msg .bubble p > code, .msg .bubble code.inline { background: var(--raised); border-radius: 6px; padding: 2px 6px; }
.msg .bubble p { margin: 0 0 10px; white-space: pre-wrap; }
.msg .bubble p:last-child { margin-bottom: 0; }
.msg .bubble ul, .msg .bubble ol { margin: 0 0 10px; padding-left: 22px; }
.msg .bubble li { white-space: pre-wrap; }
.msg .bubble .md-quote {
  border-left: 3px solid var(--strong);
  padding-left: 12px;
  color: var(--muted);
  white-space: pre-wrap;
  margin: 0 0 10px;
}
.md-h { font-family: var(--font-head); font-weight: 650; margin: 6px 0 8px; letter-spacing: -0.01em; }
.md-h1, .md-h2 { font-size: 1.15em; }
.msg .bubble a { color: var(--accent); text-underline-offset: 3px; }
.file-link {
  display: inline-flex; align-items: baseline; gap: 5px; max-width: 100%; vertical-align: baseline;
  padding: 0 7px 0 6px; border: 1px solid var(--border); border-radius: 7px; background: var(--raised);
  color: var(--text); text-decoration: none; font-size: .95em; line-height: 1.5; cursor: pointer;
  transition: background-color .15s, border-color .15s, color .15s;
}
.msg .bubble a.file-link { color: var(--text); }
.file-link.mono { font-family: var(--mono); font-size: .86em; }
.file-link .icon { width: 12px; height: 12px; align-self: center; color: var(--faint); }
.file-link > span:not(.icon) { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.file-link .ln { flex: none; color: var(--faint); }
.file-link:hover { background: var(--tint-strong); border-color: var(--strong); }
.file-link:focus-visible { outline-offset: 1px; }
.msg .bubble a.file-link.missing { color: var(--faint); text-decoration: line-through; text-decoration-color: var(--strong); }
.stream-link {
  display: inline-flex; align-items: baseline; gap: 5px; max-width: 100%; vertical-align: baseline;
  padding: 0 7px 0 6px; border: 1px solid var(--border); border-radius: 7px; background: var(--raised);
  color: var(--text); text-decoration: none; font-size: .95em; line-height: 1.5; cursor: pointer;
  transition: background-color .15s, border-color .15s, color .15s;
}
.msg .bubble a.stream-link { color: var(--text); }
.stream-link.mono { font-family: var(--mono); font-size: .86em; }
.stream-link .icon { width: 12px; height: 12px; align-self: center; color: var(--faint); }
.stream-link > span:not(.icon) { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.stream-link:hover { background: var(--tint-strong); border-color: var(--strong); }
.stream-link:focus-visible { outline-offset: 1px; }
.stream-link[data-probe="checking"] .icon { animation: pulse 1.4s ease-in-out infinite; }
.stream-link[data-probe="home"] {
  color: color-mix(in srgb, var(--ok) 38%, var(--text));
  border-color: color-mix(in srgb, var(--ok) 30%, var(--border));
  background: color-mix(in srgb, var(--ok) 7%, var(--raised));
}
.stream-link[data-probe="home"] .icon { color: color-mix(in srgb, var(--ok) 68%, var(--muted)); }
.stream-link[data-probe="away"] {
  color: color-mix(in srgb, var(--danger) 30%, var(--muted));
  border-color: color-mix(in srgb, var(--danger) 24%, var(--border));
  background: color-mix(in srgb, var(--danger) 5%, var(--raised));
}
.stream-link[data-probe="away"] .icon { color: color-mix(in srgb, var(--danger) 58%, var(--muted)); }
.stream-link[data-probe="error"] {
  color: color-mix(in srgb, var(--warn) 32%, var(--muted));
  border-color: color-mix(in srgb, var(--warn) 26%, var(--border));
  background: color-mix(in srgb, var(--warn) 6%, var(--raised));
}
.stream-link[data-probe="error"] .icon { color: color-mix(in srgb, var(--warn) 62%, var(--muted)); }
.msg .bubble hr { border: none; border-top: 1px solid var(--border); margin: 12px 0; }
.msg .meta { display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--faint); margin: 5px 4px 0; }
.msg .meta .logo { width: 13px; height: 13px; background: currentColor; -webkit-mask: var(--logo) center / contain no-repeat; mask: var(--logo) center / contain no-repeat; }
.msg.user .meta { justify-content: flex-end; }
.msg .meta .copy-btn, .msg .meta .fork-btn { width: 26px; height: 26px; color: var(--faint); margin: -4px 0 -4px -6px; }
.msg.user .meta .copy-btn, .msg.user .meta .fork-btn { margin-left: 0; margin-right: -6px; }
.msg .meta .copy-btn .icon, .msg .meta .fork-btn .icon { width: 14px; height: 14px; }
.msg .meta .copy-btn:hover, .msg .meta .fork-btn:hover { color: var(--text); }
.queued-badge { align-self: center; font-size: 11.5px; color: var(--faint); white-space: nowrap; padding: 0 4px; --fx-from: translateX(6px); --fx-blur: 3px; animation: focus-in var(--dur-focus-sm) var(--ease-focus); }

.part-row {
  width: fit-content;
  max-width: 100%;
  margin: 0 0 2px;
  font-size: 12px;
}
.part-row[open] { margin: 2px 0 8px; }
.part-row summary {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 3px 0;
  cursor: pointer;
  color: var(--faint);
  list-style: none;
  transition: color .2s, transform .2s var(--ease-focus);
}
.part-row summary > span:first-of-type { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.part-row summary::-webkit-details-marker { display: none; }
.part-row summary:hover { color: var(--text); transform: translateX(3px); }
.part-row summary:hover .status { color: var(--muted); }
.part-row summary::before, .set-adv > summary::before {
  content: "";
  flex: none;
  width: 5px;
  height: 5px;
  border-right: 1.5px solid currentColor;
  border-bottom: 1.5px solid currentColor;
  transform: rotate(-45deg);
  transition: transform .2s var(--ease-focus);
}
.part-row[open] summary::before, .set-adv[open] > summary::before { transform: rotate(45deg); }
.part-row .status { margin-left: 4px; flex: none; transition: color .2s; font-size: 10.5px; color: var(--faint); font-family: var(--mono); white-space: nowrap; }
.part-row .status.running { color: var(--accent); }
.part-row .status.failed { color: var(--danger); }
.part-row .status.error, .part-row .status.denied { color: var(--danger); }
.part-row .status.need { color: var(--st-need); }
.part-row .ix-sum { margin: 0 0 6px; color: var(--muted); }
/* A light sweeps across live status text. */
.part-row > summary .status[data-live], .sub-status[data-live], .working-status[data-live], .conn-status {
  --shim: var(--faint);
  color: transparent;
  background: linear-gradient(100deg, var(--shim) 40%, var(--text) 50%, var(--shim) 60%) 100% 0 / 250% 100% no-repeat;
  -webkit-background-clip: text;
  background-clip: text;
  animation: shimmer 2s linear infinite;
}
.part-row > summary .status.running[data-live] { --shim: var(--accent); }
@keyframes shimmer { to { background-position: 0 0; } }
.part-row.warn > summary { color: var(--warn); }
.part-row.error > summary { color: var(--danger); }
.part-fields { display: grid; grid-template-columns: auto 1fr; gap: 2px 12px; margin: 0 0 6px; font-family: var(--mono); font-size: 11.5px; }
.part-fields dt { color: var(--faint); }
.part-fields dd { margin: 0; color: var(--muted); overflow-wrap: anywhere; }
.part-origin { margin-top: 6px; font-size: 10.5px; color: var(--faint); }
.part-origin a { color: inherit; text-underline-offset: 2px; }
.part-row .body { margin: 4px 0 0 8px; padding: 2px 0 2px 12px; border-left: 2px solid var(--border); max-height: 260px; overflow-y: auto; }
.part-row::details-content, .set-adv::details-content, .work-disclosure::details-content {
  block-size: 0;
  overflow-y: clip;
  opacity: 0;
  interpolate-size: allow-keywords;
  transition: block-size .25s var(--ease-focus), opacity .22s ease, content-visibility .25s allow-discrete;
}
.part-row[open]::details-content, .set-adv[open]::details-content, .work-disclosure[open]::details-content { block-size: auto; opacity: 1; }
.part-row.toggled .body, .working.toggled > .working-body, .work-activity.toggled > .work-activity-body { --fx-from: translateY(-4px); --fx-blur: 3px; animation: focus-in .3s var(--ease-focus); }
.part-row .body pre { margin: 0; padding: 0; border: none; border-radius: 0; background: none; white-space: pre-wrap; overflow-wrap: anywhere; font-family: var(--mono); font-size: 11.5px; line-height: 1.55; color: var(--muted); }
.part-row + :not(.part-row), :not(.part-row) + .part-row { margin-top: 10px; }
.sub-card { display: flex; flex-direction: column; gap: 2px; width: min(100%, 460px); margin: 8px 0; padding: 10px 6px 6px; border: 1px solid var(--border); border-radius: var(--r-md); background: var(--raised); font-size: 13px; line-height: 1.4; }
.sub-card.failed { border-color: color-mix(in srgb, var(--danger) 35%, var(--border)); }
.sub-top { display: flex; align-items: center; gap: 8px; padding: 0 8px 6px; font-size: 11px; color: var(--faint); }
.sub-top .sub-tag { padding: 0; border: none; font-size: 11px; color: var(--muted); }
.sub-status { margin-left: auto; font-family: var(--mono); font-size: 10.5px; white-space: nowrap; }
.sub-stage { padding: 6px 8px 2px; font-size: 10.5px; letter-spacing: .04em; text-transform: uppercase; color: var(--faint); }
.sub-row { display: flex; align-items: center; gap: 9px; width: 100%; min-height: 34px; padding: 6px 8px; border: none; border-radius: calc(var(--r-md) - 4px); background: none; color: var(--text); font: inherit; text-align: left; }
button.sub-row { cursor: pointer; transition: background-color .15s; }
button.sub-row:hover { background: var(--tint); }
.sub-row.idle { color: var(--faint); }
.sub-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sub-state { flex: none; font-family: var(--mono); font-size: 10.5px; color: var(--faint); white-space: nowrap; }
.sub-row .icon { flex: none; width: 14px; height: 14px; color: var(--faint); transition: transform .2s var(--ease-focus), color .15s; }
button.sub-row:hover .icon { color: var(--accent); transform: translateX(3px); }
.dot.idle { background: none; box-shadow: inset 0 0 0 1.5px var(--faint); }
.part-row .trunc { color: var(--faint); }
.part-row .show-all { width: 24px; height: 24px; vertical-align: middle; margin-left: 4px; }
.part-row .show-all .icon { width: 14px; height: 14px; }
.part-notice { font-size: 12.5px; color: var(--muted); padding: 2px 4px; }
.part-notice.warn { color: var(--warn); }
.part-notice.error { color: var(--danger); }
.part-summary { font-size: 13px; color: var(--muted); border-left: 3px solid var(--strong); padding: 4px 12px; margin-bottom: 8px; }
.divider {
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--faint);
  font-size: 12px;
}
.divider::before, .divider::after { content: ""; flex: 1; border-top: 1px solid var(--border); }
.divider span { text-align: center; padding: 3px 12px; border-radius: 999px; background: var(--raised); }

.md-table { overflow-x: auto; margin: 0 0 10px; border: 1px solid var(--border); border-radius: var(--r-md); }
.md-table table { border-collapse: collapse; font-size: 13.5px; width: 100%; }
.md-table th, .md-table td { padding: 7px 12px; text-align: left; }
.md-table thead th { background: var(--surface); border-bottom: 1px solid var(--border); font-weight: 600; }
.md-table tbody tr + tr td { border-top: 1px solid var(--border); }
.md-table .ta-c { text-align: center; }
.md-table .ta-r { text-align: right; }

.composer-wrap { position: relative; padding: 4px max(16px, calc((100% - 812px) / 2)) 18px; }
.composer-wrap::before {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: 100%;
  height: 24px;
  z-index: 4;
  background: linear-gradient(transparent, var(--bg) 90%);
  pointer-events: none;
}
.main[data-landing] .composer-wrap::before { display: none; }
.composer {
  position: relative;
  display: flex;
  flex-direction: column;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r-xl);
  box-shadow: 0 10px 40px -16px var(--shadow);
  transition: border-color .2s ease, box-shadow .25s ease;
}
.composer:focus-within {
  border-color: var(--strong);
  box-shadow: 0 10px 40px -16px var(--shadow), 0 0 0 3px color-mix(in srgb, var(--text) 5%, transparent);
}
.composer textarea {
  resize: none;
  min-height: 52px;
  max-height: 200px;
  background: transparent;
  border: none;
  outline: none;
  padding: 15px 20px 4px;
  line-height: 1.5;
}
.composer textarea::placeholder { color: var(--faint); }
.emoji-suggestions { left: 8px; width: min(320px, calc(100% - 16px)); min-width: 0; max-height: min(320px, 32dvh); }
.emoji-suggestions:not([hidden]) { display: flex; flex-direction: column; overflow: hidden; }
.emoji-suggestions .menu-title { flex: none; }
.emoji-suggestions .menu-item[aria-selected="true"] { background: var(--tint); }
.emoji-suggestions .emoji-glyph { flex: 0 0 24px; text-align: center; font-size: 20px; line-height: 1; }
@supports (field-sizing: content) { .composer textarea { field-sizing: content; width: 100%; } }
.composer-bar { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 8px 8px; }
.composer-bar .controls { display: flex; align-items: center; gap: 2px; min-width: 0; flex: 1 1 auto; }
.composer-bar .actions { display: flex; align-items: center; gap: 6px; flex: none; }
.model-pop { flex: 0 1 auto; max-width: 260px; }
.effort-pop { flex: none; }
.context-bar {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 999px;
  cursor: default;
  --fx-from: scale(.8);
  --fx-blur: 3px;
  animation: focus-in .3s var(--ease-focus);
}
.context-bar:hover, .context-bar:focus-visible { background: var(--tint); }
.context-bar:focus { outline: none; }
.context-bar .tip {
  position: absolute;
  right: -6px;
  bottom: calc(100% + 10px);
  padding: 7px 12px;
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: var(--raised);
  box-shadow: 0 12px 32px -12px var(--shadow);
  color: var(--text);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  opacity: 0;
  transform: translateY(4px);
  pointer-events: none;
  transition: opacity .12s, transform .12s;
  z-index: 5;
}
.context-bar:hover .tip, .context-bar:focus .tip { opacity: 1; transform: none; }
@property --fill { syntax: "<percentage>"; inherits: false; initial-value: 0%; }
@property --ring { syntax: "<color>"; inherits: false; initial-value: transparent; }
.ring {
  --ring: var(--text);
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: conic-gradient(var(--ring) var(--fill), var(--strong) 0);
  transition: --fill .5s var(--ease-focus), --ring .3s ease;
  -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 3.5px), #000 calc(100% - 3px));
  mask: radial-gradient(farthest-side, transparent calc(100% - 3.5px), #000 calc(100% - 3px));
}
.ring.warm { --ring: var(--warn); }
.ring.hot { --ring: var(--danger); }
.composer .send, .composer .stop { width: 36px; height: 36px; }
.composer .send { background: var(--accent); color: var(--on-accent); }
.composer .send:hover:not(:disabled) { background: color-mix(in srgb, var(--accent) 85%, var(--bg)); color: var(--on-accent); }
.composer .send:disabled { background: var(--raised); color: var(--faint); opacity: 1; }
.composer .send .icon { transition: transform .22s var(--ease-focus); }
.composer .send:disabled .icon { transform: translateY(2px) scale(.9); }
.composer .stop { --fx-from: scale(.7); --fx-blur: var(--blur-sm); background: var(--raised); color: var(--text); animation: focus-in var(--dur-focus-sm) var(--ease-focus); }
.composer .stop .icon { width: 16px; height: 16px; }
.composer.asking { border-color: color-mix(in srgb, var(--st-need) 32%, var(--border)); }
.composer:not(.asking) :is(.dock-req, .dock-form-slot) { display: none; }
.composer.asking .controls, .composer.asking .context-bar { display: none; }
.dock-req { display: flex; flex-direction: column; gap: 10px; padding: 16px 20px 14px; border-bottom: 1px solid var(--border); --fx-from: translateY(6px); --fx-blur: var(--blur-sm); animation: focus-in var(--dur-focus-sm) var(--ease-focus); }
/* While reshape() (motion.ts) eases the composer between sizes, its content stays pinned to the bottom edge and the top is revealed or rolled away. */
.composer.reshaping { overflow: hidden; justify-content: flex-end; }
.composer.reshaping > * { flex-shrink: 0; }
/* A bar button turning into the one that takes its place (morphButtons() in button-morph.ts). */
.btn-morph { position: absolute; z-index: 1; pointer-events: none; overflow: hidden; border: 1px solid transparent; }
.dock-head { display: flex; align-items: center; gap: 9px; min-height: 26px; }
.dock-head > .icon { width: 16px; height: 16px; color: var(--muted); }
.dock-title { font-weight: 600; font-size: 13.5px; min-width: 0; overflow-wrap: anywhere; }
.dock-step { margin-left: auto; display: inline-flex; align-items: center; gap: 2px; flex: none; font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }
.dock-step .icon-btn { width: 26px; height: 26px; }
.dock-step .icon-btn .icon { width: 14px; height: 14px; }
.dock-sum { color: var(--muted); font-size: 13.5px; margin-top: -4px; overflow-wrap: anywhere; max-height: 120px; overflow-y: auto; }
.dock-sum p { margin: 0 0 6px; }
.dock-sum p:last-child { margin-bottom: 0; }
.dock-cmd, .dock-detail pre { margin: 0; max-height: 200px; overflow-y: auto; padding: 10px 14px; background: var(--code); border: 1px solid var(--border); border-radius: 12px; font-family: var(--mono); font-size: 12.5px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
.dock-cmd .cwd { color: var(--faint); font-size: 11.5px; }
.dock-detail > summary { width: fit-content; cursor: pointer; font-size: 12px; color: var(--faint); list-style: none; }
.dock-detail > summary::-webkit-details-marker { display: none; }
.dock-detail > summary:hover { color: var(--text); }
.dock-detail[open] > summary { margin-bottom: 8px; }
.dock-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px 16px; padding: 14px 20px 6px; }
.dock-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; font-size: 12px; color: var(--muted); }
.dock-toggle { flex-direction: row; flex-wrap: wrap; align-items: center; gap: 10px; font-size: 13px; color: var(--text); cursor: pointer; }
.dock-toggle .dock-hint-text { flex-basis: 100%; }
.dock-hint-text { font-size: 11.5px; color: var(--faint); }
.dock-field :is(input:not([type=checkbox]), select, textarea) { width: 100%; background: var(--raised); border: 1px solid var(--border); border-radius: var(--r-md); padding: 9px 12px; color: var(--text); font-size: 13.5px; resize: vertical; }
.dock-field :is(input, select, textarea):focus { outline: none; border-color: var(--strong); }
.dock-field textarea { font-family: var(--mono); font-size: 12.5px; }
.dock-pills { display: flex; flex-wrap: wrap; gap: 4px; }
.dock-pills button { padding: 5px 12px; border-color: transparent; font-size: 12.5px; color: var(--muted); }
.dock-pills button[aria-pressed=true] { background: var(--accent); border-color: var(--accent); color: var(--on-accent); }
.dock-multi { display: grid; gap: 6px; }
.dock-multi-option { align-items: flex-start; }
.dock-multi-option > span { display: grid; gap: 2px; }
.dock-hint { flex: 1 1 auto; min-width: 0; padding-left: 12px; font-size: 12px; color: var(--muted); --fx-from: translateX(-4px); --fx-blur: 3px; animation: focus-in var(--dur-focus-sm) var(--ease-focus); }
.dock-buttons { display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: 6px; }
.dock-buttons:empty { display: none; }
.dock-btn { height: 34px; padding: 0 14px; font-size: 13px; font-weight: 500; white-space: nowrap; }
.dock-btn.primary { background: var(--accent); border-color: var(--accent); color: var(--on-accent); }
.dock-btn.primary:hover:not(:disabled) { background: color-mix(in srgb, var(--accent) 85%, var(--bg)); }
.dock-btn.outline { background: none; }
.dock-btn.ghost { background: none; border-color: transparent; color: var(--muted); }
.dock-btn.ghost:hover:not(:disabled) { color: var(--text); }
.composer.asking .composer-bar { flex-wrap: wrap; }
.composer.asking .actions { margin-left: auto; flex: 0 1 auto; min-width: 0; flex-wrap: wrap; justify-content: flex-end; }
.composer.asking .dock-buttons { flex: 0 1 auto; min-width: 0; }
.drop-overlay {
  position: absolute; inset: 0; z-index: 6; display: flex; align-items: center; justify-content: center;
  border: 1.5px dashed color-mix(in srgb, var(--accent) 60%, var(--border)); border-radius: inherit;
  background: color-mix(in srgb, var(--surface) 88%, var(--accent));
  color: var(--muted); opacity: 0; pointer-events: none; transition: opacity .18s ease;
}
.drop-overlay.on { opacity: 1; }
.drop-hint { display: flex; align-items: center; gap: 8px; font-size: 13.5px; }
.drop-hint .icon { width: 16px; height: 16px; }
.attach-row { display: flex; flex-wrap: wrap; gap: 6px; padding: 12px 14px 0; }
.attach-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 240px;
  height: 40px;
  padding: 0 4px 0 10px;
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: var(--raised);
  font-size: 13px;
  --fx-from: translateY(6px);
  --fx-blur: var(--blur-sm);
  animation: focus-in .3s var(--ease-focus);
}
.attach-chip.pending { opacity: .55; }
.attach-chip > .icon { width: 16px; height: 16px; flex: none; color: var(--muted); }
.attach-chip .attach-remove { width: 28px; height: 28px; flex: none; }
.attach-chip .attach-remove .icon { width: 14px; height: 14px; }
.attach-thumb { width: 28px; height: 28px; flex: none; object-fit: cover; border-radius: 6px; }
.attach-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* Images come into focus once loaded. */
.media-img { opacity: 0; filter: blur(var(--blur-md)); transition: opacity .3s var(--ease-focus), filter var(--dur-focus) var(--ease-focus), transform var(--dur-focus) var(--ease-focus); }
.media-img.loaded { opacity: 1; filter: none; }

/* A user's images: a deck dealt left to right, each card on the one before.
 * --step is how much of each card shows; hover spreads it as far as the
 * column allows, and the hovered card lifts above its neighbours. */
.deck {
  --card: 84px;
  --step: clamp(10px, calc(96px / var(--n)), 24px);
  display: flex;
  width: fit-content;
  max-width: 100%;
  margin: 0 0 6px auto;
  padding-top: 6px;
}
.deck:hover, .deck:focus-within { --step: min(calc(var(--card) + 6px), calc((80cqw - var(--card)) / max(1, var(--n) - 1))); }
.deck-card {
  position: relative;
  flex: none;
  width: var(--card);
  height: var(--card);
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--strong);
  border-radius: 12px;
  background: var(--raised);
  box-shadow: -6px 0 14px -4px var(--shadow);
  cursor: zoom-in;
  transition: margin var(--dur-focus) var(--ease-focus), transform .22s var(--ease-focus), box-shadow .22s ease, border-color .15s ease;
}
.deck-card:first-child { box-shadow: none; }
.deck-card + .deck-card { margin-left: calc(var(--step) - var(--card)); }
.deck-card:hover, .deck-card:focus-visible { z-index: 2; transform: translateY(-5px); border-color: var(--accent); box-shadow: 0 12px 24px -8px var(--shadow); background: var(--raised); }
.deck-card img { display: block; width: 100%; height: 100%; object-fit: cover; }
.deck.single .deck-card { width: auto; height: auto; min-width: var(--card); min-height: var(--card); }
.deck.single .deck-card img { width: auto; max-width: min(260px, 60cqw); max-height: 180px; }
.msg.enter .deck-card { animation: card-deal .42s var(--ease-focus) backwards; animation-delay: calc(var(--i) * 45ms + 40ms); }
@keyframes card-deal { from { opacity: 0; filter: blur(6px); transform: translateX(-18px); } }

/* Images the model presented: framed figures. */
.figures { display: flex; flex-direction: column; gap: 8px; max-width: 560px; margin: 4px 0 12px; }
.figures:last-child { margin-bottom: 0; }
.figures.grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
.part-figure { margin: 0; min-width: 0; overflow: hidden; border: 1px solid var(--border); border-radius: var(--r-md); background: var(--panel); --fx-from: translateY(8px); --fx-blur: 6px; animation: focus-in var(--dur-focus) var(--ease-focus); transition: border-color .15s ease; }
.part-figure:hover { border-color: var(--strong); }
.fig-pic {
  display: grid;
  place-items: center;
  width: 100%;
  min-height: 72px;
  padding: 0;
  overflow: hidden;
  border: none;
  border-radius: 0;
  background: repeating-conic-gradient(var(--raised) 0 25%, var(--panel) 0 50%) 0 0 / 16px 16px;
  cursor: zoom-in;
}
.fig-pic:hover { background: repeating-conic-gradient(var(--raised) 0 25%, var(--panel) 0 50%) 0 0 / 16px 16px; }
.fig-pic:active:not(:disabled) { transform: none; }
.fig-pic img { display: block; max-width: 100%; max-height: 360px; }
.fig-pic:hover img.loaded { transform: scale(1.012); }
.figures.grid .fig-pic img { width: 100%; height: 180px; max-height: none; object-fit: cover; object-position: top; }
.part-figure figcaption { display: flex; align-items: center; gap: 10px; min-width: 0; padding: 4px 6px 4px 12px; border-top: 1px solid var(--border); font-size: 12px; color: var(--muted); }
.part-figure .name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text); }
.part-figure .dim { flex: none; font-family: var(--mono); font-size: 11px; color: var(--faint); }
.part-figure .acts { display: flex; flex: none; margin-left: auto; }
.part-figure .fig-act { width: 28px; height: 28px; color: var(--faint); }
.part-figure .fig-act .icon { width: 14px; height: 14px; }
.figures.grid .dim, .figures.grid .fig-act:not([data-save]) { display: none; }

.part-file {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  max-width: 100%;
  padding: 2px;
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  font-size: 13px;
}
.file-open {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 6px 8px 6px 10px;
  border: none;
  border-radius: calc(var(--r-md) - 2px);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.file-open:hover { background: var(--tint); }
.file-open .icon { width: 16px; height: 16px; flex: none; color: var(--muted); }
.file-open span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.part-file .file-save { width: 28px; height: 28px; }
.part-file .file-save .icon { width: 14px; height: 14px; }

.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(0, 0, 0, .42);
  backdrop-filter: blur(6px);
  animation: fade-in var(--dur-focus) var(--ease-focus);
}
.modal-backdrop.leaving { animation: fade-out var(--dur-out) var(--ease-exit) forwards; }
.modal-backdrop.leaving .modal { animation: focus-out var(--dur-out) var(--ease-exit) forwards; }
@keyframes fade-in { from { opacity: 0; } }
@keyframes fade-out { to { opacity: 0; } }
.modal {
  display: flex;
  flex-direction: column;
  width: min(560px, 100%);
  max-height: min(760px, 100%);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r-xl);
  box-shadow: 0 30px 80px -24px var(--shadow);
  --fx-from: translateY(18px);
  --fx-blur: 12px;
  animation: focus-in var(--dur-focus) var(--ease-focus);
}
.modal:focus { outline: none; }
.modal-head { display: flex; align-items: center; justify-content: space-between; padding: 16px 14px 8px 24px; gap: 8px; }
.modal-head-start { display: flex; align-items: center; gap: 2px; min-width: 0; flex: 1; }
.modal-head h2 { font-family: var(--font-head); margin: 0; font-size: 17px; font-weight: 650; letter-spacing: -0.02em; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.modal-head .settings-back { flex: none; }
.modal-head .settings-back[hidden] { display: none; }
.modal-body { overflow-y: auto; padding: 0 0 24px; }
.modal.settings-modal { width: min(1040px, 100%); height: min(740px, 100%); max-height: none; }
.modal.settings-modal .modal-body { flex: 1; min-height: 0; display: flex; }
.settings-tabbed { display: flex; flex: 1; min-height: 0; width: 100%; }
.settings-tabs { display: flex; flex-direction: column; gap: 2px; flex: none; width: 188px; min-height: 0; overflow-y: auto; padding: 4px 12px 16px 16px; border-right: 1px solid var(--border); scrollbar-width: none; }
.settings-tabs::-webkit-scrollbar { display: none; }
.settings-group-label {
  margin: 12px 10px 4px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: .04em;
  text-transform: uppercase;
  color: var(--faint);
}
.settings-group-label:first-child { margin-top: 4px; }
.settings-tab {
  flex: none;
  padding: 8px 10px;
  border: 0;
  border-radius: var(--r-md);
  background: transparent;
  color: var(--muted);
  font-size: 13px;
  font-weight: 550;
  text-align: left;
  white-space: nowrap;
}
.settings-tab:hover { background: var(--tint); color: var(--text); }
.settings-tab[aria-selected=true] { background: var(--tint-strong); color: var(--text); font-weight: 650; }
.settings-tab:focus-visible { outline-offset: -2px; }
.settings-panels { flex: 1; min-width: 0; min-height: 0; overflow-y: auto; padding: 18px 24px 8px; }
.settings-drill {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  width: 100%;
}
.settings-nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 4px 16px 16px;
}
.settings-nav-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 44px;
  padding: 10px 10px;
  border: 0;
  border-radius: var(--r-md);
  background: transparent;
  color: var(--text);
  text-align: left;
}
.settings-nav-row:hover, .settings-nav-row:focus-visible { background: var(--tint); outline: none; }
.settings-nav-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.settings-nav-label { font-size: 13px; font-weight: 550; }
.settings-nav-sub {
  font-size: 11.5px;
  color: var(--faint);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.settings-nav-row .chevron { display: inline-flex; flex: none; color: var(--faint); opacity: .7; }
.settings-nav-row .chevron .icon { width: 16px; height: 16px; }
.settings-drill-page .set-head h3 { display: none; }
.settings-section { padding: 0; }
.settings-section.has-bar { padding-bottom: 8px; }
/* A settings page: a header, then one panel of rows per group. */
.set-head { display: flex; align-items: flex-start; gap: 16px; margin: 2px 0 22px; }
.set-head-text { flex: 1; min-width: 0; }
.set-head h3 { font-family: var(--font-head); display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 10px; margin: 0; font-size: 18px; font-weight: 650; letter-spacing: -.015em; }
.set-head .plugin-id { font-size: 11.5px; font-weight: 400; letter-spacing: 0; color: var(--faint); font-family: var(--mono); }
.set-head-desc { margin: 4px 0 0; font-size: 13px; color: var(--muted); text-wrap: pretty; }
.set-head .set-note { margin-top: 6px; }
.set-enabled { flex: none; display: flex; align-items: center; gap: 10px; padding-top: 2px; font-size: 13px; color: var(--muted); }
.set-enabled label { cursor: pointer; }
.set-enabled-hint { font-size: 12px; color: var(--warn); }
.set-enabled-hint[hidden] { display: none; }
.set-scope { display: flex; align-items: center; gap: 10px; margin: -8px 0 20px; font-size: 13px; color: var(--muted); }
.chip.set-scope-select { display: inline-flex; height: 32px; width: auto; min-width: 200px; background: var(--raised); border: 1px solid var(--border); border-radius: 10px; color: var(--text); }
.chip.set-scope-select select { font-size: 13px; font-weight: 400; }
.set-sec { margin: 0 0 24px; }
.set-sec[hidden] { display: none; }
.set-sec-title { margin: 0 0 8px 2px; font-size: 13px; font-weight: 600; color: var(--muted); }
.set-sec-desc { margin: -4px 0 10px 2px; font-size: 12.5px; color: var(--faint); }
/* A border rather than an outer ring: Advanced clips its content while it animates, which cut a ring's top and bottom. */
.set-list { border-radius: var(--r-lg); background: var(--surface); border: 1px solid color-mix(in srgb, var(--border) 75%, transparent); }
.set-list.runtime { padding: 14px 16px; }
.set-row { display: flex; align-items: center; gap: 12px 24px; min-height: 58px; padding: 13px 16px; }
.set-row[hidden] { display: none; }
.set-list > .set-row:not([hidden]) ~ .set-row:not([hidden]) { box-shadow: 0 -1px 0 color-mix(in srgb, var(--border) 75%, transparent); }
.set-row.stack { flex-direction: column; align-items: stretch; }
.set-row.display { display: block; min-height: 0; }
.set-row.locked .set-ctl { opacity: .55; }
.set-text { flex: 1; min-width: 0; }
.set-title { display: flex; align-items: center; gap: 6px; min-height: 20px; }
.set-label { font-size: 13.5px; font-weight: 550; }
.set-dot { flex: none; width: 6px; height: 6px; margin-left: 2px; border-radius: 50%; background: var(--accent); }
.set-dot[hidden] { display: none; }
.file-viewer .icon-btn.set-reset, .icon-btn.set-reset { width: 22px; height: 22px; margin: -2px 0; padding: 0; border: none; background: none; color: var(--faint); opacity: 0; transition: opacity .15s ease, color .15s ease, background-color .15s ease; }
.icon-btn.set-reset .icon { width: 13px; height: 13px; }
.icon-btn.set-reset[hidden] { display: none; }
.set-row:is(:hover, :focus-within) .set-reset, .set-reset:focus-visible { opacity: 1; }
.icon-btn.set-reset:hover { color: var(--text); background: var(--tint); }
@media (hover: none) { .icon-btn.set-reset { opacity: 1; } }
.set-desc { margin: 2px 0 0; max-width: 64ch; font-size: 12.5px; color: var(--faint); text-wrap: pretty; }
.set-note { margin-top: 4px; font-size: 12px; color: var(--faint); }
.set-note[hidden] { display: none; }
.set-note.warning { color: var(--warn); }
.set-note.error { color: var(--danger); }
.set-ctl { flex: none; display: flex; justify-content: flex-end; min-width: 0; max-width: 55%; }
.set-row.stack .set-ctl { display: block; max-width: none; }
.set-row:not(.stack) .set-ctl .input { width: 260px; }
.set-row:not(.stack) .set-ctl .input-unit .input { width: 96px; text-align: right; font-variant-numeric: tabular-nums; }
.set-row:not(.stack) .set-ctl .input[inputmode=decimal] { width: 96px; text-align: right; font-variant-numeric: tabular-nums; }
.set-row:not(.stack) .set-ctl .input-unit > span { color: var(--faint); font-size: 12.5px; }
.set-row:not(.stack) .set-ctl .chip.field-select { width: auto; min-width: 160px; max-width: 280px; }
.set-row:not(.stack) .set-ctl .input-group.row { flex-wrap: nowrap; }
.set-ctl .input, .set-ctl .chip.field-select { height: 34px; border-radius: 10px; }
.set-ctl textarea.input { height: auto; }
/* One Advanced group at the end of a page. */
.set-adv { margin: 0 0 24px; }
.set-adv > summary { display: inline-flex; align-items: center; gap: 8px; margin-left: -8px; padding: 6px 12px 6px 10px; border-radius: 999px; cursor: pointer; list-style: none; font-size: 13px; font-weight: 550; color: var(--muted); transition: color .15s, background-color .15s; }
.set-adv > summary:hover { color: var(--text); background: var(--tint); }
.set-adv > summary::-webkit-details-marker { display: none; }
.set-adv-count { font-weight: 400; color: var(--faint); font-variant-numeric: tabular-nums; }
.set-adv > .set-sec:first-of-type { margin-top: 12px; }
/* The save bar rides the bottom of the page while there are changes. */
.set-bar {
  position: sticky; bottom: 12px; z-index: 2; display: none; align-items: center; gap: 8px;
  margin: 8px 0 0; padding: 7px 7px 7px 18px; border-radius: 999px;
  background: var(--raised); box-shadow: 0 0 0 1px var(--strong), 0 10px 30px -6px var(--shadow);
  font-size: 13px;
}
.set-bar.on { display: flex; --fx-from: translateY(10px); --fx-blur: var(--blur-sm); animation: focus-in var(--dur-focus-sm) var(--ease-focus); }
.set-bar-text { flex: 1; min-width: 0; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.set-bar.error .set-bar-text { color: var(--danger); white-space: normal; }
.set-bar button[hidden] { display: none; }
.set-discard { padding: 7px 14px; border: none; background: none; color: var(--muted); font-size: 13px; }
.set-discard:hover:not(:disabled) { background: var(--tint); color: var(--text); }
.settings-banner {
  margin: 0 0 14px;
  padding: 8px 12px;
  border-radius: var(--r-md);
  background: color-mix(in srgb, var(--warn) 14%, var(--surface));
  color: var(--text);
  font-size: 12.5px;
}
.panel-title { margin: 0; font-size: 13px; font-weight: 600; }
.secret-name { display: flex; flex-direction: column; gap: 8px; }
.secret-row { display: flex; align-items: center; gap: 8px; }
.secret-row .input { flex: 1; min-width: 0; }
.model-ref { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; align-items: center; }
.model-ref .model-fast { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; }
.models-table { container-type: inline-size; display: flex; flex-direction: column; gap: 22px; }
.models-group[hidden] { display: none; }
.models-group-head { display: flex; align-items: center; gap: 10px; padding: 0 4px 8px; border-bottom: 1px solid var(--border); font-weight: 600; }
.models-group-head .logo { width: 16px; height: 16px; }
.models-count { margin-left: auto; font-size: 12px; font-weight: 400; color: var(--faint); }
.models-item { border-bottom: 1px solid color-mix(in srgb, var(--border) 70%, transparent); }
.models-item.open { margin: 6px 0; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md); }
.models-row { display: grid; grid-template-columns: auto minmax(0, 1fr) 190px minmax(0, 180px) 34px 16px; align-items: center; gap: 16px; padding: 10px 4px; cursor: pointer; }
.models-item.open .models-row { padding: 12px 14px; }
.models-row .switch { transform: scale(.85); transform-origin: left center; margin-right: -6px; }
.models-name, .models-name:hover, .models-name:active:not(:disabled) { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; min-width: 0; padding: 0; border: 0; border-radius: 6px; background: none; text-align: left; transform: none; }
.models-name b { display: flex; align-items: center; gap: 6px; max-width: 100%; font-weight: 500; }
.models-title, .models-id { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
.models-id { font-size: 11.5px; color: var(--faint); }
.models-facts { font-size: 12.5px; color: var(--muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
.models-efforts { display: flex; flex-wrap: wrap; gap: 4px; }
.models-tag { display: inline-flex; align-items: center; height: 20px; padding: 0 7px; border-radius: 999px; background: var(--raised); color: var(--muted); font-size: 11px; }
.models-tag.default { color: var(--text); }
.models-fast { font-size: 11.5px; color: var(--muted); text-align: right; }
.models-chevron { display: inline-flex; color: var(--faint); transition: transform .22s var(--ease-focus); }
.models-chevron .icon, .models-chevron svg { width: 14px; height: 14px; }
.models-item.open .models-chevron { transform: rotate(180deg); }
.models-item.off :is(.models-name, .models-facts, .models-efforts, .models-fast) { opacity: .45; }
.models-edit { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px 12px; padding: 0 14px 16px 62px; }
.models-edit.custom { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.models-edit[hidden] { display: none; }
.models-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; font-size: 11.5px; color: var(--muted); }
.models-field[hidden] { display: none; }
.models-field .input { width: 100%; min-width: 0; height: 34px; padding: 0 10px; font-size: 13px; border-radius: 10px; }
.models-field.grow { flex: 1 1 260px; }
.models-field.toggle { justify-content: space-between; }
.models-field.toggle .switch { margin: 6px 0; }
.models-more { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: stretch; gap: 14px 24px; }
.models-more > .models-field:not(.grow) { flex: 0 0 auto; }
.models-select { width: 160px; height: 34px; }
.models-levels { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; min-height: 34px; }
.models-effort { display: inline-flex; align-items: center; height: 28px; padding: 0 11px; border-color: var(--border); background: none; color: var(--muted); font-size: 12px; }
.models-effort[aria-pressed=true] { background: var(--accent); border-color: var(--accent); color: var(--on-accent); }
.models-effort.add { width: 28px; padding: 0; justify-content: center; border-style: dashed; }
.models-effort.add .icon, .models-effort.add svg { width: 13px; height: 13px; }
.models-field .input.models-level-input { width: 96px; height: 28px; font-size: 12px; border-radius: 999px; }
.models-foot { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 16px; font-size: 12px; color: var(--muted); }
.models-foot:has(.models-note:empty):has(.models-link[hidden]) { display: none; }
.models-note:empty { display: none; }
.models-link, .models-link:hover { padding: 0; border: 0; background: none; color: var(--text); font-size: 12px; text-decoration: underline; text-underline-offset: 3px; }
.models-link.danger { color: var(--danger); }
.models-link[hidden] { display: none; }
@container (max-width: 640px) {
  .models-row { grid-template-columns: auto minmax(0, 1fr) auto 16px; gap: 12px; }
  .models-efforts, .models-fast { display: none; }
  .models-edit, .models-edit.custom { grid-template-columns: minmax(0, 1fr); padding-left: 14px; }
}
.models-add { display: flex; align-items: center; gap: 8px; margin-top: 4px; }
.models-add .chip.field-select { flex: 0 1 260px; width: auto; min-width: 140px; height: 34px; }
.models-add .chip { flex: none; white-space: nowrap; }
.form-actions.start { justify-content: flex-start; flex-wrap: wrap; }
.input[aria-invalid=true] { border-color: var(--danger); }
.chip.danger { color: var(--danger); }
button.chip .icon, button.primary .icon { width: 15px; height: 15px; }
button.primary { display: inline-flex; align-items: center; gap: 7px; }
.modal.settings-modal { transition: width var(--dur-focus) var(--ease-focus), height var(--dur-focus) var(--ease-focus); }
.settings-panels:has(> .theme-studio:not([hidden])) { display: flex; padding: 0; overflow: hidden; }
.theme-studio { display: grid; grid-template-columns: 304px minmax(0, 1fr); flex: 1; min-height: 0; }
.theme-studio[hidden], .theme-library > .chip[hidden] { display: none; }
.theme-library { min-height: 0; overflow-y: auto; padding: 14px 18px 20px 20px; border-right: 1px solid var(--border); }
.library-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
.library-head h3 { margin: 0; }
.library-actions { display: flex; gap: 2px; margin-right: -8px; }
.library-actions .chip { padding: 0 11px 0 9px; }
.theme-import { display: flex; flex-direction: column; gap: 8px; margin-bottom: 14px; --fx-from: translateY(-6px); --fx-blur: var(--blur-sm); animation: focus-in var(--dur-focus-sm) var(--ease-focus); }
.theme-import .form-actions { margin-top: 0; }
.group-label { display: block; margin-bottom: 8px; font-size: 11.5px; font-weight: 600; letter-spacing: .02em; color: var(--faint); }
.theme-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px 10px; }
.theme-tile { display: flex; flex-direction: column; gap: 6px; min-width: 0; padding: 0; border: 0; border-radius: 0; background: none; color: var(--muted); font-size: 12px; text-align: center; }
.theme-tile:hover { background: none; color: var(--text); }
.theme-tile:focus-visible { outline: none; }
.theme-tile:focus-visible .tile-art { outline: 2px solid color-mix(in srgb, var(--accent) 55%, transparent); outline-offset: 2px; }
.theme-tile[aria-checked=true] { color: var(--text); font-weight: 600; }
.tile-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tile-art {
  position: relative;
  display: block;
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: var(--r-md);
  background: var(--bg);
  box-shadow: 0 0 0 1px var(--border);
  transition: box-shadow .18s ease;
}
.theme-tile:hover .tile-art { box-shadow: 0 0 0 1px var(--strong), 0 8px 18px -10px var(--shadow); }
.theme-tile[aria-checked=true] .tile-art { box-shadow: 0 0 0 2px var(--surface), 0 0 0 4px var(--text); }
.tile-art > span { position: absolute; border-radius: 999px; }
.tile-art .ta-side { inset: 0 auto 0 0; width: 28%; border-radius: 0; background: var(--panel); box-shadow: 1px 0 0 var(--border); display: flex; flex-direction: column; gap: 9%; padding: 30% 14% 0; }
.tile-art .ta-row { display: block; height: 4px; border-radius: 99px; background: var(--muted); opacity: .8; }
.tile-art .ta-row.dim { background: var(--faint); width: 70%; }
.tile-art .ta-bubble { top: 15%; right: 10%; width: 38%; height: 12%; background: var(--user); }
.tile-art .ta-line { top: 38%; left: 38%; width: 46%; height: 6%; background: var(--text); }
.tile-art .ta-line.dim { top: 50%; width: 30%; background: var(--muted); }
.tile-art .ta-composer { left: 36%; right: 9%; bottom: 10%; height: 19%; background: var(--surface); box-shadow: inset 0 0 0 1px var(--border); }
.tile-art .ta-send { position: absolute; top: 18%; right: 6%; bottom: 18%; aspect-ratio: 1; border-radius: 50%; background: var(--accent); }

.theme-pane-slot { min-width: 0; min-height: 0; overflow-y: auto; }
.theme-pane { display: flex; flex-direction: column; gap: 18px; padding: 14px 24px 24px; }
.theme-pane > * { flex-shrink: 0; }
.pane-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 40px; }
input.pane-name { flex: 1; min-width: 0; margin-left: -10px; padding: 6px 10px; border-color: transparent; border-radius: 10px; background: transparent; font-family: var(--font-head); font-size: 17px; font-weight: 650; letter-spacing: -0.02em; }
input.pane-name:hover { background: var(--tint); }
input.pane-name:focus { background: var(--raised); border-color: var(--strong); }
.segmented { display: inline-flex; flex: none; padding: 3px; border-radius: 999px; background: var(--raised); box-shadow: inset 0 0 0 1px var(--border); }
.segmented button { padding: 5px 13px; border: 0; background: transparent; color: var(--muted); font-size: 12.5px; font-weight: 550; }
.segmented button:hover { background: var(--tint); color: var(--text); }
.segmented button[aria-checked=true] { background: var(--surface); color: var(--text); box-shadow: 0 1px 3px var(--shadow), 0 0 0 1px var(--border); }
.pane-stick { position: relative; z-index: 1; display: flex; flex-direction: column; gap: 10px; margin: -14px -24px 0; padding: 14px 24px 12px; background: linear-gradient(var(--surface) 88%, transparent); }
.pane-hint { margin: -8px 0 0; }
@media (min-height: 820px) { .pane-stick { position: sticky; top: -14px; } }

.theme-preview {
  display: grid;
  grid-template-columns: 30% minmax(0, 1fr);
  height: 232px;
  overflow: hidden;
  border-radius: var(--r-lg);
  background: var(--bg);
  color: var(--text);
  box-shadow: 0 0 0 1px var(--border), 0 18px 40px -26px var(--shadow);
  font: 12.5px/1.45 var(--font);
  color-scheme: inherit;
  user-select: none;
}
.theme-preview [data-key] { transition: outline-color .12s ease; outline: 1.5px solid transparent; outline-offset: 1px; }
.theme-preview.editable [data-key] { cursor: pointer; }
.theme-preview [data-key]:hover:not(:has([data-key]:hover)) { outline-color: color-mix(in srgb, var(--text) 45%, transparent); }
.theme-preview [data-key].picked { outline: 1.5px dashed var(--text); }
.tp-side { display: flex; flex-direction: column; gap: 3px; padding: 14px 10px; background: var(--panel); box-shadow: 1px 0 0 var(--border); color: var(--muted); }
.tp-brand { align-self: flex-start; margin: 0 6px 10px; font-family: var(--font-head); font-weight: 650; color: var(--text); }
.tp-row { padding: 5px 8px; border-radius: 7px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tp-row.on { background: var(--raised); color: var(--text); }
.tp-row:last-child { color: var(--faint); }
.tp-main { display: flex; flex-direction: column; min-width: 0; padding: 14px 16px 12px; background: var(--bg); }
.tp-user { align-self: flex-end; max-width: 80%; padding: 6px 12px; border-radius: 14px; background: var(--user); }
.tp-reply { margin: 10px 0 0; align-self: flex-start; }
.tp-sub { margin: 0; align-self: flex-start; color: var(--muted); }
.tp-code { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 2px 10px; white-space: nowrap; margin-top: 8px; padding: 7px 10px; border-radius: 10px; background: var(--code); box-shadow: inset 0 0 0 1px var(--border); font: 11.5px/1.4 var(--mono); }
.tp-status { display: flex; gap: 8px; }
.tp-status [data-key=ok] { color: var(--ok); }
.tp-status [data-key=warn] { color: var(--warn); }
.tp-status [data-key=danger] { color: var(--danger); }
.tp-composer { display: flex; align-items: center; justify-content: space-between; margin-top: auto; padding: 5px 5px 5px 14px; border-radius: 999px; background: var(--surface); box-shadow: inset 0 0 0 1px var(--strong); }
.tp-ph { color: var(--faint); }
.tp-send { display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; border-radius: 50%; background: var(--accent); }
.tp-arrow { display: inline-flex; color: var(--on-accent); }
.tp-arrow .icon { width: 14px; height: 14px; }

.color-inspector { display: grid; grid-template-columns: auto minmax(0, 1fr) 128px; align-items: center; gap: 12px; padding: 8px 8px 8px 8px; border-radius: var(--r-md); background: var(--raised); box-shadow: inset 0 0 0 1px var(--border); }
.ci-swatch { position: relative; display: block; width: 36px; height: 36px; cursor: pointer; }
.ci-chip { display: block; width: 100%; height: 100%; border-radius: 10px; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--text) 18%, transparent); }
.ci-picker { position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; border: 0; opacity: 0; cursor: pointer; }
.ci-picker:disabled { cursor: default; }
.ci-text { display: flex; flex-direction: column; min-width: 0; }
.ci-name { font-size: 13px; font-weight: 600; }
.ci-desc { font-size: 12px; color: var(--faint); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.input.ci-hex { padding: 7px 10px; background: var(--surface); }

.swatch-group { display: flex; flex-direction: column; }
.swatch-row { display: grid; grid-template-columns: repeat(auto-fill, 66px); gap: 12px 10px; }
.swatch-row.big { grid-template-columns: repeat(3, 84px) auto; }
.swatch-tile { display: flex; flex-direction: column; gap: 6px; min-width: 0; padding: 0; border: 0; border-radius: 0; background: none; color: var(--muted); font-size: 11.5px; text-align: center; }
.swatch-tile:hover { background: none; color: var(--text); }
.swatch-tile:focus-visible { outline: none; }
.swatch-chip { display: block; aspect-ratio: 1; border-radius: 12px; background: var(--c); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--text) 16%, transparent); transition: box-shadow .15s ease, transform .15s var(--ease-focus); }
.swatch-tile:hover .swatch-chip { transform: translateY(-1px); }
.swatch-tile:focus-visible .swatch-chip { outline: 2px solid color-mix(in srgb, var(--accent) 55%, transparent); outline-offset: 2px; }
.swatch-tile[aria-pressed=true] { color: var(--text); font-weight: 600; }
.swatch-tile[aria-pressed=true] .swatch-chip { box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--text) 16%, transparent), 0 0 0 2px var(--surface), 0 0 0 4px var(--text); }
.swatch-tile.big .swatch-chip { border-radius: var(--r-md); }
.swatch-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.derive { display: flex; align-items: center; justify-content: flex-start; padding-left: 6px; }
.derive .chip { height: auto; min-height: 34px; padding: 8px 12px; border-radius: var(--r-md); box-shadow: inset 0 0 0 1px var(--border); white-space: normal; text-align: left; line-height: 1.3; }
.font-fields { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.font-fields .field-select, .swatch-group > .field-select { position: relative; }
:is(.font-fields, .swatch-group) .field-select .chevron { position: absolute; right: 12px; top: 50%; translate: 0 -50%; }
.swatch-group > .field-desc { margin: 8px 0 0; }
.theme-css { width: 100%; min-height: 160px; tab-size: 2; white-space: pre; }
.fluid-bg { position: fixed; inset: 0; z-index: -1; width: 100%; height: 100%; pointer-events: none; }
.theme-pane .form-actions { margin-top: 0; padding-top: 14px; border-top: 1px solid var(--border); }
.form { display: flex; flex-direction: column; gap: 14px; }
.field { display: flex; flex-direction: column; gap: 6px; }
.field.toggle { flex-direction: row; align-items: center; justify-content: space-between; gap: 16px; }
.input-group { display: flex; flex-direction: column; gap: 12px; }
.input-group.row { flex-direction: row; flex-wrap: wrap; align-items: flex-end; gap: 10px 12px; }
.input-group.row > .field { flex: 1 1 160px; min-width: 0; }
.input-group.row > .field.toggle { flex: 0 0 auto; align-self: center; }
.input-group .field-label { font-size: 12px; font-weight: 500; color: var(--muted); }
.set-ctl .input-group { max-width: 560px; }
.rows-list .input-group.stack { padding: 14px; border-radius: var(--r-md); box-shadow: inset 0 0 0 1px var(--border); }
.rows-list { display: flex; flex-direction: column; gap: 8px; }
/* Multiselects: the real checkbox stays for keyboard and screen readers; its label draws the box or the chip. */
.checklist { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 4px 16px; }
.checklist > .field-desc { grid-column: 1 / -1; }
.check { position: relative; display: flex; min-width: 0; cursor: pointer; font-size: 13px; color: var(--muted); }
.check > input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.check > span { position: relative; display: inline-flex; align-items: center; gap: 9px; min-width: 0; min-height: 30px; overflow-wrap: anywhere; transition: color .15s ease, background-color .15s ease, box-shadow .15s ease; }
.check:hover > span, .check > input:checked + span { color: var(--text); }
.check > input:focus-visible + span { outline: 2px solid color-mix(in srgb, var(--accent) 70%, transparent); outline-offset: 2px; border-radius: 6px; }
.check > input:disabled, .check > input:disabled + span { cursor: default; opacity: .5; }
.checklist:not(.chips) .check > span::before { content: ""; flex: none; width: 16px; height: 16px; border-radius: 5px; background: var(--raised); box-shadow: inset 0 0 0 1.5px var(--strong); transition: background-color .15s ease, box-shadow .15s ease; }
.checklist:not(.chips) .check:hover > span::before { box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--text) 45%, var(--strong)); }
.checklist:not(.chips) .check > input:checked + span::before { background: var(--accent); box-shadow: none; }
.checklist:not(.chips) .check > span::after { content: ""; position: absolute; left: 3px; top: 50%; width: 10px; height: 10px; margin-top: -5px; background: var(--on-accent); -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E") center / contain no-repeat; mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E") center / contain no-repeat; opacity: 0; transform: scale(.6); transition: opacity .15s ease, transform .2s var(--ease-focus); }
.checklist:not(.chips) .check > input:checked + span::after { opacity: 1; transform: none; }
.checklist.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.checklist.chips .check > span { gap: 6px; min-height: 30px; padding: 0 12px; border-radius: 999px; background: var(--raised); box-shadow: inset 0 0 0 1px var(--border); font-family: var(--mono); font-size: 12px; }
.checklist.chips .check:hover > span { box-shadow: inset 0 0 0 1px var(--strong); }
.checklist.chips .check > input:checked + span { padding-left: 9px; background: color-mix(in srgb, var(--accent) 16%, var(--raised)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 55%, transparent); }
.checklist.chips .check > input:checked + span::before { content: ""; flex: none; width: 12px; height: 12px; background: var(--accent); -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E") center / contain no-repeat; mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E") center / contain no-repeat; }
.checklist.chips .check > input:focus-visible + span { border-radius: 999px; }
.rows-row { display: flex; align-items: center; gap: 8px; }
.rows-row .input { flex: 1; min-width: 0; }
.rows-row .icon-btn { flex: none; }
.rows-add { display: flex; }
.field-label { font-size: 13px; font-weight: 500; }
.field-desc { font-size: 12px; color: var(--faint); }
.field.toggle .field-desc { margin-top: 2px; }
.input {
  width: 100%;
  background: var(--raised);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  padding: 9px 13px;
  font-size: 13.5px;
  transition: border-color .15s;
}
.input:focus { outline: none; border-color: var(--strong); }
textarea.input { resize: vertical; line-height: 1.5; }
.input.mono { font-family: var(--mono); font-size: 12px; }
.chip.field-select { display: flex; width: 100%; height: 40px; background: var(--raised); border: 1px solid var(--border); border-radius: var(--r-md); color: var(--text); }
.chip.field-select select { width: 100%; font-size: 13.5px; font-weight: 400; }
.switch {
  -webkit-appearance: none;
  appearance: none;
  position: relative;
  flex: none;
  width: 38px;
  height: 22px;
  margin: 0;
  border-radius: 999px;
  background: var(--strong);
  cursor: pointer;
  transition: background .15s;
}
.switch::after {
  content: "";
  position: absolute;
  top: 3px;
  left: 3px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--bg);
  transition: transform .15s;
}
.switch:checked { background: var(--accent); }
.switch:checked::after { transform: translateX(16px); background: var(--on-accent); }
.form-actions { display: flex; align-items: center; justify-content: flex-end; gap: 12px; margin-top: 16px; }
.form-status { font-size: 12.5px; color: var(--muted); }
.form-status:not(:empty), .secret-meta:not(:empty) { --fx-from: translateY(3px); --fx-blur: 2px; animation: focus-in .3s var(--ease-focus); }
.form-status.error { color: var(--danger); }
button.primary { padding: 8px 18px; border: none; background: var(--accent); color: var(--on-accent); font-weight: 600; font-size: 13px; }
button.primary:hover:not(:disabled) { background: color-mix(in srgb, var(--accent) 85%, var(--bg)); }
.hint.error { color: var(--danger); }
.blocks { display: flex; flex-direction: column; gap: 12px; margin-bottom: 18px; }
.blocks[hidden] { display: none; }
.tone-normal { --tone: var(--accent); }
.tone-good { --tone: var(--st-done); }
.tone-warning { --tone: var(--st-need); }
.tone-critical { --tone: var(--danger); }
.blk-text { margin: 0; font-size: 13px; color: var(--muted); }
.blk-text.tone-good, .blk-text.tone-warning, .blk-text.tone-critical { color: var(--tone); }
.blk-badge { align-self: flex-start; display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: 11.5px; font-weight: 600; color: var(--tone); background: color-mix(in srgb, var(--tone) 14%, transparent); }
.blk-stat { display: flex; flex-direction: column; gap: 2px; }
.stat-label, .stat-caption { font-size: 12px; color: var(--faint); }
.stat-value { font-size: 22px; font-weight: 650; }
.blk-meter { display: flex; flex-direction: column; gap: 4px; padding: 14px 16px; background: var(--raised); border: 1px solid var(--border); border-radius: var(--r-lg); }
.meter-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; font-size: 13px; }
.meter-label { font-weight: 600; }
.meter-status { font-size: 12px; color: var(--faint); }
.meter-display { font-size: 24px; font-weight: 700; letter-spacing: -.01em; }
.meter-caption { font-size: 12px; color: var(--faint); }
.meter-bar { position: relative; height: 14px; margin-top: 6px; border-radius: 7px; overflow: hidden; background: repeating-linear-gradient(-45deg, color-mix(in srgb, var(--tone) 22%, transparent) 0 1px, transparent 1px 5px); }
.meter-fill { height: 100%; border-radius: 7px; background: color-mix(in srgb, var(--tone) 45%, var(--raised)); }
.meter-marker { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: var(--text); }
.blk-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.blk-table th { text-align: left; font-weight: 600; font-size: 12px; color: var(--faint); }
.blk-table th, .blk-table td { padding: 7px 10px 7px 0; border-bottom: 1px solid var(--border); }
.blk-action { display: inline-flex; align-items: center; gap: 10px; }
.blk-button { padding: 7px 14px; border-radius: var(--r-md); border: 1px solid var(--border); background: var(--raised); color: var(--text); font-size: 13px; }
.blk-button:hover:not(:disabled) { border-color: var(--strong); }
.blk-button.tone-critical { color: var(--danger); }
.blk-error { font-size: 12.5px; color: var(--danger); }
.blk-group { display: flex; flex-direction: column; gap: 12px; }
.blk-group.row { flex-direction: row; flex-wrap: wrap; align-items: flex-start; gap: 16px; }
.blk-group > h4 { margin: 0; width: 100%; font-size: 12.5px; font-weight: 600; color: var(--muted); }
.blk-group.row > .blk-meter, .blk-group.row > .blk-stat { flex: 1 1 200px; }
/* Runtime panels: a row of badges, stats and actions reads as one status line. */
.set-list.runtime .blocks { margin: 0; }
.set-list.runtime .blk-group.row { align-items: center; gap: 10px 28px; }
.set-list.runtime .blk-group.row > .blk-stat { flex: 0 1 auto; min-width: 0; gap: 1px; }
.set-list.runtime .blk-group.row .stat-label { font-size: 11.5px; font-weight: 500; }
.set-list.runtime .blk-group.row .stat-value { font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.set-list.runtime .blk-group.row > .blk-badge { align-self: center; }
.set-list.runtime .blk-group.row > :not(.blk-action) + .blk-action { margin-left: auto; }
.set-list.runtime .form-actions { margin-top: 14px; }
.blk-unknown { margin: 0; padding: 10px 12px; overflow-x: auto; font-family: var(--mono); font-size: 12px; background: var(--raised); border: 1px solid var(--border); border-radius: var(--r-md); }

.splash {
  height: 100vh;
  height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
.splash > .menu { position: static; width: 320px; max-width: 100%; transform-origin: center; }
.splash .pp-head { min-height: 26px; padding: 0 4px; }

.auth {
  height: 100vh;
  height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
.auth .card {
  width: 100%;
  max-width: 360px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r-xl);
  box-shadow: 0 24px 60px -24px var(--shadow);
  padding: 32px;
  --fx-from: translateY(18px);
  --fx-blur: 12px;
  animation: focus-in var(--dur-focus) var(--ease-focus);
}
.auth h1 { font-family: var(--font-head); font-size: 20px; font-weight: 650; letter-spacing: -0.02em; margin: 0 0 6px; }
.auth .sub { color: var(--muted); font-size: 13px; margin-bottom: 22px; }
.auth label { display: block; font-size: 12.5px; color: var(--muted); margin: 14px 0 6px; }
.auth input { width: 100%; }
.auth button { width: 100%; margin-top: 22px; padding: 11px; background: var(--accent); border: none; color: var(--on-accent); font-weight: 600; }
.auth button:hover { background: color-mix(in srgb, var(--accent) 85%, var(--bg)); }
.auth .error { color: var(--danger); font-size: 13px; margin-top: 12px; min-height: 18px; }

.landing {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 26px;
  font-weight: 400;
  letter-spacing: -0.02em;
  color: var(--muted);
  text-align: center;
  --fx-blur: var(--blur-md);
  animation: focus-in .6s var(--ease-focus);
}
.loading { flex: 1; display: flex; align-items: center; justify-content: center; gap: 7px; animation: fade-in .3s .2s backwards; }
.loading span { width: 7px; height: 7px; border-radius: 50%; background: var(--faint); animation: loading-dot 1.1s ease-in-out infinite; }
.loading span:nth-child(2) { animation-delay: .15s; }
.loading span:nth-child(3) { animation-delay: .3s; }
@keyframes loading-dot { 0%, 70%, 100% { opacity: .3; transform: scale(.75); } 35% { opacity: 1; transform: scale(1); } }
.msg.partial .bubble::after { content: ""; display: block; width: 6px; height: 6px; margin-top: 8px; border-radius: 50%; background: var(--faint); animation: pulse 1.1s ease-in-out infinite; }
.loading.older { flex: none; min-height: 28px; animation-delay: 0s; }
.empty { flex: 1; display: flex; align-items: center; justify-content: center; color: var(--faint); }
.hint { font-size: 12px; color: var(--faint); padding: 4px 10px; }
.hint.conn, .hint.send-error { --fx-from: translateY(4px); --fx-blur: 3px; }
.hint.conn { padding: 0 8px 8px; text-align: center; animation: focus-in .3s var(--ease-focus) .2s backwards; }
.hint.send-error { padding: 0 8px 8px; color: var(--danger); animation: focus-in .3s var(--ease-focus); }
/* Theme swap: the old theme defocuses as the new one resolves. */
::view-transition-old(root) { animation: vt-out var(--dur-focus) var(--ease-focus) both; }
::view-transition-new(root) { animation: vt-in var(--dur-focus) var(--ease-focus) both; }
@keyframes vt-out { to { opacity: 0; filter: blur(6px); } }
@keyframes vt-in { from { opacity: 0; filter: blur(6px); } }

/* File viewer: a floating panel docked right, sized by --fv-w; the chat column makes room on wide screens. */
.app { --fv-w: 560px; }
@media (min-width: 1100px) { .app.fv-open .main { margin-right: calc(var(--fv-w) + 22px); } }
.file-viewer {
  position: fixed; z-index: 18; top: 10px; bottom: 10px; right: 10px; width: var(--fv-w); max-width: calc(100vw - 20px);
  display: flex; flex-direction: column; min-height: 0; overflow: hidden;
  background: var(--panel); border: 1px solid var(--border); border-radius: 30px;
  box-shadow: 0 24px 64px -28px var(--shadow);
  --fx-from: translateX(40px); --fx-blur: var(--blur-md);
  animation: focus-in var(--dur-focus) var(--ease-focus);
}
.file-viewer[hidden] { display: none; }
.file-viewer:focus { outline: none; }
.fv-scrim { display: none; }
.fv-resizer { position: absolute; z-index: 2; top: 30px; bottom: 30px; left: 0; width: 8px; cursor: col-resize; touch-action: none; }
.fv-resizer::after { content: ""; position: absolute; top: 50%; left: 3px; width: 2px; height: 40px; transform: translateY(-50%); border-radius: 2px; background: var(--accent); opacity: 0; transition: opacity .15s ease; }
.fv-resizer:hover::after, .fv-resizer:focus-visible::after { opacity: .5; }
.fv-tabs { display: flex; align-items: center; gap: 6px; padding: 10px 10px 8px 14px; }
.fv-tablist { flex: 1; min-width: 0; display: flex; gap: 2px; overflow-x: auto; scrollbar-width: none; }
.fv-tablist::-webkit-scrollbar { display: none; }
.fv-tab { flex: none; display: inline-flex; align-items: center; gap: 4px; height: 30px; max-width: 220px; padding: 0 5px 0 11px; border: none; background: none; color: var(--muted); font-size: 12.5px; }
.fv-tab:hover { background: var(--tint); color: var(--text); }
.fv-tab.on { background: var(--tint-strong); color: var(--text); }
.fv-tab[hidden] { display: none; }
.fv-tab-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fv-tab-x { display: grid; place-items: center; width: 18px; height: 18px; border-radius: 99px; color: var(--faint); opacity: 0; transition: opacity .15s; }
.fv-tab-x .icon { width: 12px; height: 12px; }
.fv-tab-x:hover { background: var(--tint-strong); color: var(--text); }
.fv-tab.on .fv-tab-x, .fv-tab:hover .fv-tab-x, .fv-tab:focus-visible .fv-tab-x { opacity: 1; }
@media (hover: none) { .fv-tab-x { opacity: 1; } }
.file-viewer .icon-btn { width: 32px; height: 32px; background: none; border: none; color: var(--muted); }
.file-viewer .icon-btn:hover { background: var(--tint); color: var(--text); }
.file-viewer .icon-btn .icon { width: 16px; height: 16px; }
.file-viewer .icon-btn.on { color: var(--text); background: var(--tint-strong); }
.file-viewer .icon-btn[hidden] { display: none; }
.fv-head { display: flex; align-items: center; gap: 10px; padding: 4px 18px 12px 22px; border-bottom: 1px solid var(--border); }
.fv-path { flex: 1; min-width: 0; display: flex; font-family: var(--mono); font-size: 12px; color: var(--faint); white-space: nowrap; }
.fv-dir { min-width: 0; overflow: hidden; text-overflow: ellipsis; direction: rtl; text-align: left; }
.fv-dir::after { content: "\\200E"; }
.fv-path b { flex: none; max-width: 100%; overflow: hidden; text-overflow: ellipsis; color: var(--text); font-weight: 500; }
.fv-meta { flex: none; font-size: 11.5px; color: var(--faint); white-space: nowrap; }
.fv-seg { flex: none; display: inline-flex; padding: 2px; border: 1px solid var(--border); border-radius: 99px; background: var(--raised); }
.fv-seg[hidden] { display: none; }
.fv-seg .fv-seg-btn { padding: 2px 10px; border: none; background: none; font-size: 11.5px; color: var(--faint); }
.fv-seg .fv-seg-btn.on { background: var(--tint-strong); color: var(--text); }
.fv-body { position: relative; flex: 1; min-height: 0; overflow: auto; background: var(--code); }
.fv-code { display: table; min-width: 100%; padding: 22px 0; font-family: var(--mono); font-size: 12px; line-height: 1.7; }
.fv-lines { display: table-row-group; }
.fv-l { display: table-row; }
.fv-l::before { content: attr(data-n) / ""; display: table-cell; width: 1%; padding: 0 16px 0 18px; text-align: right; color: color-mix(in srgb, var(--faint) 60%, transparent); user-select: none; white-space: nowrap; }
.fv-t { display: table-cell; padding-right: 18px; white-space: pre; tab-size: 4; }
.file-viewer.wrap .fv-code { display: block; }
.file-viewer.wrap .fv-lines { display: block; content-visibility: auto; contain-intrinsic-block-size: auto calc(var(--fv-rows) * 1lh); }
.file-viewer.wrap .fv-l { display: flex; }
.file-viewer.wrap .fv-l::before { display: block; flex: none; box-sizing: content-box; width: var(--fv-digits); }
.file-viewer.wrap .fv-t { display: block; flex: 1; min-width: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.fv-l.hl { background: color-mix(in srgb, var(--accent) 8%, transparent); }
.fv-l.hl::before { color: var(--muted); box-shadow: inset 2px 0 0 color-mix(in srgb, var(--accent) 60%, transparent); }
.tk-c { color: var(--faint); font-style: italic; }
.tk-s { color: color-mix(in srgb, var(--ok) 65%, var(--text)); }
.tk-n { color: color-mix(in srgb, var(--warn) 70%, var(--text)); }
.tk-k { color: color-mix(in srgb, #a78bfa 70%, var(--text)); }
.tk-f { color: color-mix(in srgb, var(--warn) 45%, var(--text)); }
.tk-t { color: color-mix(in srgb, #60a5fa 65%, var(--text)); }
.fv-md { padding: 22px; background: var(--panel); min-height: 100%; }
.fv-docx { height: 100%; }
.fv-docx iframe { display: block; width: 100%; height: 100%; border: 0; }
.fv-pdf { display: flex; flex-direction: column; min-height: 100%; background: var(--panel); }
.fv-pdf > .fv-empty { flex: 1; }
.fv-pdf-nav { position: sticky; top: 0; z-index: 1; justify-content: center; padding: 4px; background: var(--panel); border-bottom: 1px solid var(--border); }
.fv-pdf-page { display: grid; min-width: 0; grid-template-columns: minmax(0, 1fr); justify-items: center; padding: 12px; }
.fv-pdf-page canvas { display: block; max-width: 100%; height: auto; background: #fff; box-shadow: 0 1px 4px #0002; }
.fv-media { display: grid; place-items: center; min-height: 100%; padding: 22px; background: var(--panel); }
.fv-body:has(> .fv-stage) { overflow: hidden; }
.fv-stage {
  position: relative; display: grid; place-items: center; height: 100%; padding: 18px; overflow: hidden;
  touch-action: none; cursor: zoom-in; outline: none;
  background: repeating-conic-gradient(var(--panel) 0 25%, var(--surface) 0 50%) 0 0 / 20px 20px;
}
.fv-stage.zoomed { cursor: grab; }
.fv-stage.panning { cursor: grabbing; }
.fv-img {
  display: block; max-width: 100%; max-height: 100%; border-radius: 6px; box-shadow: 0 0 0 1px var(--border);
  opacity: 0; user-select: none; -webkit-user-drag: none;
  transition: transform .3s var(--ease-focus), opacity .3s var(--ease-focus);
}
.fv-img.loaded { opacity: 1; }
.fv-img.instant { transition: opacity .3s var(--ease-focus); }
.fv-img.from-next { --fx-from: translateX(32px); animation: focus-in var(--dur-focus) var(--ease-focus); }
.fv-img.from-prev { --fx-from: translateX(-32px); animation: focus-in var(--dur-focus) var(--ease-focus); }
.fv-body:has(> .fv-media) { container-type: size; }
.fv-nav { flex: none; display: flex; align-items: center; gap: 2px; }
.fv-nav[hidden], .fv-zoom[hidden] { display: none; }
.fv-count { min-width: 38px; text-align: center; font-size: 11.5px; color: var(--faint); font-variant-numeric: tabular-nums; }
.file-viewer .fv-nav .icon-btn, .file-viewer .fv-zoom .icon-btn { width: 28px; height: 28px; }
.file-viewer .icon-btn:disabled { opacity: .35; cursor: default; background: none; }
.fv-zoom { flex: none; display: flex; align-items: center; gap: 2px; margin-left: -8px; }
.fv-pct { min-width: 50px; height: 28px; padding: 0 6px; border: none; background: none; color: var(--muted); font-size: 11.5px; font-variant-numeric: tabular-nums; }
.fv-pct:hover { background: var(--tint); color: var(--text); }
.fv-status:empty { display: none; }
.fv-video { display: block; max-width: 100%; max-height: calc(100cqh - 44px); border-radius: 10px; background: #000; }
.fv-audio { width: min(100%, 420px); }
.fv-body:has(> .fv-vnc) { overflow: hidden; }
.fv-vnc { position: relative; width: 100%; height: 100%; min-height: 100%; overflow: hidden; background: #090909; }
.fv-vnc-target { position: absolute; inset: 0; }
.fv-vnc-note {
  position: absolute; inset: 0; z-index: 1; display: grid; place-items: center; padding: 24px;
  color: #d0d0d0; background: rgba(9, 9, 9, .72); font-size: 13px; text-align: center;
}
.fv-vnc-note[hidden] { display: none; }
.fv-empty { display: grid; place-items: center; height: 100%; padding: 30px; text-align: center; color: var(--faint); font-size: 13px; }
.fv-empty b { display: block; margin-bottom: 4px; color: var(--text); font-weight: 600; }
.fv-loading { animation: pulse 1.4s ease-in-out infinite; }
.fv-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 6px 14px 8px 22px; border-top: 1px solid var(--border); font-size: 11.5px; color: var(--faint); }
.fv-status { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fv-acts { display: flex; gap: 2px; margin-left: auto; }
@media (max-width: 1099px) {
  .app.fv-open .fv-scrim { display: block; position: fixed; inset: 0; z-index: 17; background: rgba(0, 0, 0, .35); animation: fade-in var(--dur-focus) var(--ease-focus); }
}

@media (max-width: 900px), (max-height: 500px) and (pointer: coarse) {
  .main, .app.collapsed .main { margin-left: 0; }
  .sidebar, .app.collapsed .sidebar {
    top: max(10px, env(safe-area-inset-top));
    bottom: max(10px, env(safe-area-inset-bottom));
    left: max(10px, env(safe-area-inset-left));
    width: min(85vw, 300px);
    transform: translateX(calc(-100% - 24px));
    filter: blur(var(--blur-lg));
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    transition: transform var(--dur-focus) var(--ease-focus), filter var(--dur-focus) var(--ease-focus), opacity var(--dur-focus) var(--ease-focus), visibility var(--dur-focus) linear;
    transition-delay: 0s;
  }
  .app.nav-open .sidebar, .app.nav-open.collapsed .sidebar {
    transform: none;
    filter: blur(0);
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
    transition-timing-function: var(--ease-focus);
  }
  .sidebar-edge, .app.collapsed .sidebar-edge, .sidebar-resizer, .collapse-btn { display: none; }
  .nav-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, .45);
    z-index: 19;
    display: block;
    opacity: 0;
    visibility: hidden;
    transition: opacity var(--dur-focus) var(--ease-focus), visibility 0s linear var(--dur-focus);
  }
  .app.nav-open .nav-backdrop { opacity: 1; visibility: visible; transition-delay: 0s; }
  .app .nav-toggle, .app.collapsed .nav-toggle { width: 40px; margin: 0 0 0 -8px; opacity: 1; transform: none; visibility: visible; transition: none; }
  .chat-header { gap: 8px; justify-content: space-between; padding: max(8px, env(safe-area-inset-top)) max(16px, calc((100% - 812px) / 2)) 24px; }
  .chat-header .session-title { display: block; white-space: nowrap; text-overflow: ellipsis; }
  .chat-header .title-group { flex: 1 1 0; align-items: center; text-align: center; }
  .chat-header .title-line { justify-content: center; }
  .messages { padding: calc(2 * 1.35em + 40px + env(safe-area-inset-top)) max(16px, calc((100% - 812px) / 2)) 16px; }
  .msg.user { max-width: 90%; }
  .deck:hover, .deck:focus-within { --step: min(calc(var(--card) + 6px), calc((88cqw - var(--card)) / max(1, var(--n) - 1))); }
  .composer-wrap { padding: 2px max(16px, calc((100% - 812px) / 2)) max(14px, env(safe-area-inset-bottom)); }
  .composer textarea { padding: 13px 16px 2px; }
  .model-pop { max-width: 46vw; }
  .context-bar { width: 38px; height: 38px; }
  .icon-btn, .composer .send, .composer .stop { width: 40px; height: 40px; }
  .chip { height: 38px; }
  .session-row { min-height: 44px; }
  .modal-backdrop { align-items: flex-end; padding: 0; }
  .modal { width: 100%; max-height: 90dvh; border-radius: var(--r-xl) var(--r-xl) 0 0; padding-bottom: env(safe-area-inset-bottom); --fx-from: translateY(56px); }
  .modal-body { padding: 0 0 20px; }
  .modal.settings-modal { height: 90dvh; }
  .modal.settings-modal .modal-body { display: flex; flex-direction: column; min-height: 0; }
  .settings-nav { padding: 4px 12px 16px; }
  .settings-drill .settings-panels { padding: 16px 18px 0; overflow-y: auto; flex: 1; min-height: 0; }
  .modal-head { padding-left: 12px; }
  .settings-drill-page .settings-panels:has(> .theme-studio:not([hidden])) { display: block; padding: 16px 0 0; overflow: visible; }
  .theme-studio { display: block; }
  .theme-library { overflow: visible; padding: 0 18px; border-right: none; }
  .library-head { margin-bottom: 6px; }
  .theme-grid { grid-template-columns: none; grid-auto-flow: column; grid-auto-columns: 76px; gap: 10px; margin: 0 -18px; padding: 4px 18px 6px; overflow-x: auto; scroll-snap-type: x proximity; scroll-padding-inline: 18px; scrollbar-width: none; }
  .theme-grid::-webkit-scrollbar { display: none; }
  .theme-tile { scroll-snap-align: start; }
  .theme-pane-slot { overflow: visible; margin-top: 16px; border-top: 1px solid var(--border); }
  .theme-pane { padding: 14px 18px 8px; }
  .pane-stick { top: 0; margin: 0 -18px; padding: 6px 18px 10px; }
  .theme-preview { height: 196px; font-size: 12px; }
  .color-inspector { grid-template-columns: auto minmax(0, 1fr) 112px; }
  .pane-stick { position: sticky; }
  .swatch-row { grid-template-columns: repeat(auto-fill, minmax(58px, 1fr)); }
  .swatch-row.big { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .derive { grid-column: 1 / -1; padding-left: 0; }
  .font-fields { grid-template-columns: 1fr; }
  .part-row summary { min-height: 32px; }
  .sub-row { min-height: 40px; }
  /* The sidebar's drawer, mirrored: it slides in from the right over a backdrop, and back out when hidden. */
  .file-viewer, .file-viewer[hidden] {
    display: flex;
    top: max(10px, env(safe-area-inset-top));
    bottom: max(10px, env(safe-area-inset-bottom));
    right: max(10px, env(safe-area-inset-right));
    width: min(calc(100vw - 58px), 560px);
    max-width: none;
    animation: none;
    transition: transform var(--dur-focus) var(--ease-focus), filter var(--dur-focus) var(--ease-focus), opacity var(--dur-focus) var(--ease-focus), visibility var(--dur-focus) linear;
  }
  .file-viewer[hidden] {
    transform: translateX(calc(100% + 24px));
    filter: blur(var(--blur-lg));
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
  }
  .fv-scrim, .app.fv-open .fv-scrim {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 17;
    background: rgba(0, 0, 0, .45);
    opacity: 0;
    visibility: hidden;
    animation: none;
    transition: opacity var(--dur-focus) var(--ease-focus), visibility 0s linear var(--dur-focus);
  }
  .app.fv-open .fv-scrim { opacity: 1; visibility: visible; transition-delay: 0s; }
  .fv-resizer { display: none; }
  .set-head { margin-bottom: 18px; }
  .set-row:not(.toggle) { flex-direction: column; align-items: stretch; gap: 10px; }
  .set-row:not(.toggle) .set-ctl { justify-content: flex-start; max-width: none; }
  .set-row:not(.stack) .set-ctl .input:not([inputmode=decimal]) { width: 100%; }
  .set-row:not(.stack) .set-ctl .input-unit { width: auto; }
  .set-row:not(.stack) .set-ctl .chip.field-select { width: 100%; max-width: none; }
  .set-bar { bottom: max(12px, env(safe-area-inset-bottom)); }
  .fv-head:has(> .fv-nav:not([hidden])) .fv-meta { display: none; }
  .fv-code { font-size: 11.5px; }
  .fv-l::before { padding: 0 10px 0 12px; }
}

/* Reduced motion keeps fades and colour changes, so state changes still read, but nothing travels, scales or blurs. */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    --fx-from: none !important;
    --fx-blur: 0px !important;
    animation-delay: 0s !important;
    animation-iteration-count: 1 !important;
    transition-property: color, background-color, border-color, opacity, box-shadow, outline-color !important;
  }
  .dot.pop, .dot.running, .msg.enter .deck-card, .loading span, .msg.partial .bubble::after { animation: none !important; }
  .working-status[data-live], .conn-status { animation: none !important; background: none; color: inherit; }
  ::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation: none !important; }
}

@media (pointer: coarse) {
  input, select, textarea { font-size: 16px; }
  .chip select { font-size: 14px; }
}
`;

export const bootScript = themeBootScript;

export function indexHtml(themes: Theme[], preload: string[] = []): string {
  const catalog = JSON.stringify(themes).replaceAll("<", "\\u003c");
  const links = preload.map((path) => `<link rel="modulepreload" href="${path}">`).join("\n");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>valet</title>
${links}
<style id="${CUSTOM_STYLE_ID}"></style>
<style id="${INSTALLED_STYLE_ID}">${defaultThemeCss(themes[0])}
${themeCss(themes)}</style>
<style>${CSS}</style>
<style id="${THEME_STYLE_ID}"></style>
<script type="application/json" id="${THEME_CATALOG_ID}">${catalog}</script>
<script>${bootScript}</script>
</head>
<body>
<div id="root"></div>
<script type="module" src="/app.js"></script>
</body>
</html>
`;
}
