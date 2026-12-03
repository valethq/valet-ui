import { createHash } from "node:crypto";
import { join } from "node:path";
import { BUNDLED_FONTS } from "./app/bundled-fonts";
import { type Asset, asset, serveAsset } from "./compress";
import { PDF_ASSET_ROOT } from "./file-types";
import { type ChunkConfig, chunkConfig } from "./paging";
import { indexHtml, bootScript } from "./page";
import { isPagePath, pageResponse } from "./pages";
import { pdfAssets } from "./pdf-assets";
import { isProxied, openUpstream, proxyRequest, sameOrigin, type WsData, wsHandlers } from "./proxy";
import { probeVnc, type VncWsData, vncWsData, vncWsHandlers } from "./stream";
import { loadThemes, type ThemeLibrary } from "./theme-library";
import { vncFromPath, vncFromQuery } from "./vnc";

export interface UiConfig extends Partial<ChunkConfig> {
  host?: string;
  port?: number;
  coreUrl?: string;
}

export interface UiServer {
  readonly url: string;
  readonly port: number;
  stop(): void;
}

export type StreamAuthorizer = (req: Request) => boolean | Promise<boolean>;

export interface UiServerOptions extends UiConfig {
  /** SPA entrypoint; defaults to src/app/main.ts next to this file. */
  entrypoint?: string;
  /** Plugin data directory. Without one the shipped catalog is read directly. */
  dataDir?: string;
  themes?: ThemeLibrary;
  /** Live streams fail closed when this is absent or denies the request. */
  authorizeStream?: StreamAuthorizer;
}

const ANTHROPIC_FONT_SOURCE =
  "https://raw.githubusercontent.com/matthieuhuguet/anthropic-fonts/4fdbcccccc3643e79ed16a54c4a25a8ef2d3db50/woff2-original/";
const AERO_WALLPAPER = "https://frutigeraeroarchive.org/images/introduction/asadal.jpg";

const DEFAULT_HOST = "127.0.0.1";
const DEFAULT_PORT = 7418;
const DEFAULT_CORE_URL = "http://127.0.0.1:7417";

type SocketData = WsData | VncWsData;
const controlSocket = (ws: Bun.ServerWebSocket<SocketData>) => ws as unknown as Bun.ServerWebSocket<WsData>;
const streamSocket = (ws: Bun.ServerWebSocket<SocketData>) => ws as unknown as Bun.ServerWebSocket<VncWsData>;

const socketHandlers: Bun.WebSocketHandler<SocketData> = {
  open(ws) {
    if (ws.data.kind === "vnc") return vncWsHandlers.open?.(streamSocket(ws));
    return wsHandlers.open?.(controlSocket(ws));
  },
  message(ws, frame) {
    if (ws.data.kind === "vnc") return vncWsHandlers.message?.(streamSocket(ws), frame);
    return wsHandlers.message?.(controlSocket(ws), frame);
  },
  drain(ws) {
    if (ws.data.kind === "vnc") return vncWsHandlers.drain?.(streamSocket(ws));
  },
  close(ws, code, reason) {
    if (ws.data.kind === "vnc") return vncWsHandlers.close?.(streamSocket(ws), code, reason);
    return wsHandlers.close?.(controlSocket(ws), code, reason);
  },
};

