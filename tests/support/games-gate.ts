// Run with Node alongside the journeys' wrangler dev. Both use the local ruken-games
// bucket under .wrangler/journeys/v3, populated before the app becomes healthy.
import { fileURLToPath } from "node:url";

export const GAMES_PORT = 4178;
export const LOCAL_PASS_SECRET = "local-journeys-only";
export const APP_ORIGIN = "http://localhost:4173";

export async function startGamesGate(port = GAMES_PORT, persistTo = ".wrangler/journeys") {
  const { unstable_dev } = await import("wrangler");
  return unstable_dev("cloudflare/games/worker.ts", {
    config: "cloudflare/games/wrangler.jsonc",
    local: true,
    ip: "127.0.0.1",
    port,
    persistTo,
    logLevel: "error",
    vars: {
      PATH_HOST: `localhost:${port}`,
      SITE_ORIGIN: APP_ORIGIN,
      PLAY_PASS_SECRET: LOCAL_PASS_SECRET,
    },
    experimental: { disableExperimentalWarning: true, disableDevRegistry: true, watch: false },
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const gate = await startGamesGate();
  process.once("SIGTERM", () => void gate.stop());
  process.once("SIGINT", () => void gate.stop());
  await gate.waitUntilExit();
}
