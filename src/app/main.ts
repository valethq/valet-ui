/// <reference lib="dom" />
import { vncUrl } from "../vnc";
import * as api from "./api";
import { createPageLoader, type Loaded } from "./chat-pages";
import { el, leave } from "./dom";
import { focusDuration, focusEasing, glide, reducedMotion } from "./motion";
import { availableModel, firstAvailableModel } from "./models";
import { defaultStore } from "./page-cache";
import { preferencesChanged, uiPreferences } from "./preferences";
import {
  applyDelta,
  applyMessageComplete,
  applyPartUpdate,
  applyMessageCreate,
  applyPieces,
  applyRunEnd,
  applyRunInfo,
  applyRunStart,
  applyRunStatus,
  applyRunUpdate,
  applySessionState,
  dropInteraction,
  EventBuffer,
  forkSource,
  hasPartial,
  newSessionView,
  orphanChildren,
  pagingFor,
  childrenOf,
  replaceMessages,
  type Indicator,
  type SessionView,
  sessionIndicator,
  isPinned,
  sortSessions,
  titleSuffixes,
  topLevel,
  upsertSession,
} from "./state";
import type {
  Message,
  MessageDelta,
  ModelRef,
  Part,
  Project,
  ProviderModels,
  Run,
  RunStatus,
  Session,
} from "./types";
import { pulseThemeEffect } from "./theme-effects";
import { syncCustom } from "./themes";
import { renderAuth } from "./views/auth";
import { createChat, type ChatHandle } from "./views/chat";
import { createFileViewer, type FileViewer } from "./views/file-viewer";
import { refreshTimes, renderSidebar, type SidebarProps } from "./views/sidebar";
import { CoreSocket } from "./ws";

const root = document.getElementById("root") as HTMLElement;

/** Toasts stack bottom-right; when one arrives or leaves, the others slide to their new places. */
const toasts = el("div", { class: "toasts" });

function restack(change: () => void): void {
  const kids = [...toasts.children] as HTMLElement[];
  const tops = kids.map((k) => k.getBoundingClientRect().top);
  change();
  for (const [i, k] of kids.entries()) glide(k, tops[i] as number);
}

function toast(message: string): void {
  if (!toasts.isConnected) document.body.append(toasts);
  const node = el("div", { class: "toast", text: message });
  restack(() => toasts.append(node));
  setTimeout(() => leave(node, 460, () => restack(() => node.remove())), 5000);
}

function fatal(message: string): void {
  root.replaceChildren(
    el(
      "div",
      { class: "auth" },
      el("div", { class: "card" }, el("h1", { text: "valet" }), el("div", { class: "sub", text: message })),
    ),
  );
}

interface App {
  socket: CoreSocket;
  chat: ChatHandle | null;
  sidebar: HTMLElement;
  projects: Project[];
  projectId: string | null;
  sessions: Session[];
  providers: ProviderModels[];
  view: SessionView | null;
}

