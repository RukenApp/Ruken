import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { gamesAt, pagePolicy } from "../../../src/features/shell/page-policy.ts";

test("names every address a game can have, and no other", () => {
  expect(gamesAt("https://{name}.games.example/")).toBe("https://*.games.example");
  expect(gamesAt("http://localhost:4178/{name}")).toBe("http://localhost:4178");
  for (const none of ["", "{name}", "nonsense"]) expect(gamesAt(none)).toBe("");
});

test("lets a frame hold a game or a page of ours, and nothing else", () => {
  expect(pagePolicy({ games: "https://{name}.games.example", sentryDsn: "https://key@o1.sentry.example/2" })).toBe(
    "frame-src 'self' https://*.games.example; connect-src 'self' https://*.games.example https://o1.sentry.example https://eu.i.posthog.com https://cloudflareinsights.com",
  );
  expect(pagePolicy({ games: "", sentryDsn: "" })).toBe(
    "frame-src 'self'; connect-src 'self' https://eu.i.posthog.com https://cloudflareinsights.com",
  );
});

test("app.html gives each script of its own the page's nonce, without which a browser refuses it", () => {
  const scripts = readFileSync("src/app.html", "utf8").match(/<script[^>]*>/g)!;
  expect(scripts.length).toBeGreaterThan(3);
  expect(scripts.filter(script => !script.includes('nonce="%sveltekit.nonce%"'))).toEqual([]);
});
