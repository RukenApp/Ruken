// The analytics events (spec slice 1, criterion 9; owner card 2026-12-04 22:24 UTC): the six events, one typed list.
// Slice 1 sends none of them; this pins the list so a seventh, or a renamed one, is a choice someone makes on purpose.
import { describe, expect, it } from "bun:test";
import ts from "typescript";
import { parse } from "../../support/source.ts";
import {
  ANALYTICS_EVENTS,
  POSTHOG_HOST,
  posthogOptions,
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
