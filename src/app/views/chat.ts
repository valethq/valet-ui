import { vncTarget, type VncRef } from "../../vnc";
import { clear, el, morph, reconcile, sameChildren, setShown } from "../dom";
import { chipButton, icon, iconButton, type IconName } from "../icons";
import { logoFor, logoMark, logoMarks, logosFor, harnessMark } from "../logos";
import { type MenuSection, popover } from "../menu";
import type { FileRef } from "../file-ref";
import { loadDraft, saveDraft } from "../drafts";
import { expandOutgoingEmoji } from "../emoji-send";
import { renderMarkdown } from "../markdown";
import {
  answersWithText,
  commandOf,
  denyOption,
  extraSummary,
  type InteractionOutcome,
  interactionOutcomes,
} from "../interactions";
import { morphButtons } from "../button-morph";
import { enter, focusDuration, glide, reshape, streamIn } from "../motion";
import { groupModels, type ModelFamily, modelSelection, pickEffort } from "../models";
import { uiPreferences } from "../preferences";
import type { SessionView } from "../state";
import {
  bindSubs,
  isSubagentCall,
  rowState,
  type SessionLinks,
  type SubInfo,
  type SubRow,
  type ToolData,
} from "../subagents";
import type {
  ChatMessage,
  Interaction,
  InteractionResponse,
  ModelRef,
  Part,
  PartData,
  PartInput,
  PartType,
  Project,
  ProviderModels,
} from "../types";
import {
  activityLabel,
  isWorkStep,
  workedLabel,
  workingLabel,
  workPartCount,
  workStartedAt,
} from "../working";
import { createFileDrop } from "../file-drop";
import { createAttachments, filePart } from "./attachments";
import { emojiSuggestions } from "./emoji-suggestions";
import { createDock } from "./interaction-dock";
import {
  copyImage,
  type FileData,
  galleryItems,
  imageDeck,
  imageFigures,
  isImage,
  releaseBlobs,
  saveBlob,
} from "./media";

export interface ChatCallbacks {
  /** Resolves true when the POST succeeded; the draft is kept on failure. */
  onSend(parts: PartInput[], clientMessageId: string): Promise<boolean>;
  onUpload(file: File): Promise<string>;
  onStop(): void;
  /** Answers a waiting permission request or question; resolves true when the agent took the answer. */
  onRespond(interactionId: string, response: InteractionResponse): Promise<boolean>;
  onModel(sel: ModelRef): void;
  onRename(): void;
  onDelete(): void;
  /** Fork the open session; `messageId` forks from that message, otherwise from the latest. */
  onFork(messageId?: string): void;
  onMove(projectId: string): void;
  onCompact(): void;
  onToggleNav(): void;
  /** A subagent card or the parent breadcrumb was clicked. */
  onOpenSession(id: string): void;
  /** The reader is nearing the top of what is loaded and the chat has older pages. */
  onLoadOlder(): void;
  /** A file chip was clicked; resolves false when the file does not exist. */
  onOpenFile(ref: FileRef): Promise<boolean>;
  onOpenStream?(ref: VncRef): void;
  /** An image was clicked: show it, with the rest of its message's images. */
  onOpenImages(items: FileData[], index: number, source: string): void;
  /** A non-image attachment was clicked: show its preview. */
  onOpenAttachment(file: FileData): void;
}

export interface ChatHandle {
  /** `titleSuffix` is the session's duplicate-title number, when it has one. */
  update(
    view: SessionView | null,
    providers: ProviderModels[],
    titleSuffix?: number,
    draft?: ModelRef,
    links?: SessionLinks,
  ): void;
  updateDeltas(view: SessionView | null, changed: ReadonlySet<string>): void;
  setConnection(open: boolean): void;
  setSendError(message: string | null): void;
  /** Core's part type registry; custom parts look their kind up here. */
  setPartTypes(types: PartType[]): void;
  /** Projects a session can move to. */
  setProjects(projects: Project[]): void;
}

const LANDING = ["How are you?", "Ready when you are.", "What should we work on?", "What's on your mind?"];
const MAX_OUTPUT_LINES = 400;
const STICK_PX = 80;
/** Older pages are requested while less than this many screens of messages sit above the viewport. */
const LOAD_AHEAD_SCREENS = 1.5;
const RETRY_OLDER_MS = 5_000;
/** On a chat's first render only messages within this many screens of the bottom edge play the load animation. */
const ENTRANCE_SCREENS = 2;
/** The deck's card-deal animation in page.ts: its length, the delay before the first card and the stagger per card. */
const CARD_DEAL_MS = 420;
const CARD_DELAY_MS = 40;
const CARD_STAGGER_MS = 45;

/** How long a message's entrance animation runs, so a re-render that lands inside it resumes it instead of cutting it short. */
function entranceMs(cm: ChatMessage): number {
  const cards = cm.message.role === "user" ? cm.parts.filter((p) => isImage(p.data)).length : 0;
  const deal = cards === 0 ? 0 : CARD_DEAL_MS + CARD_DELAY_MS + CARD_STAGGER_MS * (cards - 1);
  return Math.max(focusDuration(), deal);
}

const fmtTokens = (n: number): string => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));
const cap = (s: string): string => (s === "" ? s : s.charAt(0).toUpperCase() + s.slice(1));

function fmtDuration(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const elapsed = (createdAt: number): string => fmtDuration(Date.now() - createdAt);

const messageTime = (at: number): string =>
  new Date(at).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
    hourCycle: uiPreferences().timeFormat === "24h" ? "h23" : "h12",
  });

/** A step only shows its time once it has run for more than a second. */
const TIMER_MIN_MS = 1000;

/** A live step stays collapsed until it has run this long; quicker ones never flash open. */
const OPEN_MIN_MS = 750;

const longLive = (createdAt: number): boolean => Date.now() - createdAt > OPEN_MIN_MS;

/** `running`/`thinking`, plus the elapsed time once the step is over a second old. */
const liveLabel = (word: string, since: number): string =>
  Date.now() - since > TIMER_MIN_MS ? `${word} ${elapsed(since)}` : word;

/** Tags a status label so the 1s tick can rewrite its text without re-rendering the message. */
function markLive(node: Element | null, word: "running" | "thinking" | "working", since: number): void {
  node?.setAttribute("data-live", word);
  node?.setAttribute("data-since", String(since));
}

/** Drops ANSI escapes from captured tool output: CSI sequences
 * (`\x1b[...m` etc.), OSC sequences (`\x1b]...` closed by BEL or ST), and any
 * lone ESC. Stored output is untouched; this runs at render time only. */
export function stripAnsi(s: string): string {
  // biome-ignore lint/suspicious/noControlCharactersInRegex: matching ANSI control chars is the point
  return s.replace(/\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b/g, "");
}

const toolExitCode = (d: Extract<Part["data"], { type: "tool-call" }>): number | undefined => {
  const exit = (d.result as { meta?: { exitCode?: unknown } } | undefined)?.meta?.exitCode;
  return typeof exit === "number" ? exit : undefined;
};

/** Header status for a tool step: `running 0:12` while it runs; a finished
 * step shows `done · exit 0 · 0:12` — the exit code only when the result's
 * meta reports one, the run time from createdAt -> updatedAt. A "done" step
 * with a non-zero exit code is labelled `failed`. Runs of a second or less
 * show no time. */
export function toolStatus(part: Part): string {
  const d = part.data;
  if (d.type !== "tool-call") return "";
  if (d.status === "running") return liveLabel("running", part.createdAt);
  if (d.status === "pending") return d.status;
  const exit = toolExitCode(d);
  const failed = d.status === "done" && exit !== undefined && exit !== 0;
  const bits: string[] = [failed ? "failed" : d.status];
  if (exit !== undefined) bits.push(`exit ${exit}`);
  const ms = part.updatedAt - part.createdAt;
  if (ms > TIMER_MIN_MS) bits.push(fmtDuration(ms));
  return bits.join(" · ");
}

/** Header status for a reasoning step: `thinking 0:05` while it streams, then
 * `complete · 0:12` (quietStatus drops the word, leaving just the run time).
 * Steps of a second or less show no time. */
export function reasoningStatus(part: Part): string {
  if (part.status === "streaming") return liveLabel("thinking", part.createdAt);
  const ms = part.updatedAt - part.createdAt;
  return ms > TIMER_MIN_MS ? `${part.status} · ${fmtDuration(ms)}` : part.status;
}

/** Status chip class for a tool row: `failed` when the step errored or a
 * "done" step reported a non-zero exit code, else the raw status. */
export function toolStatusClass(part: Part): string {
  const d = part.data;
  if (d.type !== "tool-call") return part.status;
  const exit = toolExitCode(d);
  if (d.status === "error" || (d.status === "done" && exit !== undefined && exit !== 0)) {
    return "failed";
  }
  return d.status;
}

