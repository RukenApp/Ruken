// Error reports (spec slice 1, criterion 10): Sentry on the Worker always, in the browser only after "Finds what
// breaks". Each report says where it came from (production or preview) and which commit; no IP address, cookies or
// replay are ever sent.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { environmentOf, sentryOptions } from "../../../src/features/shell/errors.ts";

describe("error reports", () => {
  it("name production only where the Worker says it is production; everything else is a preview", () => {
    expect(environmentOf("production")).toBe("production");
    for (const said of [undefined, "", "preview", "staging", "Production"]) expect(environmentOf(said)).toBe("preview");
  });

  it("carry the environment and the release, and never personal data", () => {
    const options = sentryOptions({ dsn: "https://key@o1.ingest.de.sentry.io/1", environment: "preview", release: "abc123" });
    expect(options).toEqual({
      dsn: "https://key@o1.ingest.de.sentry.io/1",
      environment: "preview",
      release: "abc123",
      sendDefaultPii: false,
    });
  });

  it("load the browser's Sentry only by a dynamic import, with no replay", () => {
    const source = readFileSync("src/features/shell/telemetry.ts", "utf8");
    expect(source).not.toMatch(/^\s*import[^(]*from\s+["']@sentry\//m);
    expect(source).toMatch(/import\(\s*["']@sentry\/sveltekit["']\s*\)/);
    expect(source).not.toMatch(/replay/i);
  });
});