function csp(): string {
  const scriptHash = createHash("sha256").update(bootScript).digest("base64");
  return [
    "default-src 'none'",
    `script-src 'self' 'sha256-${scriptHash}'`,
    "style-src 'unsafe-inline'",
    `font-src 'self' ${ANTHROPIC_FONT_SOURCE}`,
    "connect-src 'self'",
    "worker-src 'self'",
    `img-src 'self' blob: data: ${AERO_WALLPAPER}`,
    "media-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
}

/** Serves the SPA on its own port (11.5) and relays its API and websocket traffic to core. */
export async function startUiServer(opts: UiServerOptions = {}): Promise<UiServer> {
  const host = opts.host ?? DEFAULT_HOST;
  const port = opts.port ?? DEFAULT_PORT;
  const coreUrl = (opts.coreUrl ?? DEFAULT_CORE_URL).replace(/\/+$/, "");
  const chunk = chunkConfig(opts);
  const entrypoint = opts.entrypoint ?? join(import.meta.dir, "app", "main.ts");

  let themes = opts.themes?.themes ?? (await loadThemes(opts.dataDir));
  const build = await Bun.build({
    entrypoints: [entrypoint],
    target: "browser",
    minify: true,
    splitting: true,
    metafile: true,
    naming: { entry: "app.js", chunk: "assets/[name]-[hash].[ext]" },
  });
  if (!build.success) {
    throw new Error(`valet-ui bundle failed: ${build.logs.map((l) => l.message).join("; ")}`);
  }
  const scripts = new Map<string, Asset>();
  await Promise.all(
    build.outputs.map(async (output) => {
      scripts.set(
        output.path.replace(/^\./, ""),
        asset("text/javascript; charset=utf-8", await output.text()),
      );
    }),
  );
  if (!scripts.has("/app.js")) throw new Error("valet-ui bundle produced no entrypoint");

  const fonts = new Map<string, ArrayBuffer>();
  for (const f of BUNDLED_FONTS)
    fonts.set(
      `/fonts/${f.id}.woff2`,
      await Bun.file(join(import.meta.dir, "app", "fonts", `${f.id}.woff2`)).arrayBuffer(),
    );
  const preload = build.metafile?.outputs["./app.js"]?.imports
    .filter(({ kind }) => kind === "import-statement")
    .map(({ path }) => path.replace(/^\./, ""))
    .filter((path) => scripts.has(path));
  let htmlAsset = asset("text/html; charset=utf-8", indexHtml(themes, preload));
  const headers = { "content-security-policy": csp() };
  const servePdfAsset = pdfAssets();

  const authorizeStream = async (req: Request): Promise<boolean> => {
    try {
      return opts.authorizeStream !== undefined && (await opts.authorizeStream(req));
    } catch {
      return false;
    }
  };

  const server = Bun.serve<SocketData>({
    hostname: host,
    port,
    websocket: socketHandlers,
    async fetch(req, srv) {
      const url = new URL(req.url);
      const path = url.pathname;
      const routedStream = vncFromPath(path);
      if (routedStream !== undefined || path === "/stream/vnc" || path === "/stream/vnc/probe") {
        if (req.method !== "GET") return new Response("not found", { status: 404 });
        if (!sameOrigin(req)) return Response.json({ error: "origin not allowed" }, { status: 403 });
        if (!(await authorizeStream(req)))
          return Response.json({ error: "stream access denied" }, { status: 403 });
        const probe = routedStream?.probe ?? path === "/stream/vnc/probe";
        const target = routedStream?.target ?? vncFromQuery(url.searchParams);
        if (target === undefined) return Response.json({ error: "invalid VNC target" }, { status: 400 });
        if (probe) return Response.json(await probeVnc(target), { headers: { "cache-control": "no-store" } });
        const upgraded = srv.upgrade(req, { data: vncWsData(target) });
        return upgraded ? undefined : Response.json({ error: "websocket upgrade required" }, { status: 400 });
      }
      if (isProxied(path)) {
        if (!sameOrigin(req)) return Response.json({ error: "origin not allowed" }, { status: 403 });
        if (path !== "/ws") return proxyRequest(req, coreUrl);
        const upgraded = srv.upgrade(req, { data: openUpstream(req, coreUrl) });
        return upgraded ? undefined : Response.json({ error: "websocket upgrade required" }, { status: 400 });
      }
      if (req.method !== "GET") return new Response("not found", { status: 404 });
      if (isPagePath(path)) {
        if (!sameOrigin(req)) return Response.json({ error: "origin not allowed" }, { status: 403 });
        return pageResponse(req, coreUrl, chunk);
      }
      if (path === "/") {
        if (opts.themes !== undefined && opts.themes.themes !== themes) {
          themes = opts.themes.themes;
          htmlAsset = asset("text/html; charset=utf-8", indexHtml(themes, preload));
        }
        return serveAsset(req, htmlAsset, headers);
      }
      const script = scripts.get(path);
      if (script !== undefined) {
        return serveAsset(
          req,
          script,
          path === "/app.js"
            ? headers
            : { ...headers, "cache-control": "public, max-age=31536000, immutable" },
        );
      }
      if (path.startsWith(PDF_ASSET_ROOT)) {
        const resource = await servePdfAsset(req, path.slice(PDF_ASSET_ROOT.length));
        if (resource !== undefined) return resource;
      }
      const font = fonts.get(path);
      if (font !== undefined) {
        return new Response(font, {
          headers: { "content-type": "font/woff2", "cache-control": "public, max-age=86400", ...headers },
        });
      }
      return new Response("not found", { status: 404, headers });
    },
  });

  return {
    url: `http://${host}:${server.port ?? port}`,
    get port() {
      return server.port ?? -1;
    },
    stop() {
      server.stop(true);
    },
  };
}
