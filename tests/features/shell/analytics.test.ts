// The analytics events (spec slice 1, criterion 9; owner card 2026-12-04 22:24 UTC): the six events, one typed list.
// Slice 1 sends none of them; this pins the list so a seventh, or a renamed one, is a choice someone makes on purpose.
import { afterEach, describe, expect, it } from "bun:test";
import { forgetAnalytics } from "../../../src/features/shell/analytics-storage.ts";
import ts from "typescript";
import { parse } from "../../support/source.ts";
import { hideVisits, session } from "../../../src/features/shell/analytics-storage.ts";
import {
  ANALYTICS_EVENTS,
  POSTHOG_HOST,
  posthogOptions,
  startVisits,
  withoutAddresses,
} from "../../../src/features/shell/analytics.ts";

describe("the analytics events", () => {
  it("are the owner's six, in the funnel's order", () => {
    expect(ANALYTICS_EVENTS).toEqual(["clip viewed", "Play tapped", "play started", "signed up", "followed", "sent"]);
  });

  it("go to PostHog's EU cloud", () => {
    expect(POSTHOG_HOST).toBe("https://eu.i.posthog.com");
  });

  it("send nothing on their own: no page views, no clicks, no recordings, no scripts from PostHog", () => {
    expect(posthogOptions()).toMatchObject({
      api_host: POSTHOG_HOST,
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      disable_session_recording: true,
      disable_surveys: true,
      disable_external_dependency_loading: true,
      advanced_disable_flags: true,
      before_send: withoutAddresses,
    });
  });

  it("send no address: not the page's, the visit's first one, the one before, or where someone came from", () => {
    const at = "https://ruken.io/join/@pixelfern?next=%2Fplay%2Fmoss",
      path = "/join/@pixelfern",
      stays = { token: "phc", distinct_id: "d", id: "moss", $session_id: "s", $browser: "Chrome" };
    // The names posthog-js 1.458.9 has for them, and one it doesn't have yet.
    const addresses = Object.fromEntries(
      ["", "session_entry_", "initial_"].flatMap(when => [
        [`$${when || "current_"}url`, at],
        [`$${when}host`, "ruken.io"],
        [`$${when}pathname`, path],
        [`$${when}referrer`, at],
        [`$${when}referring_domain`, "ruken.io"],
        [`$${when}utm_source`, path],
      ]),
    );
    const event = {
      uuid: "u",
      event: "clip viewed",
      timestamp: new Date(0),
      properties: { ...stays, ...addresses, title: path, $prev_pageview_pathname: path, $next_name: at },
      $set: { $current_url: at },
      $set_once: { $initial_current_url: at },
    };
    const sent = withoutAddresses(event);
    expect(sent).toEqual({ uuid: "u", event: "clip viewed", timestamp: new Date(0), properties: stays });
    expect(JSON.stringify(sent)).not.toMatch(/ruken\.io|join|pixelfern/);
  });

  it("load PostHog only by a dynamic import, so it is never in the first load", () => {
    const file = parse("src/features/shell/analytics.ts");
    const eager = file.statements.filter(node => {
      if (!ts.isImportDeclaration(node) && !ts.isExportDeclaration(node)) return false;
      if (ts.isImportDeclaration(node) ? node.importClause?.isTypeOnly : node.isTypeOnly) return false;
      const source = node.moduleSpecifier;
      return source && ts.isStringLiteral(source) && /^posthog-js(?:\/|$)/.test(source.text);
    });
    expect(eager.map(node => node.getText(file))).toEqual([]);
    expect(file.text).toMatch(/import\(\s*["']posthog-js["']\s*\)/);
  });
});

describe("Cloudflare's visit counter", () => {
  const names = ["window", "document", "location"] as const,
    before = names.map(name => Object.getOwnPropertyDescriptor(globalThis, name));
  afterEach(() => {
    names.forEach((name, at) => {
      if (before[at]) Object.defineProperty(globalThis, name, before[at]);
      else Reflect.deleteProperty(globalThis, name);
    });
  });

  it("comes only with a token, once, and sends nothing after a no", () => {
    const scripts: { src: string; type: string }[] = [],
      page: { __cfBeacon?: { token: string } } = {};
    const given = {
      window: page,
      location: { hostname: "ruken.io" },
      document: {
        cookie: "",
        head: { append: (script: { src: string; type: string }) => scripts.push(script) },
        createElement: () => ({}),
        querySelector: () => scripts[0] ?? null,
      },
    };
    for (const name of names) Object.defineProperty(globalThis, name, { configurable: true, value: given[name] });
    startVisits("", "/", "");
    expect([scripts, page]).toEqual([[], {}]);
    startVisits("ours", "/", "");
    expect(page.__cfBeacon).toEqual({ token: "ours" });
    // The counter reads its token before each send, so without one it is silent though its code is still there.
    forgetAnalytics();
    expect(page.__cfBeacon).toBeUndefined();
    startVisits("ours", "/", "");
    expect(page.__cfBeacon).toEqual({ token: "ours" });
    expect(scripts).toEqual([{ type: "module", src: "https://static.cloudflareinsights.com/beacon.min.js" }]);
  });

  it("never runs on somebody's own link, on the page opened from one, or once one is next", () => {
    const page: { __cfBeacon?: { token: string } } = {};
    const given = {
      window: page,
      location: { hostname: "ruken.io" },
      document: { cookie: "", head: { append() {} }, createElement: () => ({}), querySelector: () => null },
    };
    for (const name of names) Object.defineProperty(globalThis, name, { configurable: true, value: given[name] });
    for (const [at, before] of [
      ["/parent/secret", ""],
      ["/try/secret", ""],
      ["/feed", "https://ruken.io/parent/secret"],
      ["/feed", "https://ruken.io/i/secret?x=1"],
    ] as const) {
      startVisits("ours", at, before);
      expect(page, at + before).toEqual({});
    }
    startVisits("ours", "/feed", "https://ruken.io/parents?next=/parent/x");
    expect(page.__cfBeacon).toEqual({ token: "ours" });
    hideVisits();
    startVisits("ours", "/feed", "");
    expect(page.__cfBeacon).toBeUndefined();
    session.ownLink = false;
  });
});