interface PartUi {
  /** part id -> the subagents its call started. */
  subs: Map<string, SubRow[]>;
  openState: Map<string, boolean>;
  workOpen: Map<string, boolean>;
  workStart: { id: string; since: number } | undefined;
  showAll: Map<string, boolean>;
  bodyStick: Map<string, boolean>;
  partTypes: Map<string, PartType>;
  /** interaction id -> where that request stands. */
  outcomes: Map<string, InteractionOutcome>;
  refresh(): void;
}

/** Drops the redundant "complete"/"done" word; keeps exit code and run time. */
export const quietStatus = (label: string): string => label.replace(/^(complete|done)( · )?/, "");

function animateDisclosure(details: HTMLDetailsElement, opening: boolean): void {
  details.classList.remove("toggled");
  if (!opening) return;
  // Flush styles so reopening restarts the body animation.
  void details.offsetWidth;
  details.classList.add("toggled");
}

function partRow(
  part: Pick<Part, "id">,
  title: string,
  statusClass: string,
  statusLabel: string,
  defaultOpen: boolean,
  ui: PartUi,
  bodyContent: (Node | string)[] | (() => (Node | string)[]),
): HTMLElement {
  const details = el("details", { class: "part-row", "data-part-id": part.id });
  details.open = ui.openState.get(part.id) ?? defaultOpen;
  const summary = el("summary", {}, el("span", { text: title }));
  if (statusLabel !== "") summary.append(el("span", { class: `status ${statusClass}`, text: statusLabel }));
  const deferred = typeof bodyContent === "function";
  const body = el(
    "div",
    { class: "body" },
    ...(deferred ? (details.open ? bodyContent() : []) : bodyContent),
  );
  if (deferred) details.setAttribute("data-lazy-body", "");
  body.addEventListener("scroll", () => {
    ui.bodyStick.set(part.id, body.scrollHeight - body.scrollTop - body.clientHeight < STICK_PX);
  });
  details.append(summary, body);
  return details;
}

function toolBody(part: Part, input: unknown, output: string, ui: PartUi): HTMLElement[] {
  const head =
    typeof input === "object" &&
    input !== null &&
    typeof (input as Record<string, unknown>).command === "string"
      ? `$ ${(input as Record<string, unknown>).command as string}`
      : (JSON.stringify(input, null, 2) ?? "");
  const clean = stripAnsi(output);
  const lines = clean === "" ? [] : clean.split("\n");
  const hidden = ui.showAll.get(part.id) === true ? 0 : Math.max(0, lines.length - MAX_OUTPUT_LINES);
  const children: (Node | string)[] = [];
  if (head !== "") children.push(head, "\n");
  if (hidden > 0) {
    const showAll = iconButton("expand", "Show all", "show-all");
    showAll.addEventListener("click", () => {
      ui.showAll.set(part.id, true);
      ui.refresh();
    });
    children.push(
      el("span", { class: "trunc" }, `${hidden} earlier ${hidden === 1 ? "line" : "lines"} hidden `, showAll),
      "\n",
    );
  }
  children.push(lines.slice(hidden).join("\n"));
  return [el("pre", {}, ...children)];
}

type CustomData = Extract<PartData, { type: "custom" }>;

const fieldValue = (v: unknown): string => (typeof v === "string" ? v : (JSON.stringify(v) ?? String(v)));

/** "valet-exec 0.1.0", linked to its repository when it has one, and flagged when the plugin is not loaded. */
function partOrigin(kind: string, type: PartType | undefined): HTMLElement {
  const line = el("div", { class: "part-origin" }, kind);
  if (type === undefined) return line;
  const name = `${type.plugin.id} ${type.plugin.version}`;
  const repo = type.plugin.repository;
  line.append(
    " · ",
    repo !== undefined && /^https?:\/\//.test(repo)
      ? el("a", { href: repo, target: "_blank", rel: "noopener noreferrer", text: name })
      : name,
  );
  if (type.loaded === false) line.append(" · not loaded");
  return line;
}

/** A plugin-defined part (9.4): its title collapsed; open, the registry's fields, its text, origin and raw data. Unknown kinds render from title and text alone. */
function customPart(part: Part, d: CustomData, ui: PartUi): HTMLElement {
  const type = ui.partTypes.get(d.kind);
  const view = type?.view;
  const body: HTMLElement[] = [];
  const data = typeof d.data === "object" && d.data !== null ? (d.data as Record<string, unknown>) : {};
  const fields = (view?.fields ?? []).filter((k) => data[k] !== undefined);
  if (fields.length > 0) {
    body.push(
      el(
        "dl",
        { class: "part-fields" },
        ...fields.flatMap((k) => [el("dt", { text: k }), el("dd", { text: fieldValue(data[k]) })]),
      ),
    );
  }
  if (d.text !== "") body.push(el("pre", { text: d.text }));
  body.push(partOrigin(d.kind, type));
  if (d.data !== undefined) {
    body.push(
      partRow({ id: `${part.id}/data` }, "Raw data", "", "", false, ui, () => [
        el("pre", { text: JSON.stringify(d.data, null, 2) }),
      ]),
    );
  }
  const row = partRow(part, d.title, "", "", view?.collapsed === false, ui, body);
  if (view?.level !== undefined) row.setAttribute("class", `part-row ${view.level}`);
  return row;
}

const blobIds = (view: SessionView): string[] =>
  view.messages.flatMap((cm) => cm.parts.flatMap((p) => (p.data.type === "file" ? [p.data.blobId] : [])));

const isCustomOnly = (cm: ChatMessage): boolean =>
  cm.parts.length > 0 && cm.parts.every((p) => p.data.type === "custom");

/** One subagent call as a card: a row per subagent with its status, each opening that child's session. Stages show as labels when the call has more than one. */
function subagentCard(part: Part, d: ToolData, rows: SubRow[]): HTMLElement {
  const failed = toolStatusClass(part) === "failed" || d.status === "cancelled";
  const live = d.status === "running" || d.status === "pending";
  const states = rows.map((r) => rowState(r, live));
  const busy = states.some((s) => s === "working" || s === "needs you");
  const done = states.filter((s) => s === "done").length;
  const dot = states.includes("needs you")
    ? "attention"
    : busy || live
      ? "running"
      : failed
        ? "failed"
        : "done";
  const tag =
    rows.length > 1 ? `${rows.length} subagents${live ? ` · ${done}/${rows.length} done` : ""}` : "Subagent";
  const status = el("span", {
    class: "sub-status",
    text: live ? toolStatus(part) : quietStatus(toolStatus(part)),
  });
  if (d.status === "running") markLive(status, "running", part.createdAt);
  const card = el(
    "div",
    { class: `sub-card${failed ? " failed" : ""}`, "data-part-id": part.id },
    el(
      "div",
      { class: "sub-top" },
      el("span", { class: `dot ${dot}` }),
      el("span", { class: "sub-tag", text: tag }),
      status,
    ),
  );
  const staged = new Set(rows.map((r) => r.stage)).size > 1;
  let stage = 0;
  rows.forEach((row, i) => {
    if (staged && row.stage !== stage) {
      stage = row.stage;
      card.append(el("div", { class: "sub-stage", text: `Stage ${stage}` }));
    }
    const state = states[i] as string;
    const dotClass =
      row.sub?.indicator === "running" || row.sub?.indicator === "attention"
        ? row.sub.indicator
        : row.sub
          ? "done"
          : "idle";
    const inner = [
      el("span", { class: `dot ${dotClass}` }),
      el("span", { class: "sub-title", text: row.title }),
      el("span", { class: "sub-state", text: state }),
    ];
    card.append(
      row.sub === undefined
        ? el("div", { class: "sub-row idle" }, ...inner)
        : el(
            "button",
            { class: "sub-row", "data-open-session": row.sub.session.id },
            ...inner,
            icon("arrowRight"),
          ),
    );
  });
  return card;
}

type RequestData = Extract<PartData, { type: "interaction-request" }>;

/** A permission request or question in the timeline: waiting, the answer it got, or expired with its run. */
function interactionRow(part: Part, d: RequestData, ui: PartUi): HTMLElement {
  const outcome = ui.outcomes.get(d.interactionId) ?? { state: "expired" };
  const [cls, label] =
    outcome.state === "waiting"
      ? ["need", "waiting for you"]
      : outcome.state === "expired"
        ? ["expired", "expired"]
        : [outcome.denied ? "denied" : "answered", outcome.label];
  const body: HTMLElement[] = [];
  const summary = extraSummary(d.request);
  if (summary !== undefined) body.push(el("p", { class: "ix-sum", text: summary }));
  const cmd = commandOf(d.request.detail);
  if (cmd !== undefined)
    body.push(el("pre", { text: `$ ${cmd.command}${cmd.cwd === undefined ? "" : `\nin ${cmd.cwd}`}` }));
  else if (d.request.kind === "permission" && d.request.detail !== undefined)
    body.push(el("pre", { text: JSON.stringify(d.request.detail, null, 2) ?? "" }));
  if (outcome.state === "answered" && outcome.response.type !== "option")
    body.push(
      el("pre", {
        class: "ix-answer",
        text:
          outcome.response.type === "text"
            ? outcome.response.text
            : JSON.stringify(outcome.response.values, null, 2),
      }),
    );
  return partRow(part, d.request.title, cls, label, false, ui, body);
}

