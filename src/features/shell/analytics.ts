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

type PostHog = (typeof import("posthog-js"))["default"];

/** PostHog, once it has come in and started on this page. */
let generation = 0;
let started: PostHog | null = null;

/** Starts PostHog with the project's key. Called only once the person has said yes. */
export async function startAnalytics(key: string, load = () => import("posthog-js")): Promise<void> {
  const mine = ++generation;
  const { default: posthog } = await load();
  if (mine !== generation) return;
  if (started === null) posthog.init(key, posthogOptions());
  else {
    // Turned off and on again on the same page: PostHog was started once and stopped, so it carries on.
    posthog.set_config({ disable_persistence: false });
    posthog.opt_in_capturing();
  }
  started = posthog;
}

/** A name PostHog keeps in the browser: its cookie and stored keys (ph_<key>_posthog, __ph_opt_in_out_<key>, ...). */
export const isPostHogName = (name: string): boolean => /^(__)?ph_/.test(name);

/**
 * "Shows what people like" is off: PostHog stops sending if it runs on this page, and every cookie and stored key it
 * left is removed, so nothing of it stays in the browser (the Cookies page says it lasts until turned off).
 */
export function forgetAnalytics(): void {
  generation++;
  if (started !== null) {
    started.opt_out_capturing();
    started.set_config({ disable_persistence: true });
  }
  // PostHog may set its cookie for the whole site (a parent domain), so it is cleared on each, and on none.
  const parts = location.hostname.split(".");
  const domains = ["", ...parts.slice(0, -1).map((_, at) => `; Domain=${parts.slice(at).join(".")}`)];
  for (const name of document.cookie.split(";").map((pair) => pair.split("=")[0]?.trim() ?? "")) {
    if (isPostHogName(name)) for (const domain of domains) document.cookie = `${name}=; Path=/; Max-Age=0${domain}`;
  }
  for (const key of ["localStorage", "sessionStorage"] as const) {
    try {
      const storage = globalThis[key];
      for (const name of Object.keys(storage)) if (isPostHogName(name)) storage.removeItem(name);
    } catch {
      // A restricted browser can deny even reading the storage property.
    }
  }
}

export function recordEvent(event: AnalyticsEvent, id: string) {
  started?.capture(event, { id });
}