const app: App = {
  socket: new CoreSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`),
  chat: null,
  sidebar: el("div", { class: "sidebar" }),
  projects: [],
  projectId: null,
  sessions: [],
  providers: [],
  view: null,
};

let appEl: HTMLElement | null = null;
let viewer: FileViewer | null = null;
const NARROW = "(max-width: 900px), (max-height: 500px) and (pointer: coarse)";
const SIDEBAR_KEY = "valet-ui.sidebar";
const sidebarCollapsed = (): boolean => {
  try {
    return localStorage.getItem(SIDEBAR_KEY) === "collapsed";
  } catch {
    return false;
  }
};
/** Moves the chat column to its new place when the sidebar pins or unpins. The layout changes at once and the
 * column slides there with a transform, so the animation costs no relayout of the conversation per frame. */
function slideColumn(app: HTMLElement, change: () => void): void {
  const column = app.querySelector<HTMLElement>(".main");
  const anchor = column?.querySelector<HTMLElement>(".composer");
  const was = anchor?.getBoundingClientRect().left;
  change();
  if (column == null || anchor == null || was === undefined) return;
  if (reducedMotion()) return;
  const dx = was - anchor.getBoundingClientRect().left;
  if (Math.abs(dx) < 1) return;
  column.animate([{ transform: `translateX(${dx}px)` }, { transform: "none" }], {
    duration: focusDuration(),
    easing: focusEasing(),
  });
}

/** Narrow screens open the drawer; wide ones pin/unpin the floating sidebar.
 * `no-peek` stops an unpin clicked from inside the sidebar re-showing it as a
 * hover peek while it slides out. */
const toggleNav = (): void => {
  if (appEl === null) return;
  if (window.matchMedia(NARROW).matches) {
    appEl.classList.toggle("nav-open");
    return;
  }
  const node = appEl;
  const collapsed = !node.classList.contains("collapsed");
  slideColumn(node, () => node.classList.toggle("collapsed", collapsed));
  if (collapsed) {
    node.classList.add("no-peek");
    setTimeout(() => node.classList.remove("no-peek"), 450);
  }
  try {
    localStorage.setItem(SIDEBAR_KEY, collapsed ? "collapsed" : "pinned");
  } catch {
    // private mode; the choice lasts until reload
  }
};
const closeNav = (): void => {
  appEl?.classList.remove("nav-open");
};

const SIDEBAR_W_KEY = "valet-ui.sidebar-width";
const SIDEBAR_W_DEFAULT = 232;
const SIDEBAR_W_MIN = 180;
const SIDEBAR_W_MAX = 420;
const clampSidebarWidth = (w: number): number =>
  Math.round(Math.min(SIDEBAR_W_MAX, Math.max(SIDEBAR_W_MIN, w)));
const savedSidebarWidth = (): number => {
  try {
    const n = Number(localStorage.getItem(SIDEBAR_W_KEY));
    return n ? clampSidebarWidth(n) : SIDEBAR_W_DEFAULT;
  } catch {
    return SIDEBAR_W_DEFAULT;
  }
};
/** Drag the sidebar's right edge to resize it (desktop only). The non-inherited
 * width custom property goes only on the three nodes whose own geometry uses it:
 * setting it on the app root invalidates the style of every message underneath it.
 * Arrow keys nudge it, double-click resets it. */
function bindSidebarResize(handle: HTMLElement, app: HTMLElement): void {
  let width = Number.NaN;
  let committed = 0;
  let transformDx = 0;
  const sidebar = app.querySelector<HTMLElement>(".sidebar");
  const main = app.querySelector<HTMLElement>(".main");
  const liveTargets = [sidebar, handle].filter((n): n is HTMLElement => n !== null);
  const apply = (w: number, deferMain = false): void => {
    const next = clampSidebarWidth(w);
    const changed = next !== width;
    width = next;
    const px = `${width}px`;
    if (changed || !deferMain) for (const target of liveTargets) target.style.setProperty("--sb-w", px);
    if (deferMain) {
      if (main !== null && changed) {
        const dx = (width - committed) / 2;
        const visibleDx = app.classList.contains("fv-open") ? Math.min(0, dx) : dx;
        if (visibleDx !== transformDx) {
          transformDx = visibleDx;
          main.style.transform = visibleDx === 0 ? "" : `translateX(${visibleDx}px)`;
        }
      }
    } else if (main !== null) {
      main.style.transform = "";
      transformDx = 0;
      main.style.setProperty("--sb-w", px);
      committed = width;
    }
    handle.setAttribute("aria-valuenow", String(width));
  };
  const save = (): void => {
    try {
      localStorage.setItem(SIDEBAR_W_KEY, String(width));
    } catch {
      // private mode; the width lasts until reload
    }
  };
  apply(savedSidebarWidth());

  handle.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    app.classList.add("resizing");
    // While dragging, the conversation keeps its laid-out width and only slides
    // with a transform; the width is committed once, on release. Raw pointermove
    // events can arrive faster than frames, so only the latest one is painted.
    let pendingX: number | null = null;
    let frame = 0;
    const flush = (): void => {
      frame = 0;
      if (pendingX === null) return;
      const x = pendingX;
      pendingX = null;
      apply(x, true);
    };
    const move = (ev: PointerEvent): void => {
      pendingX = ev.clientX;
      if (frame === 0) frame = requestAnimationFrame(flush);
    };
    const up = (): void => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", up);
      if (frame !== 0) cancelAnimationFrame(frame);
      frame = 0;
      if (pendingX !== null) apply(pendingX, true);
      pendingX = null;
      app.classList.remove("resizing");
      apply(width);
      save();
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", up);
  });
  handle.addEventListener("dblclick", () => {
    apply(SIDEBAR_W_DEFAULT);
    save();
  });
  handle.addEventListener("keydown", (e) => {
    const step = e.key === "ArrowLeft" ? -16 : e.key === "ArrowRight" ? 16 : 0;
    if (step === 0) return;
    e.preventDefault();
    apply(width + step);
    save();
  });
}

// `valet-ui.seen.<sessionId>` stores the last seen lastMessageAt so unread
// dots survive a reload.
const seenKey = (sessionId: string): string => `valet-ui.seen.${sessionId}`;

// Read through once per session: every render asks for every session, and localStorage is synchronous I/O.
const seen = new Map<string, number>();
window.addEventListener("storage", (ev) => {
  if (ev.key === null) seen.clear();
  else if (ev.key.startsWith(seenKey(""))) seen.delete(ev.key.slice(seenKey("").length));
});

function seenAt(sessionId: string): number {
  let at = seen.get(sessionId);
  if (at === undefined) {
    try {
      at = Number(localStorage.getItem(seenKey(sessionId)) ?? 0) || 0;
    } catch {
      at = 0;
    }
    seen.set(sessionId, at);
  }
  return at;
}

function noteSeen(sessionId: string, at: number): void {
  if (at <= 0 || at <= seenAt(sessionId)) return;
  seen.set(sessionId, at);
  try {
    localStorage.setItem(seenKey(sessionId), String(at));
  } catch {
    // private mode
  }
}

function unreadSessions(): Set<string> {
  const openId = app.view?.session.id ?? null;
  const out = new Set<string>();
  for (const s of app.sessions) {
    if (s.id !== openId && s.lastMessageAt !== null && s.lastMessageAt > seenAt(s.id)) {
      out.add(s.id);
    }
  }
  return out;
}

// Sessions with a pending structured question, input request, or permission approval.
const attention = new Set<string>();
const pendingInteractions = new Map<string, Map<string, boolean>>();

function syncAttention(id: string): void {
  const pending = pendingInteractions.get(id);
  if (pending !== undefined && pending.size > 0) attention.add(id);
  else attention.delete(id);
}

function noteInteraction(id: string, part: Part): void {
  const data = part.data;
  if (
    data.type !== "interaction-request" &&
    data.type !== "interaction-response" &&
    data.type !== "interaction-expired"
  )
    return;
  let pending = pendingInteractions.get(id);
  if (pending === undefined) {
    pending = new Map<string, boolean>();
    pendingInteractions.set(id, pending);
  }
  if (data.type === "interaction-request") pending.set(data.interactionId, data.request.delivery === "async");
  else pending.delete(data.interactionId);
  syncAttention(id);
}

const isInteractionPart = (part: Part): boolean =>
  part.data.type === "interaction-request" ||
  part.data.type === "interaction-response" ||
  part.data.type === "interaction-expired";

/** An answer in the timeline takes its request out of the composer straight away. */
function noteAnswer(view: SessionView, part: Part): void {
  if (part.data.type === "interaction-response" || part.data.type === "interaction-expired")
    dropInteraction(view, part.data.interactionId);
}

function setPendingInteractions(
  id: string,
  interactions: { id: string; status: string; delivery?: "async" }[],
): void {
  pendingInteractions.set(
    id,
    new Map(
      interactions
        .filter((interaction) => interaction.status === "pending")
        .map((interaction) => [interaction.id, interaction.delivery === "async"]),
    ),
  );
  syncAttention(id);
}

// Sessions with a run in flight, for every session, so the dot survives switching away.
const inFlight = new Set<string>();
// Sessions whose latest run ended cancelled, interrupted, or in error. A new run or a clean end clears it.
const failedKey = (sessionId: string): string => `valet-ui.failed.${sessionId}`;
const failedRuns = new Set<string>();
try {
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith("valet-ui.failed.")) failedRuns.add(key.slice("valet-ui.failed.".length));
  }
} catch {
  // private mode
}

function setFailed(id: string, failed: boolean): void {
  if (failed) failedRuns.add(id);
  else failedRuns.delete(id);
  try {
    if (failed) localStorage.setItem(failedKey(id), "1");
    else localStorage.removeItem(failedKey(id));
  } catch {
    // private mode
  }
}

function indicatorFor(s: Session): Indicator {
  const open = app.view?.session.id === s.id ? app.view : null;
  const pending = open?.messages.some((cm) =>
    cm.parts.some((p) => p.data.type === "tool-call" && p.data.status === "pending"),
  );
  return sessionIndicator(
    s,
    {
      attention: attention.has(s.id) || pending === true || (open?.interactions.length ?? 0) > 0,
      running: inFlight.has(s.id) || open?.activeRunId != null,
      failed: failedRuns.has(s.id),
    },
    Date.now(),
  );
}

/** What the sidebar and header derive from a session list. `app.sessions` is replaced, never edited in place, so each list is worked out once. */
const listInfo = (() => {
  const known = new WeakMap<Session[], { sig: string; suffixes: Map<string, number> }>();
  return (list: Session[]) => {
    let info = known.get(list);
    if (info === undefined) {
      info = {
        sig: JSON.stringify(
          list.map((s) => [s.id, s.title, s.status, s.parentSessionId, s.lastMessageAt, s.updatedAt]),
        ),
        suffixes: titleSuffixes(list),
      };
      known.set(list, info);
    }
    return info;
  };
})();

let lastSidebarSig = "";
let lastMinute = 0;
function sidebarSig(
  open: Session | undefined,
  unread: Set<string>,
  indicators: Map<string, Indicator>,
): string {
  return JSON.stringify([
    app.projectId,
    app.projects.map((p) => [p.id, p.name, p.workspaceDir]),
    open?.id,
    [...unread],
    [...indicators],
    listInfo(app.sessions).sig,
  ]);
}

function sidebarProps(
  open: Session | undefined,
  unread: Set<string>,
  indicators: Map<string, Indicator>,
): SidebarProps {
  return {
    projects: app.projects,
    projectId: app.projectId,
    sessions: app.sessions,
    openId: open?.id ?? null,
    unread,
    indicators,
    onProject: (id) => {
      closeNav();
      void switchProject(id);
    },
    onProjectsChanged: (select) => void refreshProjects(select),
    onSession: (id) => {
      closeNav();
      void openSession(id);
    },
    isPinned: (id) => {
      const session = app.sessions.find((s) => s.id === id);
      return session !== undefined && isPinned(session);
    },
    onPin: (id) => void pinSession(id),
    onRename: (id) => {
      const session = app.sessions.find((s) => s.id === id);
      if (session !== undefined) promptRename(session);
    },
    onFork: (id) => void forkFrom(id),
    onMove: (id, projectId) => void moveTo(id, projectId),
    onDelete: (id) => void deleteSession(id),
    onNew: () => {
      closeNav();
      newSession();
    },
    onLogout: () => {
      closeNav();
      void logout();
    },
    onCollapse: toggleNav,
    onSettings: () => {
      closeNav();
      const chat = app.chat;
      void import("./views/settings")
        .then(({ openSettings }) => {
          if (app.chat !== chat || !transportActive) return;
          openSettings({
            listCore: () => api.listCoreSettings(),
            listContributions: api.listContributions,
            getCore: api.getCoreSettings,
            patchCore: api.patchCoreSettings,
            listProjects: async () => (await api.listProjects()).map((p) => ({ id: p.id, name: p.name })),
            options: api.sourceOptions,
            view: api.sourceView,
            action: api.runAction,
            saveRuntime: api.saveRuntime,
            refreshRuntime: api.getContribution,
            listSecrets: api.listSecrets,
            putSecret: api.putSecret,
            listCatalog: async () => {
              app.providers = await api.listModels();
              scheduleRender();
              return app.providers;
            },
          });
        })
        .catch(() => toast("Couldn't open settings. Try reloading the page."));
    },
  };
}

let renderQueued = false;
let fullRender = false;
const streamedMessages = new Set<string>();

function scheduleRender(messageId?: string): void {
  if (messageId === undefined) fullRender = true;
  else streamedMessages.add(messageId);
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    if (!fullRender) {
      app.chat?.updateDeltas(app.view, streamedMessages);
      streamedMessages.clear();
      return;
    }
    fullRender = false;
    streamedMessages.clear();
    const open = app.view?.session;
    if (open !== undefined && open.lastMessageAt !== null) noteSeen(open.id, open.lastMessageAt);
    const unread = unreadSessions();
    const indicators = new Map(app.sessions.map((s) => [s.id, indicatorFor(s)]));
    const sig = sidebarSig(open, unread, indicators);
    const minute = Math.floor(Date.now() / 60_000);
    if (sig !== lastSidebarSig) {
      lastSidebarSig = sig;
      lastMinute = minute;
      renderSidebar(app.sidebar, sidebarProps(open, unread, indicators));
    } else if (minute !== lastMinute) {
      // Only the clock moved on: rewrite the relative times, leave the rows alone.
      lastMinute = minute;
      refreshTimes(app.sidebar, sidebarProps(open, unread, indicators));
    }
    const suffix = open === undefined ? undefined : listInfo(app.sessions).suffixes.get(open.id);
    const forked = open === undefined ? undefined : forkSource(app.sessions, open);
    const links =
      open === undefined
        ? undefined
        : {
            ...(open.parentSessionId === null
              ? {}
              : { parent: app.sessions.find((s) => s.id === open.parentSessionId) }),
            ...(forked === undefined ? {} : { forkedFrom: forked }),
            subs: childrenOf(app.sessions, open.id).map((session) => ({
              session,
              indicator: indicators.get(session.id) ?? ("done" as const),
            })),
          };
    app.chat?.update(
      app.view,
      app.providers,
      suffix,
      open === undefined ? selectedDraftModel() : undefined,
      links,
    );
    viewer?.setSession(app.view?.session.id ?? null);
  });
}

function syncTopics(): void {
  const topics = app.projectId === null ? [] : [`sessions:${app.projectId}`];
  for (const s of app.sessions) topics.push(`session:${s.id}`);
  app.socket.setTopics(topics);
}

let refetchTimer: ReturnType<typeof setTimeout> | undefined;
function refetchMessagesSoon(): void {
  if (refetchTimer !== undefined) return;
  refetchTimer = setTimeout(() => {
    refetchTimer = undefined;
    const view = app.view;
    if (view === null || view.loading) return;
    void refreshMessages(view, () => app.view === view).catch(() => {});
  }, 120);
}

async function refreshMessages(view: SessionView, current: () => boolean): Promise<void> {
  if (view.paging !== null) {
    await refreshTail(view, current);
  } else {
    const messages = await api.listMessages(view.session.id);
    if (!current()) return;
    replaceMessages(view, messages);
    scheduleRender();
  }
}

let stateTimer: ReturnType<typeof setTimeout> | undefined;
/** Re-reads the open session's queue depth, active run and usage from the agent. */
function refreshStateSoon(): void {
  if (stateTimer !== undefined) return;
  stateTimer = setTimeout(() => {
    stateTimer = undefined;
    const view = app.view;
    if (view === null) return;
    api
      .getSessionState(view.session.id)
      .then((state) => {
        if (app.view?.session.id !== view.session.id) return;
        applySessionState(view, state);
        setPendingInteractions(view.session.id, state.pendingInteractions);
        scheduleRender();
      })
      .catch(() => {});
  }, 150);
}

async function loadSessions(): Promise<void> {
  const project = app.projectId;
  if (project === null) return;
  const sessions = await api.listSessions(project);
  if (app.projectId !== project) return;
  app.sessions = sortSessions(sessions);
  syncTopics();
  for (const session of app.sessions.filter((s) => s.status === "running")) {
    api
      .getSessionState(session.id)
      .then((state) => {
        setPendingInteractions(session.id, state.pendingInteractions);
        scheduleRender();
      })
      .catch(() => {});
  }
}

const sessionKey = (projectId: string): string => `valet-ui.session.${projectId}`;

function rememberedSession(projectId: string | null): string | null {
  if (projectId === null) return null;
  try {
    return localStorage.getItem(sessionKey(projectId));
  } catch {
    return null;
  }
}

function sessionFromHash(): string | null {
  const m = /^#s=(.+)$/.exec(window.location.hash);
  if (m === null) return null;
  try {
    return decodeURIComponent(m[1] as string);
  } catch {
    return m[1] as string;
  }
}

function pickSession(preferHash: boolean): Session | undefined {
  const remembered = rememberedSession(app.projectId);
  const candidates = preferHash ? [sessionFromHash(), remembered] : [remembered];
  for (const id of candidates) {
    const hit = id === null ? undefined : app.sessions.find((s) => s.id === id);
    if (hit !== undefined) return hit;
  }
  return topLevel(app.sessions)[0];
}

const pages = createPageLoader(defaultStore(), api.getMessagePage);
/** A refetch that finds the chat this many pages ahead reloads from the newest page instead of filling the gap. */
const MAX_PAGE_GAP = 3;

function pagedView(session: Session, loaded: Loaded): SessionView {
  const view = newSessionView(session, loaded.messages);
  view.paging = pagingFor(loaded.page);
  return view;
}

/** The newest page, confirmed by the server, folded into what is already on screen when it is the same page. */
function mergeTail(shown: SessionView | undefined, fresh: Loaded, session: Session): SessionView {
  if (shown?.paging != null && shown.paging.tail === fresh.page) {
    replaceMessages(shown, fresh.messages);
    shown.session = session;
    return shown;
  }
  return pagedView(session, fresh);
}

/** The page whose fill is running, by chat and page; a newer fill of the same page replaces it. */
const filling = new Map<string, object>();

/** Pulls the pieces of long text and tool output a page was sent without, one round at a time, and stores the
 * page whole once it is complete. A 409 means the page changed under it, so the chat refetches instead. */
function fillPartial(view: SessionView, loaded: Loaded, tail: boolean): void {
  if (!hasPartial(loaded.messages)) return;
  const id = view.session.id;
  const key = `${id}:${loaded.page}`;
  const mine = {};
  filling.set(key, mine);
  const current = (): boolean => filling.get(key) === mine && app.view === view;
  void (async () => {
    try {
      for (let round = 1; current(); round++) {
        const res = await api.getMessageRound(id, loaded.page, round, loaded.etag);
        if (!current()) return;
        applyPieces(view, res.pieces);
        scheduleRender();
        if (res.done) {
          await pages.save(id, loaded, tail);
          return;
        }
      }
    } catch (e) {
      if (e instanceof api.ApiError && e.status === 409 && current()) refetchMessagesSoon();
    } finally {
      if (filling.get(key) === mine) filling.delete(key);
    }
  })();
}

/** Loads the next older page (cached copy first) once the reader gets near the top of what is loaded. */
async function loadOlder(): Promise<void> {
  const view = app.view;
  const paging = view?.paging;
  if (view == null || paging == null || paging.older === null || paging.loading) return;
  const page = paging.older;
  paging.loading = true;
  let applied = false;
  const apply = (loaded: Loaded): void => {
    if (app.view !== view || view.paging !== paging) return;
    replaceMessages(view, loaded.messages);
    if (!applied) {
      applied = true;
      paging.older = page > 0 ? page - 1 : null;
      paging.loading = false;
    }
    scheduleRender();
  };
  try {
    const loaded = await pages.load(view.session.id, page, apply);
    apply(loaded);
    if (app.view === view) fillPartial(view, loaded, false);
  } catch {
    if (!applied) {
      paging.loading = false;
      paging.failedAt = Date.now();
      scheduleRender();
    }
  }
}

/** Re-reads the newest page (a 304 when nothing changed) and any pages the chat grew past since it loaded. */
async function refreshTail(view: SessionView, current: () => boolean): Promise<void> {
  const id = view.session.id;
  const fresh = await pages.load(id, "tail");
  const paging = view.paging;
  if (!current() || paging === null) return;
  if (fresh.page - paging.tail > MAX_PAGE_GAP) {
    view.messages = [];
    view.paging = pagingFor(fresh.page);
  } else {
    for (let p = paging.tail; p < fresh.page; p++) {
      const loaded = await pages.load(id, p);
      if (!current()) return;
      replaceMessages(view, loaded.messages);
    }
    paging.tail = Math.max(paging.tail, fresh.page);
  }
  replaceMessages(view, fresh.messages);
  scheduleRender();
  fillPartial(view, fresh, true);
}

let openSeq = 0;
// Events for a session being opened arrive before its REST snapshot lands;
// they buffer here and replay through onEvent once the view exists.
const opening = new EventBuffer<{ name: string; data: unknown }>();
async function openSession(id: string): Promise<void> {
  const session = app.sessions.find((s) => s.id === id);
  if (session === undefined) return;
  const seq = ++openSeq;
  draftModel = undefined;
  opening.begin(id);
  // Move to the target chat right away; re-opening the chat already shown keeps its messages.
  if (app.view?.session.id !== id) app.view = newSessionView(session, [], true);
  try {
    localStorage.setItem(sessionKey(session.projectId), id);
  } catch {
    // private mode; selection simply isn't remembered
  }
  history.replaceState(null, "", `#s=${encodeURIComponent(id)}`);
  scheduleRender();
  const stillOpening = (): boolean => seq === openSeq && app.sessions.some((s) => s.id === id);
  const shownView = (): SessionView | undefined =>
    app.view?.session.id === id && !app.view.loading ? app.view : undefined;
  const fresh = await pages
    .load(id, "tail", (cached) => {
      if (!stillOpening() || app.view?.session.id !== id || !app.view.loading) return;
      app.view = pagedView(session, cached);
      scheduleRender();
    })
    .catch(() => undefined);
  if (!stillOpening()) return;
  const shown = shownView();
  // Paging failed: keep a cached paint, otherwise fall back to the whole-window fetch below.
  let view: SessionView | undefined =
    fresh === undefined ? (shown?.paging == null ? undefined : shown) : mergeTail(shown, fresh, session);
  const tail: Loaded | undefined = fresh;
  if (view === undefined) {
    const whole = await api.listMessages(id).catch(() => []);
    if (!stillOpening()) return;
    view = newSessionView(app.sessions.find((s) => s.id === id) ?? session, whole);
  }
  const messages = view.messages;
  app.view = view;
  if (tail !== undefined) fillPartial(view, tail, true);
  for (const ev of opening.end(id)) onEvent(`session:${id}`, ev.name, ev.data);
  noteSeen(id, Math.max(session.lastMessageAt ?? 0, ...messages.map((cm) => cm.message.createdAt)));
  scheduleRender();
  refreshStateSoon();

  const lastRunId = [...messages].reverse().find((cm) => cm.message.runId !== null)?.message.runId;
  if (lastRunId !== undefined && lastRunId !== null) {
    api
      .getRun(lastRunId)
      .then((run) => {
        if (app.view !== null && app.view.session.id === id) {
          applyRunInfo(app.view, run);
          scheduleRender();
        }
      })
      .catch(() => {});
  }
}