function renderPart(part: Part, ui: PartUi): HTMLElement | null {
  const d = part.data;
  if (d.type === "tool-call" && isSubagentCall(d)) return subagentCard(part, d, ui.subs.get(part.id) ?? []);
  switch (d.type) {
    case "text":
      // spec-gap: chat shortcode expansion is a display convention.
      return renderMarkdown(d.text, { emojiShortcodes: true });
    case "reasoning": {
      const row = partRow(
        part,
        "Thinking",
        part.status,
        quietStatus(reasoningStatus(part)),
        part.status === "streaming" && longLive(part.createdAt),
        ui,
        () => [el("pre", { text: d.text })],
      );
      if (part.status === "streaming") markLive(row.querySelector(".status"), "thinking", part.createdAt);
      return row;
    }
    case "tool-call": {
      const row = partRow(
        part,
        d.title ?? d.name,
        toolStatusClass(part),
        quietStatus(toolStatus(part)),
        (d.status === "running" || part.status === "streaming") && longLive(part.createdAt),
        ui,
        () => toolBody(part, d.input, d.output ?? "", ui),
      );
      if (d.status === "running") markLive(row.querySelector(".status"), "running", part.createdAt);
      return row;
    }
    case "notice":
      return el("div", { class: `part-notice ${d.level}`, text: d.text });
    case "file":
      return fileNode(d);
    case "custom":
      return customPart(part, d, ui);
    case "interaction-request":
      return interactionRow(part, d, ui);
    default:
      return null;
  }
}

/** valet's own compaction reads "Compacted"; a harness names itself. */
function compactionLabel(d: Extract<PartData, { type: "compaction" }>): string {
  const by = d.by === "valet" ? "" : ` (by ${d.by})`;
  switch (d.status) {
    case "in_progress":
      return `Compacting${by}…`;
    case "completed":
      return `Compacted${by}`;
    case "failed":
      return `Compaction failed${by}${d.error ? `: ${d.error}` : ""}`;
    case "cancelled":
      return `Compaction cancelled${by}`;
  }
}

export function fileNode(d: FileData): HTMLElement {
  if (!d.mime.startsWith("image/")) {
    const open = el(
      "button",
      {
        class: "file-open",
        type: "button",
        title: `Preview ${d.name}`,
        "aria-label": `Preview ${d.name}`,
        "data-file-preview": d.blobId,
        "data-name": d.name,
        "data-mime": d.mime,
      },
      icon("file"),
      el("span", { text: d.name }),
    );
    const save = iconButton("import", `Download ${d.name}`, "file-save");
    save.setAttribute("data-save", d.blobId);
    save.setAttribute("data-name", d.name);
    return el("div", { class: "part-file" }, open, save);
  }
  return imageFigures([d]);
}

/** What the copy button puts on the clipboard: every text part of the
 * message, joined in order. Reasoning, tool calls and notices are left out. */
export function copyText(cm: ChatMessage): string {
  const texts: string[] = [];
  for (const p of cm.parts) {
    const d = (p as Part).data;
    if (d.type === "text") texts.push(d.text);
  }
  return texts.join("\n\n").trim();
}

function metaModel(cm: ChatMessage): { provider: string; model: string } | undefined {
  const m = cm.message.meta.model;
  if (typeof m !== "object" || m === null) return undefined;
  const r = m as Record<string, unknown>;
  return typeof r.provider === "string" && typeof r.model === "string"
    ? { provider: r.provider, model: r.model }
    : undefined;
}

const outcomeKey = (o: InteractionOutcome | undefined): string =>
  o === undefined
    ? ""
    : o.state === "answered"
      ? `${o.label}${o.denied}${JSON.stringify(o.response)}`
      : o.state;

/** Changes whenever a message would render differently, so unchanged messages
 * keep their DOM (selection, scroll and hover survive streaming elsewhere). */
function messageSig(
  cm: ChatMessage,
  view: SessionView,
  showAll: Map<string, boolean>,
  subs: Map<string, SubRow[]>,
  typesRev: number,
  outcomes: Map<string, InteractionOutcome>,
): string {
  const parts = cm.parts.map((p) => {
    const d = p.data;
    const rows = subs.get(p.id);
    const size =
      d.type === "text"
        ? d.text.length
        : d.type === "reasoning"
          ? d.text.length
          : d.type === "tool-call"
            ? `${rows ? rows.map((r) => `${r.title}${r.stage}${r.sub?.session.id}${r.sub?.indicator}`).join("|") : ""}${(d.output ?? "").length}${d.status}${showAll.get(p.id) === true}${p.updatedAt}`
            : d.type === "notice"
              ? d.text.length
              : d.type === "compaction"
                ? d.status
                : d.type === "custom"
                  ? `${d.kind}${d.title}${d.text.length}`
                  : d.type === "interaction-request"
                    ? outcomeKey(outcomes.get(d.interactionId))
                    : 0;
    return `${p.id}:${p.status}:${d.type}:${size}:${p.partial ?? ""}`;
  });
  const err = cm.message.runId === null ? "" : (view.runErrors.get(cm.message.runId) ?? "");
  const types = cm.parts.some((p) => p.data.type === "custom") ? typesRev : "";
  const currentRun = view.activeRunId !== null && cm.message.runId === view.activeRunId;
  const { timeFormat, hideWork } = uiPreferences();
  return `${timeFormat}|${hideWork}|${cm.message.status}|${cm.message.updatedAt}|${currentRun}|${err}|${types}|${parts.join(",")}`;
}

function workDisclosure(
  kind: "working" | "work-activity",
  key: string,
  label: HTMLElement,
  body: HTMLElement | (() => HTMLElement),
  state: Map<string, boolean>,
  initiallyOpen = false,
): HTMLDetailsElement {
  const details = el(
    "details",
    { class: `work-disclosure ${kind}`, "data-work-id": key },
    el("summary", {}, label, icon("chevronRight")),
  );
  details.open = state.get(key) ?? initiallyOpen;
  if (typeof body === "function") {
    details.setAttribute("data-lazy-body", "");
    if (details.open) details.append(body());
  } else details.append(body);
  return details;
}

function workingDisclosure(
  id: string,
  parts: Part[],
  since: number | null,
  state: Map<string, boolean>,
  body: HTMLElement | (() => HTMLElement),
): HTMLDetailsElement {
  const label = el(
    "span",
    { class: "working-status" },
    since === null ? workedLabel(parts) : workingLabel(since),
  );
  if (since !== null) markLive(label, "working", since);
  // A manual override applies only to its own phase. Completion always closes the live disclosure.
  const key = `${since === null ? "done" : "live"}:${id}`;
  return workDisclosure("working", key, label, body, state, since !== null);
}

function renderWork(parts: Part[], ui: PartUi): HTMLElement {
  const body = el("div", { class: "working-body" });
  let steps: Part[] = [];
  const flush = (): void => {
    const first = steps[0];
    if (first === undefined) return;
    const nodes: HTMLElement[] = [];
    for (const step of steps) {
      const node = renderPart(step, ui);
      if (node !== null) nodes.push(node);
    }
    if (nodes.length === 1) body.append(nodes[0] as HTMLElement);
    else if (nodes.length > 1) {
      body.append(
        workDisclosure(
          "work-activity",
          `activity:${first.id}`,
          el("span", {}, activityLabel(steps)),
          el("div", { class: "work-activity-body" }, ...nodes),
          ui.workOpen,
        ),
      );
    }
    steps = [];
  };

  for (const part of parts) {
    if (isWorkStep(part)) {
      steps.push(part);
      continue;
    }
    flush();
    const d = part.data;
    const node =
      d.type === "compaction"
        ? el("div", { class: "part-notice", text: compactionLabel(d) })
        : renderPart(part, ui);
    if (node !== null) body.append(node);
  }
  flush();
  return body;
}

/** Renders a message as one or more flow elements: non-error notice parts
 * break out of the bubble into a full-width divider, splitting the message
 * into a new `.msg` chunk on either side. A system message of only custom
 * parts is `bare`: its rows sit in the timeline without the system chrome.
 * `anim` is an entrance class. */
