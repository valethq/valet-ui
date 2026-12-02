export interface ThemeEffect {
  stop(): void;
  pulse?(): void;
}

function loadFluid(): ThemeEffect {
  let stopped = false;
  let effect: ThemeEffect | null = null;
  void import("./fluid/sim")
    .then(({ startFluid }) => {
      if (!stopped) effect = startFluid();
    })
    .catch(() => {});
  return {
    stop() {
      stopped = true;
      effect?.stop();
      effect = null;
    },
    pulse() {
      effect?.pulse?.();
    },
  };
}

/** Background effects a theme can name. Each is code shipped in the app; a theme only picks one by key. */
export const EFFECTS: Record<string, { label: string; start: () => ThemeEffect | null }> = {
  fluid: { label: "Fluid simulation", start: loadFluid },
};

export const isEffect = (name: unknown): name is string =>
  typeof name === "string" && Object.hasOwn(EFFECTS, name);

let running: { name: string; effect: ThemeEffect } | undefined;

export function pulseThemeEffect(): void {
  if (!document.hidden) running?.effect.pulse?.();
}

/** Runs the named effect, stopping whichever ran before. Reduced motion runs none. */
export function syncEffect(name: string | undefined): void {
  if (running?.name === name) return;
  running?.effect.stop();
  running = undefined;
  const effect = name === undefined ? undefined : EFFECTS[name];
  if (effect === undefined || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const started = effect.start();
  if (started !== null) running = { name: name as string, effect: started };
}
