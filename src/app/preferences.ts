import type { ModelRef } from "./types";

export interface UiPreferences {
  compressSession: boolean;
  webSockets: boolean;
  hideWork: boolean;
  resizeGuide: boolean;
  timeFormat: "12h" | "24h";
  defaultModel: ModelRef | null;
  enterToSend: boolean;
}

const defaults: UiPreferences = {
  compressSession: true,
  webSockets: true,
  hideWork: false,
  resizeGuide: true,
  timeFormat: "12h",
  defaultModel: null,
  enterToSend: true,
};

const key = "valet-ui.preferences";

function read(): UiPreferences {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null") as Partial<UiPreferences> | null;
    const model = saved?.defaultModel;
    return {
      compressSession: saved?.compressSession !== false,
      webSockets: saved?.webSockets !== false,
      hideWork: saved?.hideWork === true,
      resizeGuide: saved?.resizeGuide !== false,
      timeFormat: saved?.timeFormat === "24h" ? "24h" : "12h",
      defaultModel:
        typeof model?.provider === "string" && typeof model.model === "string"
          ? {
              provider: model.provider,
              model: model.model,
              ...(typeof model.effort === "string" ? { effort: model.effort } : {}),
              ...(typeof model.fast === "boolean" ? { fast: model.fast } : {}),
            }
          : null,
      enterToSend: saved?.enterToSend !== false,
    };
  } catch {
    return { ...defaults };
  }
}

// spec-gap: browser preferences, like themes, are local to the browser and do not use plugin config layers.
let current = read();
export const uiPreferences = (): Readonly<UiPreferences> => current;
export const preferencesChanged = new EventTarget();

export function setPreference<K extends keyof UiPreferences>(name: K, value: UiPreferences[K]): void {
  current = { ...current, [name]: value };
  try {
    localStorage.setItem(key, JSON.stringify(current));
  } catch {
    // Keep the preference for this tab if storage is unavailable.
  }
  preferencesChanged.dispatchEvent(new Event("change"));
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (ev) => {
    if (ev.key !== null && ev.key !== key) return;
    current = read();
    preferencesChanged.dispatchEvent(new Event("change"));
  });
}