function renderMessage(cm: ChatMessage, ui: PartUi, view: SessionView, anim: string): HTMLElement[] {
  const out: HTMLElement[] = [];
  const msgs: HTMLElement[] = [];
  const fx = anim === "" ? "" : ` ${anim}`;
  const filling = cm.parts.some((p) => p.partial !== undefined) ? " partial" : "";
  const bare = cm.message.role === "system" && isCustomOnly(cm) ? " bare" : "";
  // A user's images become one deck above their text; a run of presented
  // images becomes one group of figures.
  const user = cm.message.role === "user";
  const deckImages = user ? cm.parts.map((p) => p.data).filter(isImage) : [];
  let deck: HTMLElement | null = deckImages.length > 0 ? imageDeck(deckImages) : null;
  let bubble: HTMLElement | null = null;
  const currentBubble = (): HTMLElement => {
    if (bubble === null) {
      bubble = el("div", { class: "bubble" });
      const msg = el(
        "div",
        { class: `msg ${cm.message.role}${bare}${filling}${fx}` },
        ...(deck ? [deck] : []),
        bubble,
      );
      deck = null;
      msgs.push(msg);
      out.push(msg);
    }
    return bubble;
  };
  let run: FileData[] = [];
  const flushRun = (): void => {
    if (run.length > 0) currentBubble().append(imageFigures(run));
    run = [];
  };
  const hideWork = uiPreferences().hideWork;
  const workCount = hideWork ? workPartCount(cm) : 0;
  const working = hideWork && cm.message.role === "assistant" && cm.message.status === "streaming";
  if (working || workCount > 0) {
    const parts = cm.parts.slice(0, workCount);
    const first = parts.length > 0 ? workStartedAt(parts) : cm.message.createdAt;
    const observed = ui.workStart?.id === cm.message.runId ? ui.workStart.since : first;
    const since = working ? Math.min(first, observed) : null;
    currentBubble().append(
      workingDisclosure(cm.message.runId ?? cm.message.id, parts, since, ui.workOpen, () =>
        renderWork(parts, ui),
      ),
    );
  }
  for (const part of cm.parts.slice(workCount)) {
    const d = part.data;
    if (isImage(d)) {
      if (!user) run.push(d);
      continue;
    }
    flushRun();
    if (d.type === "notice" && d.level !== "error") {
      bubble = null;
      out.push(el("div", { class: `divider ${d.level}${fx}` }, el("span", { text: d.text })));
      continue;
    }
    if (d.type === "compaction") {
      bubble = null;
      out.push(
        el(
          "div",
          { class: `divider ${d.status === "failed" ? "warn" : "info"}${fx}` },
          el("span", { text: compactionLabel(d) }),
        ),
      );
      continue;
    }
    const node = renderPart(part, ui);
    if (node !== null) currentBubble().append(node);
  }
  flushRun();
  if (deck !== null) {
    const msg = el("div", { class: `msg ${cm.message.role}${filling}${fx}` }, deck);
    msgs.push(msg);
    out.push(msg);
  }
  if (cm.parts.length === 0) {
    const b = currentBubble();
    if (cm.message.status === "error") {
      const runError = cm.message.runId === null ? undefined : view.runErrors.get(cm.message.runId);
      b.append(
        el("div", {
          class: "part-notice error",
          text: runError === undefined ? "Reply failed" : runError,
        }),
      );
    } else if (cm.message.status === "streaming" && !working) {
      b.append(el("span", { class: "hint", text: "…" }));
    }
  }
  const lastMsg = msgs[msgs.length - 1];
  if (lastMsg !== undefined) {
    const assistant = cm.message.role === "assistant";
    const mm = metaModel(cm);
    const shown = assistant && mm !== undefined && mm.model !== "" ? mm : undefined;
    const meta: string[] = [];
    if (shown !== undefined) meta.push(shown.model);
    if (cm.message.status !== "complete") meta.push(cm.message.status);
    const currentRun = view.activeRunId !== null && cm.message.runId === view.activeRunId;
    if (cm.message.role === "user") meta.push(messageTime(cm.message.createdAt));
    else if (assistant && !currentRun) meta.push(messageTime(cm.message.updatedAt));
    const copyable =
      cm.message.status === "complete" &&
      cm.parts.some(({ data }) => data.type === "text" && /\S/.test(data.text));
    const forkable = cm.message.status === "complete" && (cm.message.role === "user" || assistant);
    if (meta.length > 0 || copyable || forkable) {
      const line = el("div", { class: "meta" });
      if (copyable) {
        const btn = iconButton("copy", "Copy", "copy-btn");
        btn.dataset.copyId = cm.message.id;
        line.append(btn);
      }
      if (forkable) {
        const fork = iconButton("branch", "Fork from here", "fork-btn");
        fork.setAttribute("data-fork-id", cm.message.id);
        line.append(fork);
      }
      const logo = shown === undefined ? undefined : logoFor(shown.model, shown.provider);
      if (logo !== undefined) line.append(logoMark(logo));
      if (meta.length > 0) line.append(meta.join(" · "));
      lastMsg.append(line);
    }
  }
  return out;
}

function iconOf(providers: ProviderModels[], provider: string): { providerIcon?: string } {
  const icon = providers.find((p) => p.provider === provider)?.icon;
  return icon === undefined ? {} : { providerIcon: icon };
}

function contextWindow(view: SessionView, providers: ProviderModels[]): number | undefined {
  let sel = view.session.settings.model;
  for (let i = view.messages.length - 1; i >= 0; i--) {
    const cm = view.messages[i] as ChatMessage;
    if (cm.message.role !== "assistant") continue;
    const m = metaModel(cm);
    if (m !== undefined) {
      sel = m;
      break;
    }
  }
  if (sel !== undefined) {
    const win = providers
      .find((p) => p.provider === sel.provider)
      ?.models.find((m) => m.id === sel.model)?.contextWindow;
    if (win !== undefined && win > 0) return win;
  }
  return view.contextWindow ?? undefined;
}

function popIcon(name: IconName): HTMLElement {
  const i = icon(name);
  i.classList.add("fx-pop");
  return i;
}

function flashCopy(btn: HTMLButtonElement, name: "check" | "close", label: string): void {
  const was = btn.title;
  btn.replaceChildren(popIcon(name));
  btn.title = label;
  btn.setAttribute("aria-label", label);
  setTimeout(() => {
    btn.replaceChildren(popIcon("copy"));
    btn.title = was;
    btn.setAttribute("aria-label", was);
  }, 1500);
}

