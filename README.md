# valet-ui

Minimal web chat UI served on its own port (default 127.0.0.1:7418).

A [valet](https://github.com/valethq/valet-core) plugin. Imports `@valethq/sdk` only.

The browser only ever talks to this plugin's port. The plugin relays `/api/*`, `/plugins/*` and `/ws` to core (`coreUrl`, default `http://127.0.0.1:7417`), so core's port needn't be reachable from the device and the UI's origin needn't be in `server.allowedOrigins`.

The composer converts GitHub-style emoji shortcodes such as `:sob:` and `:+1:` to Unicode when you send a message. Use backticks or escape the opening colon to write a shortcode literally.

## Themes

Valet UI reads installed themes from `~/.valet/data/valet-ui/themes/` (relative to the active Valet home). It copies the shipped themes there when the directory is missing or empty. The shipped themes are also available in this repo's [themes directory](themes/). Updates preserve an existing theme library.

To install a theme, create a folder such as `themes/my-theme/` and put a `theme.css` in it. The lowercase folder name is the theme ID, so keep it when updating a theme. Use lowercase letters, digits and hyphens, starting with a letter or digit. Open Themes or restart Valet UI to load changes from disk.

Add a `theme.json` alongside the stylesheet to set the display `name`, color `scheme`, `colors`, `fonts`, or a shipped `effect`. See [Mono](themes/mono/theme.json) for the palette keys. With CSS alone, the theme uses Mono's base palette for the app and its Theme Studio preview, and applies your stylesheet when selected. A palette-only theme can use an empty stylesheet. The first installed theme is the fallback. Themes sort by optional numeric `order`, then by folder name, with unordered themes last.

Theme Studio shows one shared library. Select any theme, edit it, then click **Save** to write its stylesheet and metadata back to its folder. **New** duplicates the selected theme and **Import** installs a theme from JSON. On opening the editor, existing browser themes are copied into the library and cleared from browser storage after the save succeeds. Your active theme selection stays in this browser. Writing themes requires a verified owner login by default. Add `?safe` to the UI URL to disable a theme's extra stylesheet and effect.

## Chat preferences

Open **Settings → System → Chat preferences**. Changes apply immediately and are saved in this browser. The panel controls the new-chat model, reasoning effort and Fast mode, message time format, the expandable Working section, and whether Enter sends on desktop. It also controls HTTP compression for chat content and the WebSocket connection for chat updates. When WebSockets are unavailable or turned off, the UI polls over HTTP.

## Compression and paged chats

- The page, the bundle and relayed API responses are brotli or gzip compressed when the client accepts it. Only finite text bodies of 1 KB or more are compressed; ranges, event streams and binaries pass through. The page and bundle carry a content-hash ETag and revalidate with a 304.

- Chats open in pages instead of one 200-message fetch. The browser asks the plugin for `/ui/messages/:id` (the newest page) and `/ui/messages/:id?page=n`; the plugin reads core over loopback and cuts history into fixed pages of 25 messages by seq. A page's ETag is a hash of its own bytes, so a sealed page keeps its ETag as the chat grows and revalidates to a 304. Core and its API are unchanged.
- The page cache lives in IndexedDB (about 300 pages, least recently written evicted first; cleared on logout and per chat on delete). Opening a chat paints the cached newest page at once, then confirms it with a conditional request.
- Older pages load while less than 1.5 screens of messages sit above the viewport, so a chat always has at least two screens loaded. The check measures the real layout, so zoom, font size and width are accounted for. The scroll position is kept in place as older pages are added above.
- If the paged route fails, a cached paint stays on screen; with nothing cached the chat falls back to the whole-window fetch.

- Long parts arrive in pieces. A page's first response gives every part of what the model said (text, reasoning) and of tool output at most `partChars` characters, and marks a short one with its full length (`partial`). The page paints at once; the browser then pulls the rest in rounds (`?page=n&round=k&v=<etag>`), each round spending up to `chunkMessages x partChars` characters, what the model said before tool output and the newest message first. The page is stored in the device cache whole once the last piece lands. A round answers 409 if the page changed since its ETag, and the chat refetches. Messages and parts still streaming are never cut.

Both knobs are config only, under `plugins["valet-ui"].config`: `chunkMessages` (messages per page, default 25, 5 to 100) and `partChars` (default 8000, 500 to 200000). They apply when the plugin restarts, and cached pages from the old values simply revalidate.

## Settings panels

The Settings dialog has one tab per provider on the `settings` scope (`SettingsPanel` in `@valethq/sdk`). A panel can be a form, a read-only view, or both; the view renders above the form.

- **Form:** `schema` (a JSON-schema subset), `get()` and `set(values)`.
- **View:** `view()` returns blocks, re-read on every fetch. The UI renders them; a block is data, never markup. Types: `text`, `badge`, `stat`, `meter` (a bar with an optional pace `marker`), `table`, `button` and `group`. A malformed block, or one this UI is too old to know, is shown as JSON instead of breaking the panel. If `view()` throws, the panel shows the error and the form still works.
- **Refresh:** set `refreshMs` and the UI re-fetches the panel at that interval (never faster than 1s) while its tab is visible. Polling stops when the tab is hidden or the dialog is closed.
- **Actions:** a `button` block names a key in `actions`. The UI calls `POST /plugins/valet-ui/settings/:key/actions/:name` with the block's `args` as the JSON body, then re-renders the returned panel. Throw from the handler to show the message beside the button.
