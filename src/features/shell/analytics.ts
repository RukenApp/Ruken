// Analytics (spec slice 1, criterion 9; owner cards 2026-12-04 22:23 and 22:24 UTC): PostHog's EU cloud, started only
// after "Shows what people like" is on. The six events are one typed list here; slice 1 sends none, because no
// feature that makes them exists yet. PostHog comes in by a dynamic import, so it is never in the first load.
import type { PostHogConfig } from "posthog-js";

/** The owner's six events, in the funnel's order (clip, Play, played). */
export const ANALYTICS_EVENTS = ["clip viewed", "Play tapped", "play started", "signed up", "followed", "sent"] as const;

export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[number];

export const POSTHOG_HOST = "https://eu.i.posthog.com";

/**
 * PostHog sends only what Ruken tells it to: no page views, clicks or recordings of its own, and no scripts fetched
 * from PostHog's servers (everything it runs is in the app's own files).
 */
export function posthogOptions(): Partial<PostHogConfig> {
  return {
    api_host: POSTHOG_HOST,
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    disable_session_recording: true,
    disable_surveys: true,
    disable_external_dependency_loading: true,
    person_profiles: "identified_only",
  };
}

/** Starts PostHog with the project's key. Called only once the person has said yes. */
export async function startAnalytics(key: string): Promise<void> {
  const { default: posthog } = await import("posthog-js");
  posthog.init(key, posthogOptions());
}
