// Analytics (spec slice 1, criterion 9; owner cards 2026-12-04 22:23 and 22:24 UTC): PostHog's EU cloud, started only
// after "Shows what people like" is on. The six events are one typed list here; slice 1 sends none, because no
// feature that makes them exists yet. PostHog comes in by a dynamic import, so it is never in the first load.
import type { CaptureResult, PostHogConfig } from "posthog-js";
import { POSTHOG_HOST } from "./analytics-host.ts";
import { session } from "./analytics-storage.ts";
import { isOwnLink } from "./own-link.ts";
export { forgetAnalytics, isPostHogName } from "./analytics-storage.ts";

/** The owner's six events, in the funnel's order (clip, Play, played). */
export const ANALYTICS_EVENTS = [
  "clip viewed",
  "Play tapped",
  "play started",
  "signed up",
  "followed",
  "sent",
] as const;

export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[number];

export { POSTHOG_HOST };

/**
 * All that goes with an event. PostHog adds the page's address to each one, and also the first address of the visit, the one before
 * it and the site someone came from, and an address can name a person: a profile, or a maker's own link. So whatever isn't here
 * stays on the device, also what a later PostHog adds.
 */
const SENT = new Set([
  "token",
  "distinct_id",
  "id",
  "$session_id",
  "$window_id",
  "$device_id",
  "$insert_id",
  "$time",
  "$lib",
  "$lib_version",
  "$process_person_profile",
  "$is_identified",
  "$os",
  "$os_version",
  "$browser",
  "$browser_version",
  "$device_type",
]);
export const withoutAddresses = ({ uuid, event, timestamp, properties }: CaptureResult): CaptureResult => ({
  uuid,
  event,
  timestamp,
  properties: Object.fromEntries(Object.entries(properties).filter(([name]) => SENT.has(name))),
});

/**
 * PostHog sends only what Ruken tells it to: no page views, clicks or recordings of its own, and no scripts fetched
 * from PostHog's servers (everything it runs is in the app's own files). It doesn't ask for feature flags, which Ruken
 * has none of: that question carries the first address of the visit, and `before_send` never sees it.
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
    advanced_disable_flags: true,
    before_send: withoutAddresses,
    person_profiles: "identified_only",
  };
}

const VISITS = "https://static.cloudflareinsights.com/beacon.min.js";

/**
 * Starts Cloudflare's visit counter: the page, the one before it, the kind of device and how fast it loaded, with no cookie. Called only
 * once the person has said yes. Cloudflare must not put the counter in pages by itself (its automatic setup for ruken.io stays off), or
 * it would run before the yes. A second yes on the same page only gives the token back.
 *
 * It sends the whole path of the page and of the one before, so it never runs on somebody's own link, or on the page opened from one.
 */
export function startVisits(token: string, page = location.pathname, before = document.referrer): void {
  if (!token || session.ownLink || isOwnLink(page) || isOwnLink(before)) return;
  window.__cfBeacon = { token };
  if (document.querySelector(`script[src="${VISITS}"]`)) return;
  document.head.append(Object.assign(document.createElement("script"), { type: "module", src: VISITS }));
}

/** Starts PostHog with the project's key. Called only once the person has said yes. */
export async function startAnalytics(key: string, load = () => import("posthog-js")): Promise<void> {
  const mine = ++session.generation;
  const { default: posthog } = await load();
  if (mine !== session.generation) return;
  if (session.started === null) posthog.init(key, posthogOptions());
  else {
    // Turned off and on again on the same page: PostHog was started once and stopped, so it carries on.
    posthog.set_config({ disable_persistence: false });
    posthog.opt_in_capturing();
  }
  session.started = posthog;
}

export function recordEvent(event: AnalyticsEvent, id: string) {
  session.started?.capture(event, { id });
}