/** Reloads the project list after an add, edit, relocate or remove, then shows `select` (or a fallback). */
async function refreshProjects(select: string | null): Promise<void> {
  app.projects = await api.listProjects().catch(() => app.projects);
  app.chat?.setProjects(app.projects);
  const wanted =
    select ??
    (app.projects.some((p) => p.id === app.projectId) ? app.projectId : (app.projects[0]?.id ?? null));
  if (wanted === null) {
    app.projectId = null;
    app.sessions = [];
    app.view = null;
    scheduleRender();
  } else if (wanted !== app.projectId) await switchProject(wanted);
  else scheduleRender();
}

async function switchProject(id: string): Promise<void> {
  if (id === app.projectId) return;
  openSeq++;
  draftModel = undefined;
  app.projectId = id;
  app.view = null;
  try {
    localStorage.setItem("valet-ui.project", id);
  } catch {
    // private mode; selection simply isn't remembered
  }
  await loadSessions();
  const target = pickSession(false);
  if (target !== undefined) await openSession(target.id);
  else scheduleRender();
}

/** New session is a blank landing; the session is created on the first send. */
function newSession(): void {
  openSeq++;
  draftModel = undefined;
  app.view = null;
  history.replaceState(null, "", location.pathname + location.search);
  scheduleRender();
}

