import { createProject } from "../api";
import { el } from "../dom";
import { folderBrowser } from "./folder-browser";

/** Stands in for the whole app while there are no projects: the sidebar's add-project panel on its own. */
export function renderSplash(onAdded: (projectId: string) => Promise<void>): HTMLElement {
  return el(
    "div",
    { class: "splash" },
    el(
      "div",
      { class: "menu panel" },
      el(
        "div",
        { class: "pp" },
        el(
          "div",
          { class: "pp-head" },
          el("span", { class: "pp-title", text: "Add a project to get started" }),
        ),
        folderBrowser({
          confirmLabel: "Add this folder",
          onPick: async (path) => onAdded((await createProject(path)).id),
        }),
      ),
    ),
  );
}
