import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { BUNDLED_FONTS } from "../src/app/bundled-fonts";
import { startUiServer, type UiServer } from "../src/server";

describe("ui server", () => {
  let server: UiServer;
  let base: string;

  beforeAll(async () => {
    server = await startUiServer({ port: 0 });
    base = server.url;
  });
  afterAll(() => server.stop());

  test("serves index html at /", async () => {
    const res = await fetch(`${base}/`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    const html = await res.text();
    expect(html).not.toContain("7417");
    expect(html).toContain('src="/app.js"');
  });

  test("serves the SPA bundle at /app.js", async () => {
    const res = await fetch(`${base}/app.js`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("javascript");
    expect((await res.text()).length).toBeGreaterThan(0);
  });

  test("preloads shared code and serves on-demand modules as immutable assets", async () => {
    const html = await (await fetch(`${base}/`)).text();
    const app = await (await fetch(`${base}/app.js`)).text();
    const preloads = [...html.matchAll(/rel="modulepreload" href="([^"]+)"/g)].map((match) => match[1]);
    expect(preloads.length).toBeGreaterThan(0);

    for (const feature of ["docx-preview", "rfb", "settings", "sim"]) {
      const path = app.match(new RegExp(`/assets/${feature}-[a-z0-9]+\\.js`))?.[0];
      expect(path).toBeDefined();
      expect(preloads).not.toContain(path);
      const res = await fetch(`${base}${path}`);
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toContain("javascript");
      expect(res.headers.get("cache-control")).toContain("immutable");
    }
    for (const path of preloads) expect((await fetch(`${base}${path}`)).status).toBe(200);
  });

  test("serves the PDF library, worker and decoding resources from its own origin", async () => {
    const [html, library, worker, wasm, denied] = await Promise.all(
      [
        "/",
        "/pdfjs/build/pdf.min.mjs",
        "/pdfjs/build/pdf.worker.min.mjs",
        "/pdfjs/wasm/openjpeg.wasm",
        "/pdfjs/package.json",
      ].map((path) => fetch(`${base}${path}`)),
    );
    expect(html?.headers.get("content-security-policy")).toContain("worker-src 'self'");
    for (const script of [library, worker]) {
      expect(script?.status).toBe(200);
      expect(script?.headers.get("content-type")).toContain("javascript");
      expect((await script?.text())?.length).toBeGreaterThan(0);
    }
    expect(wasm?.headers.get("content-type")).toBe("application/wasm");
    expect(denied?.status).toBe(404);
  });

  test("serves the bundled font and allows it in the CSP", async () => {
    const res = await fetch(`${base}/fonts/public-sans.woff2`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("font/woff2");
    expect((await res.arrayBuffer()).byteLength).toBeGreaterThan(10_000);
    expect(res.headers.get("content-security-policy")).toContain("font-src 'self'");
  });

  test("serves every bundled font", async () => {
    for (const f of BUNDLED_FONTS) {
      const res = await fetch(`${base}/fonts/${f.id}.woff2`);
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toBe("font/woff2");
    }
    expect((await fetch(`${base}/fonts/nope.woff2`)).status).toBe(404);
  });

  test("CSP permits cross-origin fonts from the pinned Anthropic font directory", async () => {
    const res = await fetch(`${base}/`);
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("connect-src 'self';");
    expect(csp).toMatch(
      /font-src 'self' https:\/\/raw\.githubusercontent\.com\/matthieuhuguet\/anthropic-fonts\/[a-f0-9]{40}\/woff2-original\/;/,
    );
    expect(csp).toMatch(/script-src 'self' 'sha256-[^']+'/);
    expect(csp).toContain(
      "img-src 'self' blob: data: https://frutigeraeroarchive.org/images/introduction/asadal.jpg;",
    );
  });

  test("404s everywhere else and on non-GET", async () => {
    expect((await fetch(`${base}/nope`)).status).toBe(404);
    expect((await fetch(`${base}/app.js/extra`)).status).toBe(404);
    expect((await fetch(`${base}/`, { method: "POST" })).status).toBe(404);
  });
});

describe("ui server config", () => {
  let server: UiServer;
  afterAll(() => server?.stop());

  test("port is honoured", async () => {
    server = await startUiServer({ port: 0, coreUrl: "http://127.0.0.1:9999/" });
    expect(server.port).toBeGreaterThan(0);
  });
});
