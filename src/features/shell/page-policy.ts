import { POSTHOG_HOST } from "./analytics-host.ts";

// What one of Ruken's own pages may load and reach. Kit writes the first half, with a new number for each answer that its scripts carry
// (vite.config.ts). This is the half that goes by the Worker's own settings.

/** Cloudflare's visitor counter sends here. Its script is allowed in vite.config.ts. */
const COUNTER = "https://cloudflareinsights.com";

/** Every address a game can have, for one that names it (`https://g-abc.example` or `http://localhost:4178/g-abc`). */
export function gamesAt(pattern: string): string {
  const base = pattern.replace("{name}.", "wildcard.").replace("{name}", "");
  if (!URL.canParse(base)) return "";
  const { origin } = new URL(base);
  return pattern.includes("{name}.") ? origin.replace("//wildcard.", "//*.") : origin;
}

/**
 * A game can send its own frame to another page, and a page made to look like Ruken could then ask for a password under Ruken's address.
 * So a frame here holds a game, or a page of ours, and the browser refuses every other. A provider's player or form that comes
 * in a frame needs its own address here first.
 */
export function pagePolicy({ games, sentryDsn }: { games: string; sentryDsn: string }): string {
  const sentry = URL.canParse(sentryDsn) ? new URL(sentryDsn).origin : "";
  const list = (...sources: string[]) => sources.filter(Boolean).join(" ");
  return [
    `frame-src ${list("'self'", gamesAt(games))}`,
    // A game's page is asked whether it is there before it is shown (GameFrame.svelte).
    `connect-src ${list("'self'", gamesAt(games), sentry, POSTHOG_HOST, COUNTER)}`,
  ].join("; ");
}

/** What every answer says, unless it says so itself. */
export const SAFE_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
} as const;