// The landing page's model pick; applied to the session when it is first created.
let draftModel: ModelRef | undefined;

function selectedDraftModel(): ModelRef | undefined {
  return (
    draftModel ??
    availableModel(uiPreferences().defaultModel, app.providers) ??
    firstAvailableModel(app.providers)
  );
}

let draftCreation: { seq: number; project: string; view: Promise<SessionView | null> } | undefined;

function createSessionForDraft(): Promise<SessionView | null> {
  const project = app.projectId;
  if (project === null) return Promise.resolve(null);
  const seq = openSeq;
  if (draftCreation?.seq === seq && draftCreation.project === project) return draftCreation.view;
  const view = api
    .createSession(project, selectedDraftModel())
    .then(
      async (session) => {
        if (app.projectId !== project || !transportActive) return null;
        app.sessions = upsertSession(app.sessions, session);
        syncTopics();
        if (seq !== openSeq) {
          scheduleRender();
          return null;
        }
        await openSession(session.id);
        return app.view?.session.id === session.id ? app.view : null;
      },
      (e: unknown) => {
        toast(e instanceof Error ? e.message : "Couldn't create session");
        return null;
      },
    )
    .finally(() => {
      if (draftCreation?.view === view) draftCreation = undefined;
    });
  draftCreation = { seq, project, view };
  return view;
}

