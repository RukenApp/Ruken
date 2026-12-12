// What the browser starts after the person's yes (spec slice 1, criteria 9 and 10): Sentry after "Finds what breaks",
// PostHog after "Shows what people like", each from the consent record and nothing else. Both come in by a dynamic
// import, so neither is in the first load and a person who never says yes never downloads either. Turning a choice
// off stops PostHog at once and removes what it kept in the browser; Sentry stops from the next page load, since
// nothing starts without the record saying yes.
import { forgetAnalytics, startAnalytics } from "./analytics.ts";
import type { Choices } from "./consent.ts";
import { environmentOf, sentryOptions, type ErrorReports } from "./errors.ts";

/** What the server tells the page about the two services: the public addresses, never a secret. */
export interface Telemetry {
  errors: ErrorReports;
  /** PostHog's project key (a public key); empty when this Worker has none. */
  analyticsKey: string;
}

/** Where each service is: off (no yes, or no address), starting (its code is coming in), on, or failed to start. */
export type ServiceState = "off" | "starting" | "on" | "failed";

let errorsStarted: Promise<{ captureException(error: unknown): unknown }> | null = null;
let analyticsStarted: Promise<void> | null = null;

/** A service's start, followed: `starting` now, then `on` or `failed`. */
function follow(start: Promise<unknown> | null, tell: (state: ServiceState) => void): void {
  if (start === null) return tell("off");
  tell("starting");
  start.then(
    () => tell("on"),
    () => tell("failed"),
  );
}

/**
 * Starts whatever the person has said yes to and is not running yet, and tells `tell` where each service is (the
 * frame writes it on the page root, which the journeys wait on). Safe to call again after a save.
 */
export function startTelemetry(
  choices: Choices,
  telemetry: Telemetry,
  tell: (service: "errors" | "analytics", state: ServiceState) => void = () => {},
): void {
  if (choices.errors && telemetry.errors.dsn !== "" && errorsStarted === null) {
    errorsStarted = import("@sentry/sveltekit").then((sentry) => {
      sentry.init(sentryOptions(telemetry.errors));
      return sentry;
    });
    // A start that failed (no network) may be tried again on the next save or page.
    errorsStarted.catch(() => (errorsStarted = null));
  }
  if (!choices.analytics) {
    forgetAnalytics();
    analyticsStarted = null;
  } else if (telemetry.analyticsKey !== "" && analyticsStarted === null) {
    analyticsStarted = startAnalytics(telemetry.analyticsKey);
    analyticsStarted.catch(() => (analyticsStarted = null));
  }
  follow(errorsStarted, (state) => tell("errors", state));
  follow(analyticsStarted, (state) => tell("analytics", state));
}

/** Sends an error SvelteKit caught (a page's load failing) to Sentry, when the person said yes to it. */
export function reportError(error: unknown): void {
  void errorsStarted?.then((sentry) => sentry.captureException(error));
}

/** What the page is told, from the Worker's settings, the address it was asked on and the commit it was built from. */
export function telemetryOf(services: { sentryDsn: string; posthogKey: string }, hostname: string, release: string): Telemetry {
  return {
    errors: { dsn: services.sentryDsn, environment: environmentOf(hostname), release },
    analyticsKey: services.posthogKey,
  };
}
