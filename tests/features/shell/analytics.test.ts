// The analytics events (spec slice 1, criterion 9; owner card 2026-12-04 22:24 UTC): the six events, one typed list.
// Slice 1 sends none of them; this pins the list so a seventh, or a renamed one, is a choice someone makes on purpose.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { ANALYTICS_EVENTS, POSTHOG_HOST, posthogOptions } from "../../../src/features/shell/analytics.ts";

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
    });
  });

  it("load PostHog only by a dynamic import, so it is never in the first load", () => {
    const source = readFileSync("src/features/shell/analytics.ts", "utf8");
    // A type-only import leaves nothing in the built code.
    expect(source).not.toMatch(/^\s*import(?!\s+type\b)[^(]*from\s+["']posthog-js["']/m);
    expect(source).toMatch(/import\(\s*["']posthog-js["']\s*\)/);
  });
});