async function forkFrom(id: string, messageId?: string): Promise<void> {
  const forked = await api.forkSession(id, messageId).catch((e: unknown) => {
    toast(e instanceof Error ? e.message : "Couldn't fork session");
    return undefined;
  });
  if (forked === undefined) return;
  app.sessions = upsertSession(app.sessions, forked);
  syncTopics();
  await openSession(forked.id);
}

async function moveTo(id: string, projectId: string): Promise<void> {
  const open = app.view?.session.id === id ? app.view : null;
  if (
    open !== null ? open.activeRunId !== null : app.sessions.find((s) => s.id === id)?.status === "running"
  ) {
    toast("Wait for the current reply to finish before moving");
    return;
  }
  const moved = await api.moveSession(id, projectId).catch((e: unknown) => {
    toast(e instanceof Error ? e.message : "Couldn't move session");
    return undefined;
  });
  if (moved === undefined) return;
  const name = app.projects.find((p) => p.id === projectId)?.name ?? "another project";
  app.sessions = orphanChildren(
    app.sessions.filter((s) => s.id !== id),
    id,
  );
  syncTopics();
  toast(`Moved to ${name}`);
  if (open === null) {
    scheduleRender();
    return;
  }
  // Follow the moved chat to its new project.
  app.view = null;
  try {
    localStorage.setItem(sessionKey(projectId), moved.id);
  } catch {
    // private mode; the new project opens on its latest session instead
  }
  await switchProject(projectId);
}

