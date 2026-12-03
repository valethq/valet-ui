import { el } from "../dom";
import { selectChip } from "../icons";
import { groupModels, modelSelection, pickEffort } from "../models";
import { preferencesChanged, setPreference, uiPreferences } from "../preferences";
import type { ProviderModels } from "../types";

function row(title: string, control: HTMLElement, id: string, desc?: string): HTMLElement {
  return el(
    "div",
    { class: "set-row" },
    el(
      "div",
      { class: "set-text" },
      el("label", { class: "set-label", for: id, text: title }),
      ...(desc === undefined ? [] : [el("p", { class: "set-desc", id: `${id}-desc`, text: desc })]),
    ),
    el("div", { class: "set-ctl" }, control),
  );
}

function select(id: string, options: [string, string][] = []): HTMLSelectElement {
  return el("select", { id }, ...options.map(([value, text]) => el("option", { value, text })));
}

type Toggle = "compressSession" | "webSockets" | "hideWork" | "enterToSend" | "resizeGuide";

function toggle(name: Toggle, title: string, desc: string): [HTMLElement, () => void] {
  const id = `preference-${name}`;
  const input = el("input", { id, type: "checkbox", class: "switch", "aria-describedby": `${id}-desc` });
  input.addEventListener("change", () => setPreference(name, input.checked));
  return [
    row(title, input, id, desc),
    () => {
      input.checked = uiPreferences()[name];
    },
  ];
}

function section(title: string, ...rows: HTMLElement[]): HTMLElement {
  return el(
    "section",
    { class: "set-sec" },
    el("h4", { class: "set-sec-title", text: title }),
    el("div", { class: "set-list" }, ...rows),
  );
}

export function preferencesSection(
  listCatalog: () => Promise<ProviderModels[]>,
  signal: AbortSignal,
): HTMLElement {
  const [compression, syncCompression] = toggle(
    "compressSession",
    "Compress session content before sending",
    "Compress chat history sent to this browser over HTTP.",
  );
  const [sockets, syncSockets] = toggle(
    "webSockets",
    "Use WebSockets when possible",
    "Use HTTP polling when WebSockets are off or unavailable.",
  );
  const [work, syncWork] = toggle(
    "hideWork",
    "Hide working content",
    "Collapse thinking, progress updates, and tool calls under Working…",
  );
  const [enter, syncEnter] = toggle(
    "enterToSend",
    "Press Enter to send",
    "On desktop, Shift+Enter starts a new line.",
  );
  const [guide, syncGuide] = toggle(
    "resizeGuide",
    "Show resize guide",
    "Apply the new width on release. Turn this off to resize the sidebar and file viewer as you drag.",
  );
  const time = select("preference-time", [
    ["12h", "12-hour"],
    ["24h", "24-hour"],
  ]);
  time.addEventListener("change", () => setPreference("timeFormat", time.value === "24h" ? "24h" : "12h"));

  const model = select("preference-model", [["", "Use Valet default"]]);
  const effort = select("preference-effort");
  const fast = el("input", { id: "preference-fast", type: "checkbox", class: "switch" });
  const effortRow = row("Reasoning effort", selectChip(effort, "field-select"), effort.id);
  const fastRow = row("Fast mode", fast, fast.id);
  const status = el("p", { class: "set-sec-desc", role: "status", hidden: "", text: "" });

  let families = groupModels([]);
  let loading = true;
  const keyOf = (f: { provider: string; key: string }): string => JSON.stringify([f.provider, f.key]);
  const chosen = () => families.find((f) => keyOf(f) === model.value);

  const sync = (): void => {
    syncCompression();
    syncSockets();
    syncWork();
    syncEnter();
    syncGuide();
    const prefs = uiPreferences();
    time.value = prefs.timeFormat;

    const ref = prefs.defaultModel;
    const key = ref === null ? "" : keyOf({ provider: ref.provider, key: ref.model });
    const missing = ref !== null && !families.some((f) => keyOf(f) === key);
    model.replaceChildren(
      el("option", { value: "", text: "Use Valet default" }),
      ...families.map((f) => el("option", { value: keyOf(f), text: `${f.label} (${f.providerLabel})` })),
      ...(missing ? [el("option", { value: key, text: `${ref.model} (${ref.provider})` })] : []),
    );
    model.value = key;
    model.disabled = loading;
    const family = chosen();
    effortRow.hidden = (family?.efforts.length ?? 0) === 0;
    fastRow.hidden = family?.fast !== true;
    effort.replaceChildren(...(family?.efforts ?? []).map((value) => el("option", { value, text: value })));
    if (family !== undefined) {
      effort.value = pickEffort(family, ref?.effort) ?? "";
      fast.checked = ref?.fast ?? family.fastByDefault;
    }
    status.hidden = !loading && !missing && families.length > 0;
    status.textContent = loading
      ? "Loading models…"
      : missing
        ? "Saved model unavailable. New chats use the Valet default until it returns."
        : "No models available.";
  };
  model.addEventListener("change", () => {
    const family = chosen();
    if (family === undefined) {
      if (model.value === "") setPreference("defaultModel", null);
      return;
    }
    setPreference(
      "defaultModel",
      modelSelection(family, {
        provider: family.provider,
        model: family.key,
        fast: family.fastByDefault,
      }),
    );
  });
  const updateOptions = (): void => {
    const family = chosen();
    if (family === undefined) return;
    setPreference(
      "defaultModel",
      modelSelection(family, {
        provider: family.provider,
        model: family.key,
        effort: effort.value,
        fast: fast.checked,
      }),
    );
  };
  effort.addEventListener("change", updateOptions);
  fast.addEventListener("change", updateOptions);
  preferencesChanged.addEventListener("change", sync, { signal });
  sync();
  void listCatalog()
    .then(
      (providers) => {
        families = groupModels(providers);
      },
      () => {},
    )
    .finally(() => {
      loading = false;
      if (!signal.aborted) sync();
    });

  return el(
    "div",
    { class: "settings-section ui-preferences" },
    el("div", { class: "set-head" }, el("h3", { text: "Chat preferences" })),
    section(
      "Conversation",
      work,
      row("Time format", selectChip(time, "field-select"), time.id),
      enter,
      guide,
    ),
    section(
      "New chats",
      row("Default model", selectChip(model, "field-select"), model.id),
      effortRow,
      fastRow,
    ),
    status,
    section("Connection", compression, sockets),
  );
}
