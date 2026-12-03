import type { PluginContext } from "@valethq/sdk";
import { validateTheme } from "./app/themes";
import { ThemeConflict, type ThemeLibrary } from "./theme-library";

export function registerThemeRoutes(ctx: PluginContext, library: ThemeLibrary): void {
  const write = { permission: "ui:themes.write" };
  ctx.http.route("GET", "/themes", async () => Response.json(await library.refresh()), {
    permission: "ui:settings.read",
  });
  for (const method of ["POST", "PUT", "DELETE"] as const) {
    ctx.http.route(
      method,
      "/themes",
      async (req) => {
        const body = (await req.json().catch(() => null)) as { theme?: unknown; previous?: unknown } | null;
        const theme = validateTheme(body?.theme);
        const previous = body?.previous;
        if (theme === null || (method !== "POST" && typeof previous !== "string"))
          return Response.json({ error: "Invalid theme" }, { status: 400 });
        try {
          const themes =
            method === "DELETE"
              ? await library.remove(theme.id, previous as string)
              : await library.save(theme, method === "PUT" ? (previous as string) : undefined);
          return Response.json(themes);
        } catch (error) {
          if (error instanceof ThemeConflict) return Response.json({ error: error.message }, { status: 409 });
          ctx.log.warn("Could not write theme", { theme: theme.id, error: String(error) });
          return Response.json({ error: "Could not write the theme folder" }, { status: 500 });
        }
      },
      write,
    );
  }
}