function compactOpen(): void {
  const view = app.view;
  if (view === null) return;
  if (view.activeRunId !== null) {
    toast("Wait for the current reply to finish before compacting");
    return;
  }
  const instructions = window.prompt("Instructions for compacting (optional)", "");
  if (instructions === null) return;
  api
    .compactSession(view.session.id, instructions.trim())
    .catch((e: unknown) => toast(e instanceof Error ? e.message : "Couldn't compact session"));
}

async function renameSession(id: string, title: string): Promise<void> {
  const session = await api.updateSession(id, { title }).catch((e: unknown) => {
    toast(e instanceof Error ? e.message : "Couldn't rename session");
    return undefined;
  });
  if (session === undefined) return;
  app.sessions = upsertSession(app.sessions, session);
  if (app.view?.session.id === id) app.view.session = session;
  scheduleRender();
}

async function pinSession(id: string): Promise<void> {
  const current = app.sessions.find((s) => s.id === id);
  if (current === undefined) return;
  const session = await api.setSessionPinned(current, !isPinned(current)).catch((e: unknown) => {
    toast(e instanceof Error ? e.message : "Couldn't pin session");
    return undefined;
  });
  if (session === undefined) return;
  app.sessions = upsertSession(app.sessions, session);
  if (app.view?.session.id === id) app.view.session = session;
  scheduleRender();
}

async function deleteSession(id: string): Promise<void> {
  if (!window.confirm("Delete this session and its messages? This can't be undone.")) return;
  const deleted = await api.deleteSession(id).then(
    () => true,
    (e: unknown) => {
      toast(e instanceof Error ? e.message : "Couldn't delete session");
      return false;
    },
  );
  if (!deleted) return;
  void pages.drop(id);
  app.sessions = orphanChildren(
    app.sessions.filter((s) => s.id !== id),
    id,
  );
  syncTopics();
  if (app.view?.session.id !== id) {
    scheduleRender();
    return;
  }
  app.view = null;
  const next = pickSession(false);
  if (next !== undefined) await openSession(next.id);
  else scheduleRender();
}

function promptRename(session: Session): void {
  const title = window.prompt("Rename session", session.title ?? "")?.trim();
  if (title) void renameSession(session.id, title);
}

function onEvent(topic: string, name: string, data: unknown): void {
  const sep = topic.indexOf(":");
  const id = topic.slice(sep + 1);

  if (topic.startsWith("sessions:")) {
    const payload = data as { session: Session };
    if (name === "session.create" || name === "session.update") {
      app.sessions = upsertSession(app.sessions, payload.session);
      if (name === "session.create") syncTopics();
      if (app.view?.session.id === payload.session.id) app.view.session = payload.session;
    } else if (name === "session.move") {
      const { removedSessionIds = [], sessions = [] } = data as {
        removedSessionIds?: string[];
        sessions?: Session[];
      };
      const removed = new Set(removedSessionIds);
      for (const session of sessions) {
        if (session.projectId !== app.projectId) removed.add(session.id);
      }
      app.sessions = app.sessions.filter((session) => !removed.has(session.id));
      if (app.view && removed.has(app.view.session.id)) app.view = null;
      for (const session of sessions) {
        if (removed.has(session.id)) continue;
        app.sessions = upsertSession(app.sessions, session);
        if (app.view?.session.id === session.id) app.view.session = session;
      }
      syncTopics();
    } else if (name === "session.delete") {
      void pages.drop(payload.session.id);
      app.sessions = orphanChildren(
        app.sessions.filter((s) => s.id !== payload.session.id),
        payload.session.id,
      );
      syncTopics();
      if (app.view?.session.id === payload.session.id) app.view = null;
      setFailed(payload.session.id, false);
      pendingInteractions.delete(payload.session.id);
      attention.delete(payload.session.id);
    }
    scheduleRender();
    return;
  }

  if (!topic.startsWith("session:")) return;
  if (opening.push(id, { name, data })) return;
  if (app.view?.session.id === id && name !== "message.delta" && name !== "run.status") stateRevision++;
  if (name === "message.create") {
    for (const part of (data as { parts?: Part[] }).parts ?? []) noteInteraction(id, part);
  } else if (name === "part.update") {
    noteInteraction(id, (data as { part: Part }).part);
  } else if (name === "run.end") {
    const pending = pendingInteractions.get(id);
    for (const [interactionId, survives] of pending ?? []) {
      if (!survives) pending?.delete(interactionId);
    }
    syncAttention(id);
  }
  if (name === "run.start") {
    inFlight.add(id);
    setFailed(id, false);
  } else if (name === "run.end") {
    inFlight.delete(id);
    const status = (data as { run: Run }).run.status;
    setFailed(id, status === "error" || status === "cancelled" || status === "interrupted");
  }
  const view = app.view;
  if (view !== null && view.session.id === id) {
    switch (name) {
      case "message.create": {
        const p = data as { message: Message; parts: Part[] };
        applyMessageCreate(view, p.message, p.parts);
        noteSeen(id, p.message.createdAt);
        for (const part of p.parts) noteAnswer(view, part);
        if (p.message.role === "user" || p.parts.some(isInteractionPart)) refreshStateSoon();
        break;
      }
      case "message.delta": {
        const delta = data as MessageDelta;
        const { refetch, appendedRunId } = applyDelta(view, delta);
        if (refetch) refetchMessagesSoon();
        if (appendedRunId !== null && appendedRunId === view.activeRunId) pulseThemeEffect();
        scheduleRender(delta.messageId);
        return;
      }
      case "part.update": {
        const p = data as { messageId: string; part: Part };
        noteAnswer(view, p.part);
        if (isInteractionPart(p.part)) refreshStateSoon();
        if (!applyPartUpdate(view, p.messageId, p.part)) refetchMessagesSoon();
        break;
      }
      case "message.complete":
        applyMessageComplete(view, (data as { message: Message }).message);
        refetchMessagesSoon();
        break;
      case "run.start":
        applyRunStart(view, (data as { run: Run }).run);
        refreshStateSoon();
        break;
      case "run.update":
        applyRunUpdate(view, (data as { run: Run }).run);
        break;
      case "run.end":
        applyRunEnd(view, (data as { run: Run }).run);
        refetchMessagesSoon();
        refreshStateSoon();
        break;
      case "run.status": {
        const p = data as RunStatus;
        applyRunStatus(view, p.runId, p.status);
        return;
      }
      default:
        return;
    }
  } else if (name === "message.create") {
    const s = app.sessions.find((x) => x.id === id);
    if (s !== undefined) {
      const msg = (data as { message: Message }).message;
      app.sessions = upsertSession(app.sessions, {
        ...s,
        lastMessageAt: msg.createdAt,
        // the sidebar shows model replies only, so user messages don't move it
        ...(msg.role === "assistant" ? { lastResponseAt: msg.createdAt } : {}),
      });
    }
  } else {
    return;
  }
  scheduleRender();
}

