// Error reports (spec slice 1, criterion 10): Sentry on the Worker always, in the browser only after "Finds what
// breaks". Each report says where it came from (production or preview) and which commit; no IP address, cookies or
// replay are ever sent.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { GET } from "../../../src/routes/errors-check/+server.ts";
import { sentryOptions, withPlainAddresses } from "../../../src/features/shell/error-options.ts";
import { cacheHandles, environmentOf } from "../../../src/features/shell/errors.ts";

describe("error reports", () => {
  it("name a pull request's preview and a copy on this machine as preview, and every other address production", () => {
    for (const host of [
      "pr-89-ruken-preview.ruken-beta.workers.dev",
      "ruken-preview.ruken-beta.workers.dev",
      "localhost",
      "127.0.0.1",
    ])
      expect(environmentOf(host)).toBe("preview");
    for (const host of ["ruken.ruken-beta.workers.dev", "ruken.io", "www.ruken.io", "notruken-preview.example.com"])
      expect(environmentOf(host)).toBe("production");
  });

  it("say which page broke, without an invite, a search or a person's own link", () => {
    const report: object = withPlainAddresses({
      request: { url: "https://ruken.io/sign-up?invite=secret&next=%2Ffeed", query_string: "invite=secret" },
      transaction: "/i/secret",
      breadcrumbs: [
        { data: { from: "/parent/secret?x=1", to: "/g/moss#top" } },
        { data: { url: "https://ruken.io/try/secret" } },
        { data: { from: "/stop-emails/secret", to: "/webhooks/stop-emails/secret" } },
        {},
      ],
    });
    expect(report).toEqual({
      request: { url: "https://ruken.io/sign-up" },
      transaction: "/i/-",
      breadcrumbs: [
        { data: { from: "/parent/-", to: "/g/moss" } },
        { data: { url: "https://ruken.io/try/-" } },
        { data: { from: "/stop-emails/-", to: "/webhooks/stop-emails/-" } },
        {},
      ],
    });
  });

  it("carry the environment and the release, and never personal data", () => {
    const options = sentryOptions({
      dsn: "https://key@o1.ingest.de.sentry.io/1",
      environment: "preview",
      release: "abc123",
    });
    const { beforeBreadcrumb, beforeSend, integrations, ...rest } = options;
    expect(beforeSend).toBe(withPlainAddresses);
    // Its count of visits is off: nobody was asked about that one.
    expect(integrations([{ name: "BrowserSession" }, { name: "GlobalHandlers" }])).toEqual([
      { name: "GlobalHandlers" },
    ]);
    expect(rest).toEqual({
      dsn: "https://key@o1.ingest.de.sentry.io/1",
      environment: "preview",
      release: "abc123",
      sendDefaultPii: false,
      // Sentry 11 decides by this, not sendDefaultPii: no person, no cookies, no headers (which carry the address).
      dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [] },
    });
    // Twilio's own address for a code holds the number it went to.
    for (const category of ["fetch", "xhr"])
      expect(
        beforeBreadcrumb({
          category,
          data: { url: "https://verify.twilio.com/v2/Services/VA1/Verifications/%2B13125551234" },
        }),
      ).toBeNull();
    expect(beforeBreadcrumb({ category: "console" })).toBeNull();
    const other = { category: "navigation" };
    expect(beforeBreadcrumb(other)).toBe(other);
  });

  it("load the browser's Sentry only by a dynamic import, with no replay", () => {
    const source = readFileSync("src/features/shell/telemetry.ts", "utf8");
    expect(source).not.toMatch(/^\s*import[^(]*from\s+["']@sentry\//m);
    expect(source).toMatch(/import\(\s*["']@sentry\/sveltekit["']\s*\)/);
    expect(source).not.toMatch(/replay/i);
  });
});

it("restricts the deliberate error to loopback", () => {
  const get = (host: string) => GET({ url: new URL("http://" + host + "/errors-check") } as never);
  for (const host of ["localhost", "127.0.0.1", "[::1]"]) expect(() => get(host)).toThrow("failed on purpose");
  for (const host of ["ruken-preview.example.workers.dev", "pr-1-ruken-preview.example.workers.dev", "ruken.io"]) {
    try {
      get(host);
      throw new Error("expected a 404");
    } catch (error) {
      expect(error).toMatchObject({ status: 404 });
    }
  }
});

it("separates Sentry handles by environment and DSN", () => {
  const handle = cacheHandles(() => ({}));
  const preview = { dsn: "one", environment: "preview", release: "build" } as const;
  expect(handle(preview)).toBe(handle(preview));
  expect(handle(preview)).not.toBe(handle({ ...preview, environment: "production" }));
  expect(handle(preview)).not.toBe(handle({ ...preview, dsn: "two" }));
});
