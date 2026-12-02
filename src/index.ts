import { definePlugin } from "@valethq/sdk";
import { registerAgent } from "./agent";
import { registerFiles } from "./files";
import { registerSettings } from "./settings";
import { startUiServer, type UiConfig, type UiServer } from "./server";
import { authorizeStreamRequest, registerStreamAuth } from "./stream-auth";

export default definePlugin<UiConfig>({
  async activate(ctx) {
    registerSettings(ctx);
    registerAgent(ctx);
    registerFiles(ctx);
    registerStreamAuth(ctx);
    const start = (config: UiConfig) =>
      startUiServer({
        ...config,
        // spec-gap: UI theme packs use the plugin data path in addition to config (11.5).
        dataDir: ctx.paths.data,
        warn: (message, data) => ctx.log.warn(message, data),
        authorizeStream: (req) => authorizeStreamRequest(ctx, req),
      });
    let server: UiServer = await start(ctx.config);
    ctx.log.info("valet-ui listening", { url: server.url });
    ctx.onDispose(() => server.stop());
    ctx.onConfigChange(async (next, prev) => {
      server.stop();
      try {
        server = await start(next);
      } catch (error) {
        server = await start(prev);
        ctx.log.warn("valet-ui restored the previous server", { url: server.url });
        throw error;
      }
      ctx.log.info("valet-ui restarted", { url: server.url });
    });
  },
});