function onGap(_topic: string): void {
  loadPartTypes();
  restartUpdates();
}

function loadPartTypes(): void {
  api.listPartTypes().then(
    (types) => app.chat?.setPartTypes(types),
    () => {},
  );
}

let transportActive = false;
let socketStarted = false;
let socketLive = false;
let transportRevision = 0;
let stateRevision = 0;
let pollTimer: ReturnType<typeof setTimeout> | undefined;
const lastPolledRun = new WeakMap<SessionView, string>();

async function refreshHttp(revision: number): Promise<void> {
  const project = app.projectId;
  if (project === null) return;
  const list = app.sessions;
  const view = app.view;
  const liveRevision = stateRevision;
  const current = (): boolean =>
    transportActive && transportRevision === revision && app.projectId === project;
  const currentView = (): boolean => current() && app.view === view;
  const currentState = (): boolean => currentView() && stateRevision === liveRevision;

  const listRefresh = api.listSessions(project).then(
    (sessions) => {
      if (!current()) return;
      if (!app.socket.open) app.chat?.setConnection(true);
      // A local mutation or a socket event arrived while the request was in flight.
      if (app.sessions !== list) return;
      app.sessions = sortSessions(sessions);
      for (const session of app.sessions) {
        if (session.status !== "running") inFlight.delete(session.id);
        if (session.id === app.view?.session.id) continue;
        if (session.status === "running" || attention.has(session.id)) {
          void api
            .getSessionState(session.id)
            .then((state) => {
              if (!current() || app.socket.open) return;
              setPendingInteractions(session.id, state.pendingInteractions);
              scheduleRender();
            })
            .catch(() => {});
        }
      }
      if (app.view !== null) {
        const open = sessions.find((session) => session.id === app.view?.session.id);
        if (open !== undefined) app.view.session = open;
        else if (app.view === view && !app.view.loading) newSession();
      }
      syncTopics();
      scheduleRender();
    },
    () => {
      if (current() && !app.socket.open) app.chat?.setConnection(false);
    },
  );

  if (view === null || view.loading) {
    await listRefresh;
    return;
  }
  const stateRefresh = api.getSessionState(view.session.id).then((state) => {
    if (!currentState()) return;
    applySessionState(view, state, true);
    setPendingInteractions(view.session.id, state.pendingInteractions);
    scheduleRender();
  });
  const messagesRefresh = refreshMessages(view, currentView);
  await Promise.allSettled([listRefresh, stateRefresh, messagesRefresh]);
  if (!currentState()) return;

  const latest = view.messages.findLast((cm) => cm.message.runId !== null)?.message.runId;
  const runId = view.activeRunId ?? latest;
  if (runId == null || (view.activeRunId === null && lastPolledRun.get(view) === runId)) return;
  const run = await api.getRun(runId).catch(() => undefined);
  if (run === undefined || !currentState()) return;
  applyRunUpdate(view, run);
  if (run.endedAt !== null) {
    lastPolledRun.set(view, run.id);
    setFailed(
      run.sessionId,
      run.status === "error" || run.status === "cancelled" || run.status === "interrupted",
    );
  }
  scheduleRender();
}

function restartUpdates(): void {
  const revision = ++transportRevision;
  clearTimeout(pollTimer);
  if (!transportActive) return;
  const sync = async (): Promise<void> => {
    try {
      await refreshHttp(revision);
    } catch {
      // A failed snapshot is retried by the next poll or socket update.
    } finally {
      if (transportRevision === revision && !app.socket.isLive()) {
        const busy = app.view?.activeRunId != null || (app.view?.queued ?? 0) > 0;
        pollTimer = setTimeout(() => void sync(), busy ? 1_000 : 2_500);
      }
    }
  };
  void sync();
}

function syncTransport(): void {
  const enabled = transportActive && uiPreferences().webSockets && typeof WebSocket !== "undefined";
  if (socketStarted !== enabled) {
    socketStarted = enabled;
    if (enabled) app.socket.start();
    else {
      socketLive = false;
      app.socket.close();
    }
  }
  restartUpdates();
}

preferencesChanged.addEventListener("change", () => {
  if (transportActive && socketStarted !== (uiPreferences().webSockets && typeof WebSocket !== "undefined")) {
    syncTransport();
  }
  scheduleRender();
});

function showLogin(): void {
  transportActive = false;
  openSeq++;
  syncTransport();
  void pages.clear();
  renderAuth(root, { needsSetup: false, authenticated: false }, async ({ password }) => {
    await api.login(password);
    await startApp();
  });
}

async function logout(): Promise<void> {
  await api.logout().catch(() => {});
  showLogin();
}

