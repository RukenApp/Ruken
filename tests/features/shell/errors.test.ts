// Error reports (spec slice 1, criterion 10): Sentry on the Worker always, in the browser only after "Finds what
// breaks". Each report says where it came from (production or preview) and which commit; no IP address, cookies or
// replay are ever sent.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { environmentOf, sentryOptions } from "../../../src/features/shell/errors.ts";

describe("error reports", () => {
  it("name a pull request's preview and a copy on this machine as preview, and every other address production", () => {
    for (const host of ["pr-89-ruken-preview.ruken-beta.workers.dev", "ruken-preview.ruken-beta.workers.dev", "localhost", "127.0.0.1"])
      expect(environmentOf(host)).toBe("preview");
    for (const host of ["ruken.ruken-beta.workers.dev", "ruken.io", "www.ruken.io", "notruken-preview.example.com"])
      expect(environmentOf(host)).toBe("production");
  });

  it("carry the environment and the release, and never personal data", () => {
    const options = sentryOptions({ dsn: "https://key@o1.ingest.de.sentry.io/1", environment: "preview", release: "abc123" });
    expect(options).toEqual({
      dsn: "https://key@o1.ingest.de.sentry.io/1",
      environment: "preview",
      release: "abc123",
      sendDefaultPii: false,
      // Sentry 11 decides by this, not sendDefaultPii: no person, no cookies, no headers (which carry the address).
      dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [] },
    });
  });

  it("load the browser's Sentry only by a dynamic import, with no replay", () => {
    const source = readFileSync("src/features/shell/telemetry.ts", "utf8");
    expect(source).not.toMatch(/^\s*import[^(]*from\s+["']@sentry\//m);
    expect(source).toMatch(/import\(\s*["']@sentry\/sveltekit["']\s*\)/);
    expect(source).not.toMatch(/replay/i);
  });
});