export function createChat(root: HTMLElement, cb: ChatCallbacks): ChatHandle {
  const navToggle = iconButton("sidebar", "Toggle sidebar", "nav-toggle");
  const title = el("span", { class: "session-title" });
  const titleNum = el("span", { class: "suffix" });
  titleNum.style.display = "none";
  const subTag = el("span", { class: "sub-tag", text: "Subagent" });
  subTag.style.display = "none";
  const crumbText = el("span", { class: "crumb-text" });
  const crumb = el(
    "button",
    { class: "crumb", "aria-label": "Back to parent session" },
    icon("arrowLeft"),
    crumbText,
  );
  crumb.style.display = "none";
  let parentId: string | null = null;
  crumb.addEventListener("click", () => {
    if (parentId !== null) cb.onOpenSession(parentId);
  });
  const forkCrumbText = el("span", { class: "crumb-text" });
  const forkCrumb = el(
    "button",
    { class: "crumb", "aria-label": "Open original session" },
    icon("branch"),
    forkCrumbText,
  );
  forkCrumb.style.display = "none";
  let forkSourceId: string | null = null;
  forkCrumb.addEventListener("click", () => {
    if (forkSourceId !== null) cb.onOpenSession(forkSourceId);
  });
  const titleGroup = el(
    "div",
    { class: "title-group" },
    crumb,
    forkCrumb,
    el("div", { class: "title-line" }, title, titleNum, subTag),
  );
  const modelChip = chipButton("model", icon("sparkles"), "Model");
  /** "on <harness>" under the model name, shown with the harness mark. */
  const modelSub = el("span", { class: "chip-sub" });
  modelSub.style.display = "none";
  const modelText = el("span", { class: "chip-text" });
  modelChip.text.replaceWith(modelText);
  modelText.append(modelChip.text, modelSub);
  const effortChip = chipButton("effort", icon("gauge"), "Effort");
  const ring = el("span", { class: "ring" });
  const tip = el("span", { class: "tip", role: "tooltip" });
  const queuedBadge = el("span", { class: "queued-badge", role: "status" });
  queuedBadge.style.display = "none";
  const contextBar = el("div", { class: "context-bar", tabindex: "0", role: "img" }, ring, tip);
  const messages = el("div", { class: "messages" });
  const connLine = el(
    "div",
    { class: "hint conn" },
    el("span", { class: "conn-status", text: "Reconnecting…" }),
  );
  const sendErr = el("div", { class: "hint send-error" });
  sendErr.style.display = "none";
  const textarea = el("textarea", { placeholder: "Message…", rows: "1", enterkeyhint: "enter" });
  const emojiMenu = emojiSuggestions(textarea);
  const send = iconButton("send", "Send", "send");
  const stop = iconButton("stop", "Stop", "stop");
  stop.style.display = "none";
  const attachBtn = iconButton("paperclip", "Attach file", "attach");
  const imageInput = el("input", { type: "file", accept: "image/*", multiple: "", hidden: "" });
  const fileInput = el("input", { type: "file", multiple: "", hidden: "" });

  let current: SessionView | null = null;
  let sessionId: string | null = null;
  const openState = new Map<string, boolean>();
  const workOpen = new Map<string, boolean>();
  let pendingWork: { id: string; since: number; node: HTMLElement } | undefined;
  const showAll = new Map<string, boolean>();
  const bodyStick = new Map<string, boolean>();
  const partTypes = new Map<string, PartType>();
  let typesRev = 0;
  const cache = new Map<
    string,
    { sig: string; nodes: HTMLElement[]; anim: string; born: number; ticking: boolean }
  >();
  let primed = false;
  /** First message of the previous render; anything sorted before it is history being added above. */
  let firstId: string | null = null;
  let leadKey = "sparkles"; // matches the chip's initial icon
  let stickToBottom = true;
  let connOpen = false;
  let draftId: string | null = null;
  /** Sends still waiting on the server. */
  let sending = 0;
  let families: ModelFamily[] = [];
  let activeFamily: ModelFamily | null = null;
  let activeEffort: string | null = null;
  let activeFast: boolean | undefined;
  let tick: ReturnType<typeof setInterval> | undefined;
  /** Blobs of the chat just left, freed once the open chat has rendered. */
  let released: string[] = [];
  /** The waiting request shown in the composer, if any. */
  let asking: Interaction | null = null;
  /** An answer is on its way to the agent. */
  let responding = false;

  const familyLogos = (f: ModelFamily) => logosFor(`${f.label} ${f.key}`, f.provider, f.providerIcon);
  /** Picker rows show the model's own mark only, never the harness's. */
  const familyLogo = (f: ModelFamily): HTMLElement => {
    const logo = logoFor(`${f.label} ${f.key}`, f.provider);
    return logo === undefined ? icon("sparkles") : logoMark(logo);
  };
  const modelMenu = popover(
    modelChip.button,
    () => {
      const sections = new Map<string, MenuSection>();
      for (const f of families) {
        let s = sections.get(f.provider);
        if (s === undefined) {
          s = { title: f.providerLabel, items: [] };
          const lead = harnessMark(f.providerIcon);
          if (lead !== undefined) s.lead = lead;
          sections.set(f.provider, s);
        }
        s.items.push({
          label: f.label,
          lead: familyLogo(f),
          selected: f === activeFamily,
          onSelect: () =>
            cb.onModel(
              modelSelection(f, {
                provider: f.provider,
                model: f.key,
                ...(activeEffort === null ? {} : { effort: activeEffort }),
                ...(activeFast === undefined ? {} : { fast: activeFast }),
              }),
            ),
        });
      }
      return [...sections.values()];
    },
    "model-pop",
    true,
  );
  const effortMenu = popover(
    effortChip.button,
    () => {
      const f = activeFamily;
      if (f === null) return [];
      const pick = (effort: string | null, fast: boolean | undefined): void =>
        cb.onModel({
          provider: f.provider,
          model: f.key,
          ...(effort === null ? {} : { effort }),
          ...(fast === undefined ? {} : { fast }),
        });
      const sections: MenuSection[] = [];
      if (f.efforts.length > 1) {
        sections.push({
          title: "Effort",
          items: f.efforts.map((effort) => ({
            label: cap(effort),
            selected: effort === activeEffort,
            onSelect: () => pick(effort, activeFast),
          })),
        });
      }
      if (f.fast) {
        const on = activeFast ?? f.fastByDefault;
        sections.push({
          items: [
            {
              label: "Fast mode",
              lead: icon("zap"),
              toggle: on,
              onSelect: () => {
                // The menu stays open, so a second click must see this one before the server answers.
                activeFast = !(activeFast ?? f.fastByDefault);
                pick(activeEffort, activeFast);
              },
            },
          ],
        });
      }
      return sections;
    },
    "effort-pop",
  );

  const syncSend = (): void => {
    send.disabled = responding || (textarea.value.trim() === "" && attachments.list().length === 0);
  };
  const attachments = createAttachments({
    upload: cb.onUpload,
    onError: (message) => setSendError(message),
    onChange: syncSend,
  });
  /** Empties the composer when it still holds the text that just went out. */
  const clearSent = (text: string): void => {
    if (textarea.value.trim() === text) {
      textarea.value = "";
      textarea.style.height = "";
      saveDraft(sessionId, "");
    }
    syncDock();
  };
  const sendMessage = (): void => {
    const text = textarea.value.trim();
    const sent = attachments.list();
    if (text === "" && sent.length === 0) return;
    emojiMenu.reset();
    const outgoing = expandOutgoingEmoji(text);
    draftId ??= crypto.randomUUID();
    const id = draftId;
    const from = sessionId;
    sending++;
    const files = Promise.all(sent.map(async (a) => filePart(await a.blob, a.file)));
    void files
      .then((fileParts) => {
        const textParts: PartInput[] = outgoing === "" ? [] : [{ type: "text", text: outgoing }];
        return cb.onSend([...textParts, ...fileParts], id);
      })
      .then(
        (ok) => {
          if (!ok) return;
          clearSent(text);
          if (from !== sessionId && loadDraft(from).trim() === text) saveDraft(from, "");
          attachments.drop(sent);
          if (draftId === id) draftId = null;
          syncSend();
        },
        () => {},
      )
      .finally(() => sending--);
  };
  const respond = async (ask: Interaction, response: InteractionResponse): Promise<boolean> => {
    if (responding) return false;
    responding = true;
    syncDock();
    try {
      return await cb.onRespond(ask.id, response);
    } finally {
      responding = false;
      syncDock();
    }
  };
  /** Refuses the request, then posts the typed text so the agent reads why and what to do instead. */
  const denyAndSend = (ask: Interaction, optionId: string): void => {
    void respond(ask, { type: "option", optionId }).then((ok) => {
      if (ok) sendMessage();
    });
  };
  /** Send answers a question, refuses a permission when text is typed over it, and otherwise posts a message. */
  const doSend = (): void => {
    const ask = asking;
    const text = textarea.value.trim();
    if (ask !== null && answersWithText(ask)) {
      if (text === "") return;
      void respond(ask, { type: "text", text }).then((ok) => {
        if (ok) clearSent(text);
      });
      return;
    }
    const deny = ask?.kind === "permission" ? denyOption(ask) : undefined;
    if (ask !== null && deny !== undefined && text !== "") denyAndSend(ask, deny.id);
    else sendMessage();
  };
  const dock = createDock({
    onAction: (ask, action) => {
      if (action.type === "option") void respond(ask, { type: "option", optionId: action.option.id });
      else if (action.type === "deny-and-send") denyAndSend(ask, action.option.id);
      else {
        const form = dock.values();
        if ("error" in form) setSendError(form.error);
        else
          void respond(ask, { type: "values", values: form.values }).then((ok) => {
            if (ok) setSendError(null);
          });
      }
    },
    onStep: () => syncDock(),
  });
  const dockHint = el("span", { class: "dock-hint", text: "Sending denies this and posts your message" });
  dockHint.style.display = "none";
  send.addEventListener("click", doSend);
  stop.addEventListener("click", () => cb.onStop());
  navToggle.addEventListener("click", () => cb.onToggleNav());
  textarea.addEventListener("keydown", (ev) => {
    if (emojiMenu.keydown(ev)) return;
    if (ev.key !== "Enter" || ev.isComposing) return;
    // Touch keyboards: Enter inserts a newline; the Send button sends.
    if (!uiPreferences().enterToSend || window.matchMedia("(pointer: coarse)").matches) return;
    if (!ev.shiftKey) {
      ev.preventDefault();
      doSend();
    }
  });
  // `field-sizing: content` (page.ts) grows the box without a layout read per keystroke; browsers without it get the script.
  const growsByCss = typeof CSS !== "undefined" && CSS.supports("field-sizing", "content");
  const fit = (): void => {
    if (growsByCss) return;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`;
  };
  textarea.value = loadDraft(null);
  textarea.addEventListener("input", () => {
    fit();
    syncDock();
    saveDraft(sessionId, textarea.value);
  });
  textarea.addEventListener("paste", (ev) => {
    const files = Array.from(ev.clipboardData?.files ?? []);
    if (files.length === 0) return;
    ev.preventDefault();
    attachments.add(files);
  });
  for (const input of [imageInput, fileInput]) {
    input.addEventListener("change", () => {
      attachments.add(Array.from(input.files ?? []));
      input.value = "";
    });
  }
  const attachMenu = popover(
    attachBtn,
    () => [
      {
        items: [
          { label: "Image", lead: icon("image"), onSelect: () => imageInput.click() },
          { label: "File", lead: icon("file"), onSelect: () => fileInput.click() },
        ],
      },
    ],
    "attach-pop",
  );
  // Delegated: morph() keeps the old button node on re-render, so the text is
  // looked up from the current view at click time rather than captured.
  const fileClick = (ev: Event): boolean => {
    const chip = (ev.target as Element | null)?.closest<HTMLElement>(".file-link");
    if (chip === null || chip === undefined || chip.closest(".msg") === null) return false;
    ev.preventDefault();
    const line = Number(chip.dataset.line) || undefined;
    const end = Number(chip.dataset.end) || undefined;
    void cb
      .onOpenFile({
        path: chip.dataset.path ?? "",
        ...(line === undefined ? {} : { line }),
        ...(end === undefined ? {} : { end }),
      })
      .then((found) => chip.classList.toggle("missing", !found));
    return true;
  };
  const streamClick = (ev: Event): boolean => {
    const chip = (ev.target as Element | null)?.closest<HTMLElement>(".stream-link");
    if (chip === null || chip === undefined || chip.closest(".msg") === null) return false;
    const ref = vncTarget(chip.getAttribute("data-stream-host"), chip.getAttribute("data-stream-port"));
    if (ref === undefined) return false;
    ev.preventDefault();
    cb.onOpenStream?.(ref);
    return true;
  };
  messages.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" || ev.key === " ") {
      if (fileClick(ev)) return;
      streamClick(ev);
    }
  });
  messages.addEventListener("click", (ev) => {
    const summary = (ev.target as Element | null)?.closest("summary");
    const details = summary?.parentElement as HTMLDetailsElement | undefined;
    const workId = details?.dataset.workId;
    const partId = details?.dataset.partId;
    if (details != null && (workId !== undefined || partId !== undefined)) {
      ev.preventDefault();
      const opening = !details.open;
      if (workId !== undefined) workOpen.set(workId, opening);
      if (partId !== undefined) openState.set(partId, opening);
      details.open = opening;
      if (details.hasAttribute("data-lazy-body") && current !== null) {
        const changed = new Set<string>();
        invalidateDisclosure(details, changed);
        renderMessages(current, changed);
      }
      animateDisclosure(details, opening);
      return;
    }
    if (fileClick(ev) || streamClick(ev)) return;
    const open = (ev.target as Element | null)?.closest<HTMLElement>(".sub-row")?.dataset.openSession;
    if (open !== undefined) {
      cb.onOpenSession(open);
      return;
    }
    if (mediaClick(ev.target as Element | null)) return;
    const forkId = (ev.target as Element | null)?.closest<HTMLElement>(".fork-btn")?.dataset.forkId;
    if (forkId !== undefined) {
      cb.onFork(forkId);
      return;
    }
    const btn = (ev.target as Element | null)?.closest<HTMLButtonElement>(".copy-btn");
    const id = btn?.dataset.copyId;
    if (btn === null || btn === undefined || id === undefined) return;
    const cm = current?.messages.find((m) => m.message.id === id);
    if (cm === undefined) return;
    navigator.clipboard.writeText(copyText(cm)).then(
      () => flashCopy(btn, "check", "Copied"),
      () => flashCopy(btn, "close", "Copy failed"),
    );
  });
  /** Attachment clicks: open in the viewer, download, or copy. True when handled. */
  function mediaClick(target: Element | null): boolean {
    const save = target?.closest<HTMLElement>("[data-save]");
    if (save) {
      saveBlob(save.dataset.save ?? "", save.dataset.name ?? "").catch(() => setSendError("Download failed"));
      return true;
    }
    const attached = target?.closest<HTMLElement>("[data-file-preview]");
    if (attached) {
      cb.onOpenAttachment({
        type: "file",
        blobId: attached.dataset.filePreview ?? "",
        name: attached.dataset.name ?? "",
        mime: attached.dataset.mime ?? "application/octet-stream",
      });
      return true;
    }
    const copy = target?.closest<HTMLButtonElement>("[data-copy-image]");
    if (copy) {
      copyImage(copy.dataset.copyImage ?? "").then(
        () => flashCopy(copy, "check", "Copied"),
        () => flashCopy(copy, "close", "Copy failed"),
      );
      return true;
    }
    const view = target?.closest<HTMLElement>("[data-view]");
    const gallery = view?.closest<HTMLElement>("[data-gallery]");
    if (!view || !gallery) return false;
    const items = galleryItems(gallery.closest(".msg") ?? gallery);
    const at = items.findIndex((it) => it.blobId === view.dataset.view);
    cb.onOpenImages(items, Math.max(0, at), gallery.dataset.gallery ?? "");
    return true;
  }
  messages.addEventListener("scroll", () => {
    stickToBottom = messages.scrollHeight - messages.scrollTop - messages.clientHeight < STICK_PX;
    askOlder();
  });
  // An image has no size until it loads, so its arrival grows the list under a reader who was at the bottom.
  messages.addEventListener(
    "load",
    () => {
      if (stickToBottom) messages.scrollTop = messages.scrollHeight;
    },
    true,
  );

  let projects: Project[] = [];
  const sessionMenu = popover(
    iconButton("more", "Session actions", "session-menu"),
    () => {
      const session = current?.session;
      const targets = projects.filter((p) => p.id !== session?.projectId);
      const sections: MenuSection[] = [
        {
          items: [
            { label: "Rename", lead: icon("pencil"), onSelect: () => cb.onRename() },
            { label: "Fork", lead: icon("branch"), onSelect: () => cb.onFork() },
            { label: "Compact", lead: icon("compact"), onSelect: () => cb.onCompact() },
          ],
        },
      ];
      if (targets.length > 0)
        sections.push({
          title: "Move to project",
          items: targets.map((p) => ({
            label: p.name,
            lead: icon("folder"),
            onSelect: () => cb.onMove(p.id),
          })),
        });
      sections.push({
        items: [{ label: "Delete", lead: icon("trash"), danger: true, onSelect: () => cb.onDelete() }],
      });
      return sections;
    },
    "session-actions",
  );
  sessionMenu.style.display = "none";

  const composer = el(
    "div",
    { class: "composer" },
    emojiMenu.panel,
    dock.head,
    attachments.row,
    dock.form,
    textarea,
    el(
      "div",
      { class: "composer-bar" },
      el("div", { class: "controls" }, attachMenu, modelMenu, effortMenu),
      dockHint,
      el("div", { class: "actions" }, queuedBadge, contextBar, dock.buttons, stop, send),
    ),
    imageInput,
    fileInput,
  );
  composer.append(createFileDrop(composer, (files) => attachments.add(files)));
  const composerWrap = el("div", { class: "composer-wrap" }, connLine, sendErr, composer);

  /** Docks the oldest waiting request (or the one stepped to) in the composer, and fits the composer around it. */
  function syncDock(): void {
    const list = current?.interactions ?? [];
    const next = dock.peek(list);
    // Only a docked request swaps the bar's buttons, so only then are they measured and morphed.
    const fit =
      next !== null || asking !== null
        ? () => morphButtons(composer, barButtons, () => fitDock(list))
        : () => fitDock(list);
    // A request arriving, leaving or being swapped for another resizes the composer: it eases to its new height.
    if (next?.id !== asking?.id) reshape(composer, fit);
    else fit();
  }
  function barButtons(): HTMLElement[] {
    return [stop, send, ...Array.from(dock.buttons.children, (b) => b as HTMLElement)];
  }
  function fitDock(list: Interaction[]): void {
    const typed = textarea.value.trim() !== "";
    asking = dock.update(list, typed, responding);
    if (asking === null) composer.classList.remove("asking");
    else composer.classList.add("asking");
    const deny = asking === null ? undefined : denyOption(asking);
    textarea.setAttribute(
      "placeholder",
      asking === null
        ? "Message…"
        : asking.kind === "permission"
          ? "…or tell it what to do instead."
          : "Your answer…",
    );
    textarea.style.display = asking?.kind === "input" && asking.inputSchema !== undefined ? "none" : "";
    setShown(dockHint, asking?.kind === "permission" && typed && deny !== undefined);
    send.style.display =
      asking === null || answersWithText(asking) || (asking.kind === "permission" && deny === undefined)
        ? ""
        : "none";
    setShown(stop, current?.activeRunId != null && deny === undefined);
    syncSend();
  }
  const main = el(
    "div",
    { class: "main" },
    el("div", { class: "chat-header" }, navToggle, titleGroup, sessionMenu),
    messages,
    composerWrap,
  );
  root.replaceChildren(main);
  syncSend();
  setContext(null);
  setModels(null, null, undefined);

  let subs: SubInfo[] = [];
  // Each loader is one node for the chat's lifetime so re-renders don't restart its animation.
  const dots = (cls: string, label: string): HTMLElement =>
    el("div", { class: cls, role: "status", "aria-label": label }, el("span"), el("span"), el("span"));
  const loader = dots("loading", "Loading messages");
  const olderLoader = dots("loading older", "Loading earlier messages");

  /** Asks for the next older page while the reader is within reach of the top. */
  const askOlder = (): void => {
    const paging = current?.paging;
    if (paging == null || paging.older === null || paging.loading) return;
    if (Date.now() - paging.failedAt < RETRY_OLDER_MS) return;
    if (messages.scrollTop < messages.clientHeight * LOAD_AHEAD_SCREENS) cb.onLoadOlder();
  };

  /** Drops the load animation from messages that rendered too far above the viewport to be seen. It runs after
   * layout and before paint, so the animation never starts for them. */
  const trimEntrances = (ids: string[]): void => {
    const cutoff = messages.getBoundingClientRect().bottom - messages.clientHeight * ENTRANCE_SCREENS;
    const far = ids.filter((id) => {
      const last = cache.get(id)?.nodes.at(-1);
      return last !== undefined && last.getBoundingClientRect().bottom < cutoff;
    });
    for (const id of far) {
      const hit = cache.get(id);
      if (hit === undefined) continue;
      for (const n of hit.nodes) {
        n.classList.remove("fade");
        n.style.animationDelay = "";
      }
      hit.anim = "";
    }
  };

  /** The first message in view and where it sits, so a render that adds content above can put it back. */
  const viewAnchor = (): { node: HTMLElement; top: number } | null => {
    const edge = messages.getBoundingClientRect().top;
    for (const child of Array.from(messages.children) as HTMLElement[]) {
      if (child === olderLoader) continue;
      const r = child.getBoundingClientRect();
      if (r.bottom > edge) return { node: child, top: r.top };
    }
    return null;
  };

  /** Scroll offsets of the part bodies under `nodes`, by part id. Reading them forces layout, so only nodes about to be patched are asked. */
  const readBodyScroll = (nodes: HTMLElement[], into: Map<string, number>): void => {
    for (const n of nodes) {
      for (const row of n.querySelectorAll<HTMLElement>(".part-row")) {
        const body = row.querySelector<HTMLElement>(".body");
        const pid = row.dataset.partId;
        if (body !== null && pid !== undefined && body.scrollTop > 0) into.set(pid, body.scrollTop);
      }
    }
  };

  /** Puts part bodies under `nodes` back where they were, and keeps a running tool's output pinned to its end. */
  const writeBodyScroll = (nodes: HTMLElement[], saved: Map<string, number>, running: Set<string>): void => {
    for (const n of nodes) {
      for (const row of n.querySelectorAll<HTMLElement>(".part-row")) {
        const pid = row.dataset.partId;
        const body = row.querySelector<HTMLElement>(".body");
        if (pid === undefined || body === null) continue;
        if (running.has(pid) && (bodyStick.get(pid) ?? true)) {
          body.scrollTop = body.scrollHeight;
        } else {
          const st = saved.get(pid);
          if (st !== undefined) body.scrollTop = st;
        }
      }
    }
  };

  let outcomes = new Map<string, InteractionOutcome>();
  let bound = new Map<string, SubRow[]>();
  const subagentMessages = new Set<string>();
  function renderMessages(view: SessionView, deltas?: ReadonlySet<string>): void {
    const scrollTops = new Map<string, number>();
    const touched: HTMLElement[] = [];
    const runningTools = new Set<string>();
    const hideWork = uiPreferences().hideWork;
    if (deltas === undefined) {
      outcomes = interactionOutcomes(view);
      subagentMessages.clear();
      for (const cm of view.messages) {
        if (cm.parts.some((p) => p.data.type === "tool-call" && isSubagentCall(p.data))) {
          subagentMessages.add(cm.message.id);
        }
      }
    }
    const rebind = deltas === undefined || [...deltas].some((id) => subagentMessages.has(id));
    if (rebind) bound = subagentMessages.size === 0 ? new Map() : bindSubs(view.messages, subs);
    const ui: PartUi = {
      subs: bound,
      openState,
      workOpen,
      workStart: pendingWork,
      showAll,
      bodyStick,
      partTypes,
      outcomes,
      refresh: () => {
        if (current !== null) renderMessages(current);
      },
    };
    const now = Date.now();
    const live = new Set<string>();
    const nodes: HTMLElement[] = [];
    const fading: string[] = [];
    let reachedFirst = firstId === null;
    let anyRunning = false;
    let hasReply = false;
    const runId = view.activeRunId;
    for (const cm of view.messages) {
      hasReply ||= cm.message.role === "assistant" && cm.message.runId === runId;
      const id = cm.message.id;
      if (id === firstId) reachedFirst = true;
      let hit = cache.get(id);
      // A delta only changes its own message, except when a tool's output changes subagent bindings.
      const sig =
        hit !== undefined && deltas !== undefined && !deltas.has(id) && !(rebind && subagentMessages.has(id))
          ? hit.sig
          : messageSig(cm, view, showAll, bound, typesRev, outcomes);
      if (hit === undefined || hit.sig !== sig) {
        // New messages animate in once; a re-render mid-entrance resumes it. History added above the
        // old first message never animates: it is off screen, and scrolling would only replay it.
        const born = hit?.born ?? now;
        const entry = !reachedFirst ? "" : primed ? "enter" : "fade";
        const anim = hit === undefined ? entry : now - born < entranceMs(cm) ? hit.anim : "";
        const fresh = renderMessage(cm, ui, view, anim);
        for (const node of fresh) node.setAttribute("data-message-id", id);
        let ticking = hideWork && cm.message.role === "assistant" && cm.message.status === "streaming";
        for (const p of cm.parts) {
          if (p.data.type === "tool-call" && p.data.status === "running") {
            runningTools.add(p.id);
            ticking = true;
          } else if (p.data.type === "reasoning" && p.status === "streaming") ticking = true;
        }
        if (hit !== undefined) readBodyScroll(hit.nodes, scrollTops);
        if (hit !== undefined && hit.nodes.length === fresh.length) {
          const streaming = cm.message.status === "streaming";
          // Same shape: patch the live nodes so hover, focus and scroll survive. The running
          // animation keeps the delay that resumed it; a patch that dropped it would restart it.
          hit.nodes.forEach((n, i) => {
            const next = fresh[i] as HTMLElement;
            if (n.style.animationDelay !== "") next.style.animationDelay = n.style.animationDelay;
            morph(n, next, streaming ? streamIn : undefined);
          });
          hit = { ...hit, sig, anim, ticking };
          touched.push(...hit.nodes);
        } else {
          if (anim !== "" && born < now) for (const n of fresh) n.style.animationDelay = `${born - now}ms`;
          hit = { sig, anim, born, nodes: fresh, ticking };
          if (anim === "fade") fading.push(id);
          touched.push(...fresh);
        }
        cache.set(id, hit);
      }
      anyRunning ||= hit.ticking;
      live.add(id);
      nodes.push(...hit.nodes);
    }
    const awaitingReply = hideWork && runId !== null && !view.loading && !hasReply;
    if (awaitingReply) {
      if (pendingWork?.id !== runId) {
        const details = workingDisclosure(runId, [], now, workOpen, el("div", { class: "working-body" }));
        pendingWork = {
          id: runId,
          since: now,
          node: el("div", { class: "msg assistant" }, el("div", { class: "bubble" }, details)),
        };
      }
      nodes.push(pendingWork.node);
    } else if (pendingWork?.id !== runId || !hideWork) {
      pendingWork = undefined;
    }
    firstId = view.messages[0]?.message.id ?? null;
    // The loading placeholder is not the chat's first render: its messages still get the load animation.
    if (!view.loading) primed = true;
    for (const id of cache.keys()) if (!live.has(id)) cache.delete(id);
    if (view.paging?.older != null) nodes.unshift(olderLoader);
    if (view.loading) nodes.push(loader);
    else if (view.messages.length === 0 && !awaitingReply)
      nodes.push(el("div", { class: "empty", text: "No messages yet" }));
    // A pass that changed nothing on screen (a usage update, the sidebar's minute tick) skips every layout read and write.
    const reordered = !sameChildren(messages, nodes);
    const changed = touched.length > 0 || reordered;
    const anchor = changed && view.paging !== null && !stickToBottom ? viewAnchor() : null;
    if (reordered) reconcile(messages, nodes);
    writeBodyScroll(touched, scrollTops, runningTools);
    if (changed) {
      if (stickToBottom) messages.scrollTop = messages.scrollHeight;
      else if (anchor?.node.isConnected) {
        messages.scrollTop += anchor.node.getBoundingClientRect().top - anchor.top;
      }
    }
    if (fading.length > 0) trimEntrances(fading);
    askOlder();
    syncTick(anyRunning || awaitingReply);
  }

  function invalidateDisclosure(details: HTMLDetailsElement, changed: Set<string>): void {
    const id = details.closest<HTMLElement>("[data-message-id]")?.dataset.messageId;
    if (id === undefined) return;
    const hit = cache.get(id);
    if (hit === undefined) return;
    hit.sig = "";
    changed.add(id);
  }

  /** Update labels in place, rebuilding only messages with a row that opens automatically. */
  function refreshTimers(): void {
    const changed = new Set<string>();
    for (const n of messages.querySelectorAll<HTMLElement>("[data-live]")) {
      const since = Number(n.dataset.since);
      const word = n.dataset.live ?? "";
      const text = word === "working" ? workingLabel(since) : liveLabel(word, since);
      if (n.textContent !== text) n.textContent = text;
      // A quiet step emits no updates to re-render it, so the tick opens it
      // once it is old enough; a row the reader toggled is left alone.
      const row = n.closest<HTMLDetailsElement>("details.part-row");
      if (row !== null && !row.open && longLive(since) && !openState.has(row.dataset.partId ?? "")) {
        row.open = true;
        if (row.hasAttribute("data-lazy-body")) invalidateDisclosure(row, changed);
      }
    }
    if (current !== null && changed.size > 0) renderMessages(current, changed);
  }

  function syncTick(anyRunning: boolean): void {
    if (anyRunning && tick === undefined) {
      tick = setInterval(() => {
        if (!main.isConnected) {
          clearInterval(tick);
          tick = undefined;
          return;
        }
        refreshTimers();
      }, 1000);
    } else if (!anyRunning && tick !== undefined) {
      clearInterval(tick);
      tick = undefined;
    }
  }

  function rebuildModels(selected: ModelRef | undefined, providers: ProviderModels[]): void {
    families = groupModels(providers);
    let sel =
      selected === undefined
        ? undefined
        : families.find((f) => f.provider === selected.provider && f.key === selected.model);
    if (selected !== undefined && sel === undefined) {
      sel = {
        key: selected.model,
        provider: selected.provider,
        providerLabel: selected.provider,
        ...iconOf(providers, selected.provider),
        label: `${selected.model} (${selected.provider})`,
        efforts: selected.effort === undefined ? [] : [selected.effort],
        fast: selected.fast === true,
        fastByDefault: false,
      };
      families.unshift(sel);
    }
    const effort =
      selected === undefined || sel === undefined ? null : (pickEffort(sel, selected.effort) ?? null);
    setModels(sel ?? null, effort, selected?.fast);
  }

  function setModels(f: ModelFamily | null, effort: string | null, fast: boolean | undefined): void {
    activeFamily = f;
    activeEffort = effort;
    activeFast = fast;
    // Key on the rendered icon, not the model: the lead animates on insert,
    // so only swap (and replay) when the icon itself changes.
    const logos = f === null ? [] : familyLogos(f);
    const key = logos.length === 0 ? "sparkles" : `logo:${logos.join("+")}`;
    if (key !== leadKey) {
      leadKey = key;
      modelChip.lead.replaceChildren(logoMarks(logos) ?? icon("sparkles"));
    }
    modelChip.text.textContent = f?.label ?? "No models available";
    const on = f !== null && logos.length > 1 ? `on ${f.providerLabel}` : "";
    modelSub.textContent = on;
    modelSub.style.display = on === "" ? "none" : "";
    modelChip.button.disabled = families.length === 0;
    const showFast = f?.fast === true;
    effortMenu.style.display = f === null || (f.efforts.length <= 1 && !showFast) ? "none" : "";
    const fastOn = showFast && (fast ?? f.fastByDefault);
    effortChip.text.textContent =
      [effort === null || f === null || f.efforts.length <= 1 ? "" : cap(effort), fastOn ? "Fast" : ""]
        .filter((t) => t !== "")
        .join(" · ") || (showFast ? "Standard" : "");
  }

  connLine.style.display = connOpen ? "none" : "";

  /** Ring fill only; the exact numbers live in the hover/focus tip. Hidden
   * until a run reports usage. */
  function setContext(tokens: number | null, win?: number): void {
    setShown(contextBar, tokens !== null);
    if (tokens === null) return;
    const pct = win !== undefined && win > 0 ? Math.min(100, (tokens / win) * 100) : 0;
    ring.style.setProperty("--fill", `${pct}%`);
    ring.className = `ring${pct >= 90 ? " hot" : pct >= 70 ? " warm" : ""}`;
    tip.textContent =
      win === undefined
        ? `${fmtTokens(tokens)} tokens`
        : `${fmtTokens(tokens)} / ${fmtTokens(win)} tokens · ${Math.round(pct)}%`;
    contextBar.setAttribute("aria-label", `Context: ${tip.textContent}`);
  }

  const setSendError = (message: string | null): void => {
    sendErr.textContent = message ?? "";
    sendErr.style.display = message === null ? "none" : "";
  };

  return {
    update(view, providers, titleSuffix, draft, links) {
      const previous = current;
      current = view;
      subs = links?.subs ?? [];
      parentId = links?.parent?.id ?? null;
      const sid = view?.session.id ?? null;
      const switched = sid !== sessionId;
      // Entering or leaving the landing page moves the composer; it glides between the two places.
      const landing = view === null;
      const composerFrom =
        landing === main.hasAttribute("data-landing") ? null : composerWrap.getBoundingClientRect().top;
      if (switched) {
        emojiMenu.reset();
        // A message sent from the new-chat page creates its session mid-send; its text goes along.
        const carry = sessionId === null && sending > 0;
        if (carry) saveDraft(null, "");
        sessionId = sid;
        if (carry) saveDraft(sid, textarea.value);
        else {
          textarea.value = loadDraft(sid);
          textarea.style.height = "";
          fit();
          syncSend();
        }
        openState.clear();
        workOpen.clear();
        pendingWork = undefined;
        showAll.clear();
        bodyStick.clear();
        cache.clear();
        primed = false;
        firstId = null;
        stickToBottom = true;
        released = previous === null ? [] : blobIds(previous);
      }

      if (landing) main.setAttribute("data-landing", "");
      else main.removeAttribute("data-landing");
      if (view === null) {
        title.textContent = "";
        titleNum.style.display = "none";
        subTag.style.display = "none";
        crumb.style.display = "none";
        forkCrumb.style.display = "none";
        setShown(queuedBadge, false);
        sessionMenu.style.display = "none";
        rebuildModels(draft, providers);
        if (messages.querySelector(".landing") === null) {
          clear(messages);
          messages.append(
            el("div", {
              class: "landing",
              text: LANDING[Math.floor(Math.random() * LANDING.length)] as string,
            }),
          );
        }
        setContext(null);
        syncDock();
        syncTick(false);
        releaseBlobs(released);
        released = [];
        if (composerFrom !== null) glide(composerWrap, composerFrom);
        return;
      }

      const nextTitle = view.session.title ?? "Untitled";
      if (switched || title.textContent !== nextTitle) {
        title.textContent = nextTitle;
        enter(titleGroup);
      }
      sessionMenu.style.display = "";
      subTag.style.display = view.session.parentSessionId === null ? "none" : "";
      crumb.style.display = links?.parent === undefined ? "none" : "";
      crumbText.textContent = links?.parent?.title ?? "Untitled";
      forkSourceId = links?.forkedFrom?.id ?? null;
      forkCrumb.style.display = forkSourceId === null ? "none" : "";
      forkCrumbText.textContent = `Forked from ${links?.forkedFrom?.title ?? "Untitled"}`;
      setShown(queuedBadge, view.queued > 0);
      if (view.queued > 0) queuedBadge.textContent = `${view.queued} queued`;
      if (titleSuffix !== undefined) {
        titleNum.textContent = `#${titleSuffix}`;
        titleNum.style.display = "";
      } else {
        titleNum.style.display = "none";
      }
      rebuildModels(view.session.settings.model, providers);
      syncDock();

      setContext(view.contextTokens, contextWindow(view, providers));
      syncSend();
      renderMessages(view);
      if (composerFrom !== null) glide(composerWrap, composerFrom);
      // The previous chat's images left the DOM in that render; the new chat keeps any it shares.
      if (released.length > 0) {
        const keep = new Set(blobIds(view));
        releaseBlobs(released.filter((id) => !keep.has(id)));
        released = [];
      }
    },
    updateDeltas(view, changed) {
      if (view !== null && current === view) renderMessages(view, changed);
    },
    setConnection(open) {
      if (connOpen === open) return;
      connOpen = open;
      connLine.style.display = open ? "none" : "";
      if (open) setSendError(null);
    },
    setSendError,
    setProjects(list) {
      projects = list;
    },
    setPartTypes(types) {
      partTypes.clear();
      for (const t of types) partTypes.set(t.id, t);
      typesRev++;
      if (current !== null) renderMessages(current);
    },
  };
}