async function startApp(projects?: Project[]): Promise<void> {
  app.view = null;
  draftModel = undefined;
  app.sessions = [];
  app.projects = [];
  app.providers = [];
  app.projectId = null;

  const chatRoot = el("div", { class: "chat-root" });
  app.chat = createChat(chatRoot, {
    onSend: async (parts, clientMessageId) => {
      const view = app.view ?? (await createSessionForDraft());
      if (view === null || app.view !== view) return false;
      if (view.loading) {
        app.chat?.setSendError("Still loading this session");
        return false;
      }
      try {
        const cm = await api.sendMessage(view.session.id, parts, clientMessageId);
        if (app.view?.session.id === view.session.id) {
          applyMessageCreate(view, cm.message, cm.parts);
          scheduleRender();
          refreshStateSoon();
        }
        app.chat?.setSendError(null);
        return true;
      } catch (e) {
        if (api.isCommandHandled(e)) {
          // the command ran server-side; it counts as sent, so the composer clears and no error shows
          app.chat?.setSendError(null);
          return true;
        }
        const message = e instanceof Error ? e.message : "Couldn't send message";
        app.chat?.setSendError(message);
        toast(message);
        return false;
      }
    },
    onRespond: async (interactionId, response) => {
      const view = app.view;
      if (view === null) return false;
      try {
        await api.respondToInteraction(view.session.id, interactionId, response);
        dropInteraction(view, interactionId);
        if (app.view === view) scheduleRender();
        app.chat?.setSendError(null);
        return true;
      } catch (e) {
        toast(e instanceof Error ? e.message : "Couldn't send the answer");
        return false;
      } finally {
        refreshStateSoon();
      }
    },
    onUpload: api.uploadBlob,
    onRename: () => {
      const session = app.view?.session;
      if (session !== undefined) promptRename(session);
    },
    onDelete: () => {
      if (app.view !== null) void deleteSession(app.view.session.id);
    },
    onFork: (messageId) => {
      if (app.view !== null) void forkFrom(app.view.session.id, messageId);
    },
    onMove: (projectId) => {
      if (app.view !== null) void moveTo(app.view.session.id, projectId);
    },
    onCompact: compactOpen,
    onStop: () => {
      const sessionId = app.view?.session.id;
      if (sessionId == null) return;
      api
        .cancelAgent(sessionId)
        .catch((e: unknown) => toast(e instanceof Error ? e.message : "Couldn't stop reply"));
    },
    onModel: (sel) => {
      const view = app.view;
      if (view === null) {
        draftModel = sel;
        scheduleRender();
        return;
      }
      if (view.activeRunId !== null) toast("Model change applies from the next message");
      api
        .setSessionModel(view.session, sel)
        .then((session) => {
          if (app.view?.session.id === session.id) app.view.session = session;
          app.sessions = upsertSession(app.sessions, session);
          scheduleRender();
        })
        .catch((e: unknown) => {
          toast(e instanceof Error ? e.message : "Couldn't change model");
          // Re-render shows the persisted model again.
          scheduleRender();
        });
    },
    onToggleNav: toggleNav,
    onOpenSession: (id) => void openSession(id),
    onLoadOlder: () => void loadOlder(),
    onOpenFile: async (ref) => {
      const sessionId = app.view?.session.id;
      return sessionId === undefined ? true : (viewer?.open({ sessionId, ...ref }) ?? true);
    },
    onOpenStream: (ref) => {
      const sessionId = app.view?.session.id;
      if (sessionId === undefined) return;
      void viewer?.open({ kind: "stream", stream: ref, sessionId, path: vncUrl(ref) });
    },
    onOpenImages: (items, index, source) => {
      const sessionId = app.view?.session.id;
      const item = items[index];
      if (sessionId === undefined || item === undefined) return;
      void viewer?.open({ sessionId, path: item.name, gallery: { items, index, source } });
    },
    onOpenAttachment: (file) => {
      const sessionId = app.view?.session.id;
      if (sessionId === undefined) return;
      void viewer?.open({ kind: "blob", sessionId, blob: file });
    },
  });

  const backdrop = el("div", { class: "nav-backdrop" });
  backdrop.addEventListener("click", closeNav);
  const resizer = el("div", {
    class: "sidebar-resizer",
    role: "separator",
    "aria-orientation": "vertical",
    "aria-label": "Resize sidebar",
    "aria-valuemin": String(SIDEBAR_W_MIN),
    "aria-valuemax": String(SIDEBAR_W_MAX),
    tabindex: "0",
    title: "Drag to resize · double-click to reset",
  });
  appEl = el(
    "div",
    { class: `app${sidebarCollapsed() ? " collapsed" : ""}` },
    el("div", { class: "sidebar-edge" }),
    app.sidebar,
    resizer,
    chatRoot,
    backdrop,
  );
  bindSidebarResize(resizer, appEl);
  const shell = appEl;
  viewer = createFileViewer(shell, (open) =>
    slideColumn(shell, () => shell.classList.toggle("fv-open", open)),
  );
  shell.append(...viewer.nodes);
  root.replaceChildren(appEl);

  app.socket.onEvent = onEvent;
  app.socket.onGap = onGap;
  app.socket.onDenied = (_topic, message) => toast(`Live updates unavailable: ${message}`);
  app.socket.onState = (open) => {
    if (socketLive === open) return;
    socketLive = open;
    if (open) app.chat?.setConnection(true);
    restartUpdates();
  };
  app.socket.onUnauthorized = showLogin;
  transportActive = true;
  syncTransport();

  app.projects = projects ?? (await api.listProjects());
  app.chat.setConnection(true);
  app.chat.setProjects(app.projects);
  const models = api.listModels().catch(() => []);
  loadPartTypes();
  const remembered = (() => {
    try {
      return localStorage.getItem("valet-ui.project");
    } catch {
      return null;
    }
  })();
  app.projectId = app.projects.find((p) => p.id === remembered)?.id ?? app.projects[0]?.id ?? null;
  const [providers] = await Promise.all([models, loadSessions()]);
  app.providers = providers;
  const target = pickSession(true);
  if (target !== undefined) await openSession(target.id);
  else scheduleRender();
}

api.hooks.onUnauthorized = showLogin;

window.addEventListener("hashchange", () => {
  const id = sessionFromHash();
  if (id !== null && id !== app.view?.session.id) void openSession(id);
});

async function boot(): Promise<void> {
  syncCustom();
  let status: api.AuthStatus | null = null;
  try {
    status = await api.authStatus();
  } catch {
    status = null;
  }

  if (status?.needsSetup === true) {
    renderAuth(root, status, async ({ token, password }) => {
      await api.setup(token, password);
      await startApp();
    });
    return;
  }

  // A still-valid cookie skips the login screen entirely.
  let projects: Project[];
  try {
    projects = await api.listProjects();
  } catch (e) {
    if (e instanceof api.ApiError && e.status === 401) {
      renderAuth(root, status ?? { needsSetup: false, authenticated: false }, async ({ password }) => {
        await api.login(password);
        await startApp();
      });
    } else {
      fatal("Can't reach valet. Check that the server is running and reload.");
    }
    return;
  }
  await startApp(projects).catch(() => fatal("Couldn't load valet. Try reloading the page."));
}

void boot();

// Idle sessions drift to grey after STALE_MS with no events to trigger a render.
setInterval(scheduleRender, 60_000);
