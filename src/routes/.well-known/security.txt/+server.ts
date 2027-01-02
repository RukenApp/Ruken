import { systemClock } from "../../../lib/clock.ts";
import { PUBLIC_ORIGIN } from "../../../features/shell/host.ts";
import type { RequestHandler } from "./$types";

const HALF_A_YEAR = 182 * 86_400_000;

/** Where to report a security problem (RFC 9116). Its last good day moves on by itself, as the page it names is always open. */
export const GET: RequestHandler = () =>
  new Response(
    [
      `Contact: ${PUBLIC_ORIGIN}/contact/security`,
      `Expires: ${new Date(systemClock.epochMs() + HALF_A_YEAR).toISOString()}`,
      `Policy: ${PUBLIC_ORIGIN}/contact/security`,
      "Preferred-Languages: en",
      `Canonical: ${PUBLIC_ORIGIN}/.well-known/security.txt`,
      "",
    ].join("\n"),
    { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=86400" } },
  );
