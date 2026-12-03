import { MAX_RAW_FILE_BYTES } from "../../file-types";
import { readFileBytes } from "../api";
import { el } from "../dom";

const FRAME = `<!doctype html>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<style>
  html { color-scheme: light; }
  body { margin: 0; }
  body .docx-wrapper {
    box-sizing: border-box;
    min-height: 100vh;
    background: #e8e8e8;
    padding: 12px;
    gap: 12px;
  }
  body .docx-wrapper > section.docx {
    max-width: 100%;
    margin: 0;
    padding: clamp(16px, 7vw, 72px) !important;
    overflow-x: auto;
    overflow-wrap: anywhere;
    box-shadow: 0 1px 4px #0002;
  }
  section.docx > :is(header, footer) { margin-block: 0 !important; min-height: 0 !important; }
  section.docx > header { padding-bottom: 12px; }
  section.docx > footer { padding-top: 12px; }
  section.docx div:has(> img), section.docx img { max-width: 100%; }
  section.docx img { object-fit: contain; }
  .docx-wrapper section.docx a[href] { text-decoration: underline; }
</style>
<body></body>`;

async function renderDocx(blob: Blob, name: string, close: () => void): Promise<HTMLIFrameElement> {
  const { renderAsync } = await import("docx-preview");
  const content = el("div");
  await renderAsync(blob, content, content, {
    ignoreHeight: true,
    ignoreFonts: true,
    renderAltChunks: false,
    useBase64URL: true,
  });

  for (const link of content.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    const href = link.getAttribute("href")?.trim() ?? "";
    if (href.startsWith("#")) link.href = `about:srcdoc${href}`;
    else if (/^(https?:\/\/|mailto:)/i.test(href)) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    } else link.removeAttribute("href");
  }

  // Keep Word styles in a scriptless frame. Mount the nodes directly so style text is never parsed as HTML.
  const frame = el("iframe", {
    title: name,
    sandbox: "allow-same-origin allow-popups allow-popups-to-escape-sandbox",
    srcdoc: FRAME,
  });
  const nodes = [...content.childNodes];
  frame.addEventListener("load", () => {
    const doc = frame.contentDocument;
    if (doc === null) return;
    doc.body.replaceChildren(...nodes);
    doc.addEventListener("keydown", (event) => {
      if (event.key === "Escape") close();
    });
  });
  return frame;
}

export function docxView(
  src: string,
  name: string,
  close: () => void,
  failed: (message: string) => void,
): { node: HTMLElement; dispose(): void } {
  const note = el(
    "div",
    { class: "fv-empty", role: "status" },
    el("span", { class: "fv-loading", text: "Loading…" }),
  );
  const node = el("div", { class: "fv-docx" }, note);
  const fail = (message: string): void => {
    failed(message);
    note.replaceChildren(
      el("div", {}, el("b", { text: message }), el("span", { text: "Use Download to open the original." })),
    );
  };
  const abort = new AbortController();
  void readFileBytes(src, AbortSignal.any([abort.signal, AbortSignal.timeout(30_000)]))
    .then(async (blob) => {
      if (abort.signal.aborted) return;
      if (blob.size > MAX_RAW_FILE_BYTES) {
        fail("This file is too large to preview");
        return;
      }
      const frame = await renderDocx(blob, name, close);
      if (!abort.signal.aborted) node.replaceChildren(frame);
    })
    .catch(() => {
      if (!abort.signal.aborted) fail("Can't preview this Word document");
    });
  return {
    node,
    dispose() {
      abort.abort();
      node.replaceChildren();
    },
  };
}
