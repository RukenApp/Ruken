// What the browser starts after the person's yes (spec slice 1, criteria 9 and 10): Sentry after "Finds what breaks",
// PostHog and Cloudflare's visit counter after "Shows what people like", each from the consent record and nothing else. Both come in by a dynamic
// import, so neither is in the first load and a person who never says yes never downloads either. Turning a choice
// off stops that service at once and removes what PostHog kept in the browser when analytics is off.
import type { AnalyticsEvent } from "./analytics.ts";
import { forgetAnalytics } from "./analytics-storage.ts";
import type { Choices } from "./consent.ts";
import { environmentOf, type ErrorReports } from "./errors.ts";

/** What the server tells the page about the two services: the public addresses, never a secret. */
export interface Telemetry {
  errors: ErrorReports;
  /** PostHog's project key (a public key); empty when this Worker has none. */
  analyticsKey: string;
  /** The site token of Cloudflare's visit counter (public too); empty everywhere but ruken.io, so no test page is counted. */
  visitsToken: string;
}

/** Where each service is: off (no yes, or no address), starting (its code is coming in), on, or failed to start. */
export type ServiceState = "off" | "starting" | "on" | "failed";

type Sentry = Pick<typeof import("@sentry/sveltekit"), "init" | "close" | "captureException">;
let errorsStarted: Promise<void> | null = null;
let active: Sentry | undefined;
let closing = Promise.resolve();
type Analytics = typeof import("./analytics.ts");
type AnalyticsStart = Promise<Analytics["recordEvent"] | undefined>;
let analyticsStarted: AnalyticsStart | null = null;
let generation = 0;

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
  loadErrors: () => Promise<Sentry> = () => import("@sentry/sveltekit"),
  loadAnalytics?: Parameters<Analytics["startAnalytics"]>[1],
): void {
  const mine = ++generation;
  if (!choices.errors) {
    errorsStarted = null;
    if (active) {
      const client = active;
      active = undefined;
      closing = Promise.resolve(client.close()).then(
        () => {},
        () => {},
      );
    }
  } else if (telemetry.errors.dsn && !errorsStarted) {
    const start = Promise.all([loadErrors(), import("./error-options.ts"), closing]).then(
      ([sentry, { sentryOptions }]) => {
        if (errorsStarted !== start) return;
        sentry.init(sentryOptions(telemetry.errors));
        active = sentry;
      },
    );
    errorsStarted = start;
    start.catch(() => {
      if (errorsStarted === start) errorsStarted = null;
    });
  }
  if (!choices.analytics || !telemetry.analyticsKey) {
    forgetAnalytics();
    analyticsStarted = null;
  } else if (!analyticsStarted) {
    const start: AnalyticsStart = import("./analytics.ts").then(
      async ({ startAnalytics, startVisits, recordEvent }) => {
        if (analyticsStarted !== start) return;
        if (choices.visits) startVisits(telemetry.visitsToken);
        await startAnalytics(telemetry.analyticsKey, loadAnalytics);
        return recordEvent;
      },
    );
    analyticsStarted = start;
    start.catch(() => {
      if (analyticsStarted === start) analyticsStarted = null;
    });
  }
  follow(errorsStarted, state => {
    if (generation === mine) tell("errors", state);
  });
  follow(analyticsStarted, state => {
    if (generation === mine) tell("analytics", state);
  });
}

/** Sends an error SvelteKit caught (a page's load failing) to Sentry, when the person said yes to it. */
export function reportError(error: unknown): void {
  const start = errorsStarted;
  void start?.then(
    () => {
      if (start === errorsStarted) active?.captureException(error);
    },
    () => {},
  );
}

/** What the page is told, from the Worker's settings, the address it was asked on and the commit it was built from. */
export function telemetryOf(
  services: { sentryDsn: string; posthogKey: string; visitsToken: string },
  hostname: string,
  release: string,
): Telemetry {
  return {
    errors: { dsn: services.sentryDsn, environment: environmentOf(hostname), release },
    analyticsKey: services.posthogKey,
    visitsToken: services.visitsToken,
  };
}

export function capture(event: AnalyticsEvent, id: string) {
  const start = analyticsStarted;
  if (start)
    void start.then(
      recordEvent => {
        if (start === analyticsStarted) recordEvent?.(event, id);
      },
      () => {},
    );
}
